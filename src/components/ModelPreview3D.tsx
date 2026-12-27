import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  lookupTextureDataUrl,
  parseRawModelObject,
  resolveMcModelChain,
  resolveParentModelPath,
  resolveTextureVariable,
  type McFaceDir,
  type McModelElement,
  type McModelJson,
  type ParsedMcModel,
  type ParsedModelMode,
} from '../lib/mcModelParser';
import { readFile } from '../lib/tauri';
import type { ModElementKind, ThemeMode } from '../types';

export interface ModelPreviewStatus {
  mode: ParsedModelMode;
  parent: string | null;
  parseError: string | null;
}

interface ModelPreview3DProps {
  kind: ModElementKind;
  modId: string;
  elementId: string;
  modelPath?: string | null;
  modelJsonOverride?: string | null;
  modelRevision?: number;
  textureDataUrl: string | null;
  siblingTextures?: Record<string, string>;
  theme: ThemeMode;
  showGrid: boolean;
  autoRotate: boolean;
  resetSignal: number;
  noTextureLabel: string;
  onStatusChange?: (status: ModelPreviewStatus) => void;
}

const DEFAULT_BLOCK_CAM: [number, number, number] = [2.15, 1.65, 2.15];
const DEFAULT_ITEM_CAM: [number, number, number] = [1.05, 0.45, 2.05];
const MAX_EXTRUSION_DIM = 64;
const MAX_PARENT_DEPTH = 4;

// Minecraft face definitions in local box coordinates [x0..x1, y0..y1, z0..z1]
// Corner order per face when looking directly at it from outside: [TL, TR, BR, BL]
interface FaceDef {
  corners: (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
  ) => [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  normal: [number, number, number];
  defaultUv: (from: [number, number, number], to: [number, number, number]) => [number, number, number, number];
}

const MC_FACE_DEFS: Record<McFaceDir, FaceDef> = {
  south: {
    corners: (x0, y0, _z0, x1, y1, z1) => [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    normal: [0, 0, 1],
    defaultUv: (f, t) => [f[0], 16 - t[1], t[0], 16 - f[1]],
  },
  north: {
    corners: (x0, y0, z0, x1, y1, _z1) => [
      [x1, y1, z0],
      [x0, y1, z0],
      [x0, y0, z0],
      [x1, y0, z0],
    ],
    normal: [0, 0, -1],
    defaultUv: (f, t) => [f[0], 16 - t[1], t[0], 16 - f[1]],
  },
  east: {
    corners: (_x0, y0, z0, x1, y1, z1) => [
      [x1, y1, z1],
      [x1, y1, z0],
      [x1, y0, z0],
      [x1, y0, z1],
    ],
    normal: [1, 0, 0],
    defaultUv: (f, t) => [f[2], 16 - t[1], t[2], 16 - f[1]],
  },
  west: {
    corners: (x0, y0, z0, _x1, y1, z1) => [
      [x0, y1, z0],
      [x0, y1, z1],
      [x0, y0, z1],
      [x0, y0, z0],
    ],
    normal: [-1, 0, 0],
    defaultUv: (f, t) => [f[2], 16 - t[1], t[2], 16 - f[1]],
  },
  up: {
    corners: (x0, _y0, z0, x1, y1, z1) => [
      [x0, y1, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    normal: [0, 1, 0],
    defaultUv: (f, t) => [f[0], f[2], t[0], t[2]],
  },
  down: {
    corners: (x0, y0, z0, x1, _y1, z1) => [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y0, z0],
      [x0, y0, z0],
    ],
    normal: [0, -1, 0],
    defaultUv: (f, t) => [f[0], f[2], t[0], t[2]],
  },
};

const ALL_FACE_DIRS: McFaceDir[] = ['north', 'south', 'east', 'west', 'up', 'down'];
// Three.js BoxGeometry material index order: +X, -X, +Y, -Y, +Z, -Z
const BOX_MATERIAL_FACES: McFaceDir[] = ['east', 'west', 'up', 'down', 'south', 'north'];

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode texture image'));
    img.src = dataUrl;
  });
}

function createPixelTexture(img: HTMLImageElement): THREE.Texture {
  const tex = new THREE.Texture(img);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createPlaceholderMaterial(theme: ThemeMode): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: theme === 'dark' ? 0x525252 : 0xa0a09c,
    wireframe: true,
    transparent: true,
    opacity: 0.75,
  });
}

function createTexturedMaterial(
  tex: THREE.Texture,
  options?: { doubleSide?: boolean },
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    map: tex,
    alphaTest: 0.05,
    transparent: true,
    side: options?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function disposeObjectTree(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    const meshLike = obj as THREE.Mesh | THREE.LineSegments;
    if (meshLike.geometry instanceof THREE.BufferGeometry) {
      geometries.add(meshLike.geometry);
    }
    const mat = meshLike.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => materials.add(m));
    } else if (mat) {
      materials.add(mat);
    }
  });

  materials.forEach((mat) => {
    const maybeTextured = mat as THREE.MeshLambertMaterial;
    if (maybeTextured.map) {
      textures.add(maybeTextured.map);
    }
    mat.dispose();
  });
  textures.forEach((tex) => tex.dispose());
  geometries.forEach((geo) => geo.dispose());
}

function buildRotatedUvs(
  uv: [number, number, number, number],
  rotation = 0,
): [[number, number], [number, number], [number, number], [number, number]] {
  const u1 = uv[0] / 16;
  const u2 = uv[2] / 16;
  // Flip V because Minecraft UV v=0 is top while GL/Three.js v=0 is bottom.
  const v1 = 1 - uv[1] / 16;
  const v2 = 1 - uv[3] / 16;

  // Base order matches [TL, TR, BR, BL]
  const corners: [[number, number], [number, number], [number, number], [number, number]] = [
    [u1, v1],
    [u2, v1],
    [u2, v2],
    [u1, v2],
  ];

  const steps = ((Math.round(rotation / 90) % 4) + 4) % 4;
  if (steps === 0) return corners;
  const rotated: [[number, number], [number, number], [number, number], [number, number]] = [
    corners[(4 - steps) % 4],
    corners[(5 - steps) % 4],
    corners[(6 - steps) % 4],
    corners[(7 - steps) % 4],
  ];
  return rotated;
}

function createElementFaceMesh(
  element: McModelElement,
  dir: McFaceDir,
  uvs: [[number, number], [number, number], [number, number], [number, number]],
  material: THREE.Material,
): THREE.Mesh {
  const x0 = element.from[0] / 16 - 0.5;
  const y0 = element.from[1] / 16 - 0.5;
  const z0 = element.from[2] / 16 - 0.5;
  const x1 = element.to[0] / 16 - 0.5;
  const y1 = element.to[1] / 16 - 0.5;
  const z1 = element.to[2] / 16 - 0.5;

  const def = MC_FACE_DEFS[dir];
  const [tl, tr, br, bl] = def.corners(x0, y0, z0, x1, y1, z1);
  const [nx, ny, nz] = def.normal;

  const positions = new Float32Array([
    bl[0], bl[1], bl[2],
    br[0], br[1], br[2],
    tr[0], tr[1], tr[2],
    tl[0], tl[1], tl[2],
  ]);
  const normals = new Float32Array([
    nx, ny, nz,
    nx, ny, nz,
    nx, ny, nz,
    nx, ny, nz,
  ]);
  const uvArray = new Float32Array([
    uvs[3][0], uvs[3][1],
    uvs[2][0], uvs[2][1],
    uvs[1][0], uvs[1][1],
    uvs[0][0], uvs[0][1],
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);

  return new THREE.Mesh(geo, material);
}

/**
 * Builds a crisp 3D-extruded voxel mesh for `item/generated` and `item/handheld`
 * textures by sampling each pixel's alpha channel and mapping front/back/side
 * quads directly to the pixel center UV of the NearestFilter sRGB texture.
 */
function buildExtrudedItemGeometry(img: HTMLImageElement): THREE.BufferGeometry | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w <= 0 || h <= 0 || w > MAX_EXTRUSION_DIM || h > MAX_EXTRUSION_DIM) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 16;
  };

  const maxDim = Math.max(w, h);
  const pxSize = 1 / maxDim;
  const thickness = 1 / 16;
  const halfZ = thickness / 2;
  const offsetX = -(w * pxSize) / 2;
  const offsetY = (h * pxSize) / 2;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    u: number,
    v: number,
  ) => {
    const base = positions.length / 3;
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2],
    );
    normals.push(
      n[0], n[1], n[2],
      n[0], n[1], n[2],
      n[0], n[1], n[2],
      n[0], n[1], n[2],
    );
    uvs.push(u, v, u, v, u, v, u, v);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!isOpaque(x, y)) continue;

      const x0 = offsetX + x * pxSize;
      const x1 = x0 + pxSize;
      const y1 = offsetY - y * pxSize;
      const y0 = y1 - pxSize;
      const u = (x + 0.5) / w;
      const v = 1 - (y + 0.5) / h;

      // Front (+Z)
      pushQuad(
        [x0, y0, halfZ],
        [x1, y0, halfZ],
        [x1, y1, halfZ],
        [x0, y1, halfZ],
        [0, 0, 1],
        u,
        v,
      );
      // Back (-Z)
      pushQuad(
        [x1, y0, -halfZ],
        [x0, y0, -halfZ],
        [x0, y1, -halfZ],
        [x1, y1, -halfZ],
        [0, 0, -1],
        u,
        v,
      );

      // Extruded side walls only on silhouette edges
      if (!isOpaque(x - 1, y)) {
        pushQuad(
          [x0, y0, -halfZ],
          [x0, y0, halfZ],
          [x0, y1, halfZ],
          [x0, y1, -halfZ],
          [-1, 0, 0],
          u,
          v,
        );
      }
      if (!isOpaque(x + 1, y)) {
        pushQuad(
          [x1, y0, halfZ],
          [x1, y0, -halfZ],
          [x1, y1, -halfZ],
          [x1, y1, halfZ],
          [1, 0, 0],
          u,
          v,
        );
      }
      if (!isOpaque(x, y - 1)) {
        pushQuad(
          [x0, y1, halfZ],
          [x1, y1, halfZ],
          [x1, y1, -halfZ],
          [x0, y1, -halfZ],
          [0, 1, 0],
          u,
          v,
        );
      }
      if (!isOpaque(x, y + 1)) {
        pushQuad(
          [x0, y0, -halfZ],
          [x1, y0, -halfZ],
          [x1, y0, halfZ],
          [x0, y0, halfZ],
          [0, -1, 0],
          u,
          v,
        );
      }
    }
  }

  if (indices.length === 0) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildGrid(theme: ThemeMode, yOffset: number): THREE.GridHelper {
  const majorColor = theme === 'dark' ? 0x454545 : 0xa5a5a0;
  const minorColor = theme === 'dark' ? 0x262626 : 0xd0d0cc;
  const grid = new THREE.GridHelper(3, 12, majorColor, minorColor);
  grid.position.y = yOffset;
  const materials = Array.isArray(grid.material) ? grid.material : [grid.material];
  materials.forEach((mat) => {
    mat.transparent = true;
    mat.opacity = theme === 'dark' ? 0.6 : 0.7;
  });
  return grid;
}

async function loadParsedModel(
  kind: ModElementKind,
  modelPath: string | null | undefined,
  modelJsonOverride: string | null | undefined,
): Promise<ParsedMcModel> {
  let rawJson: string | null = modelJsonOverride ?? null;
  if (rawJson === null && modelPath) {
    try {
      rawJson = await readFile(modelPath);
    } catch {
      rawJson = null;
    }
  }

  if (!rawJson) {
    return resolveMcModelChain([], kind, null);
  }

  const rootParsed = parseRawModelObject(rawJson);
  if (!rootParsed.model) {
    return resolveMcModelChain([], kind, rootParsed.error);
  }

  const chain: McModelJson[] = [rootParsed.model];
  const visited = new Set<string>();
  let currentPath = modelPath ?? null;
  let currentModel: McModelJson = rootParsed.model;

  for (let depth = 0; depth < MAX_PARENT_DEPTH; depth += 1) {
    const parentPath = resolveParentModelPath(currentPath, currentModel.parent);
    if (!parentPath || visited.has(parentPath)) break;
    visited.add(parentPath);
    try {
      const parentRaw = await readFile(parentPath);
      const parentParsed = parseRawModelObject(parentRaw);
      if (!parentParsed.model) break;
      chain.push(parentParsed.model);
      currentPath = parentPath;
      currentModel = parentParsed.model;
    } catch {
      break;
    }
  }

  return resolveMcModelChain(chain, kind, null);
}

async function buildModelObject(
  parsed: ParsedMcModel,
  primaryDataUrl: string | null,
  modId: string,
  kind: ModElementKind,
  elementId: string,
  siblingTextures: Record<string, string>,
  theme: ThemeMode,
): Promise<{ group: THREE.Group; hasTexture: boolean }> {
  const group = new THREE.Group();
  const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

  const getTextureForRef = async (
    texRef: string | null | undefined,
  ): Promise<{ img: HTMLImageElement; texture: THREE.Texture } | null> => {
    const dataUrl = lookupTextureDataUrl(
      texRef,
      primaryDataUrl,
      modId,
      kind,
      elementId,
      siblingTextures,
    );
    if (!dataUrl) return null;
    let imgPromise = imageCache.get(dataUrl);
    if (!imgPromise) {
      imgPromise = loadImage(dataUrl).catch(() => null);
      imageCache.set(dataUrl, imgPromise);
    }
    const img = await imgPromise;
    if (!img) return null;
    return { img, texture: createPixelTexture(img) };
  };

  let hasTexture = false;

  if (parsed.mode === 'elements' && parsed.elements.length > 0) {
    for (const element of parsed.elements) {
      const elementGroup = new THREE.Group();
      const pivotGroup = new THREE.Group();

      if (element.rotation) {
        const { origin, axis, angle, rescale } = element.rotation;
        const ox = origin[0] / 16 - 0.5;
        const oy = origin[1] / 16 - 0.5;
        const oz = origin[2] / 16 - 0.5;
        pivotGroup.position.set(ox, oy, oz);
        elementGroup.position.set(-ox, -oy, -oz);

        const rad = THREE.MathUtils.degToRad(angle);
        pivotGroup.rotation[axis] = rad;
        if (rescale && angle !== 0) {
          const factor = 1 / Math.cos(Math.abs(rad));
          if (Number.isFinite(factor) && factor > 0 && factor < 4) {
            if (axis === 'x') pivotGroup.scale.set(1, factor, factor);
            if (axis === 'y') pivotGroup.scale.set(factor, 1, factor);
            if (axis === 'z') pivotGroup.scale.set(factor, factor, 1);
          }
        }
      }

      for (const dir of ALL_FACE_DIRS) {
        const face = element.faces?.[dir];
        if (!face) continue;
        const resolvedRef = resolveTextureVariable(face.texture, parsed.textures);
        const texResult = await getTextureForRef(resolvedRef);
        const mat = texResult
          ? createTexturedMaterial(texResult.texture)
          : createPlaceholderMaterial(theme);
        if (texResult) hasTexture = true;

        const rawUv = face.uv ?? MC_FACE_DEFS[dir].defaultUv(element.from, element.to);
        const uvs = buildRotatedUvs(rawUv, face.rotation ?? 0);
        const mesh = createElementFaceMesh(element, dir, uvs, mat);
        elementGroup.add(mesh);
      }

      pivotGroup.add(elementGroup);
      group.add(pivotGroup);
    }

    return { group, hasTexture };
  }

  if (parsed.mode === 'cube_all' || parsed.mode === 'cube') {
    const faceTexResults = await Promise.all(
      BOX_MATERIAL_FACES.map((dir) => getTextureForRef(parsed.faceTextures[dir])),
    );
    const materials = faceTexResults.map((res) => {
      if (res) {
        hasTexture = true;
        return createTexturedMaterial(res.texture);
      }
      return createPlaceholderMaterial(theme);
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), materials);
    group.add(cube);
    return { group, hasTexture };
  }

  // item/generated or item/handheld
  const layerRefs =
    parsed.itemLayerTextures.length > 0 ? parsed.itemLayerTextures : [null];
  const layerSpacing = 0.004;
  const startZ = -((layerRefs.length - 1) * layerSpacing) / 2;

  for (let i = 0; i < layerRefs.length; i += 1) {
    const res = await getTextureForRef(layerRefs[i]);
    if (!res) continue;
    hasTexture = true;

    const extrudedGeo = buildExtrudedItemGeometry(res.img);
    if (extrudedGeo) {
      const mat = createTexturedMaterial(res.texture);
      const mesh = new THREE.Mesh(extrudedGeo, mat);
      mesh.position.z = startZ + i * layerSpacing;
      group.add(mesh);
    } else {
      const aspect =
        res.img.naturalHeight > 0 ? res.img.naturalWidth / res.img.naturalHeight : 1;
      const w = aspect >= 1 ? 1 : aspect;
      const h = aspect >= 1 ? 1 / aspect : 1;
      const mat = createTexturedMaterial(res.texture, { doubleSide: true });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.z = startZ + i * layerSpacing;
      group.add(mesh);
    }
  }

  if (!hasTexture) {
    const placeholder = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      createPlaceholderMaterial(theme),
    );
    placeholder.material.side = THREE.DoubleSide;
    group.add(placeholder);
  }

  return { group, hasTexture };
}

export function ModelPreview3D({
  kind,
  modId,
  elementId,
  modelPath,
  modelJsonOverride,
  modelRevision = 0,
  textureDataUrl,
  siblingTextures = {},
  theme,
  showGrid,
  autoRotate,
  resetSignal,
  noTextureLabel,
  onStatusChange,
}: ModelPreview3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelHolderRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  const siblingTexturesRef = useRef(siblingTextures);
  const activeKindRef = useRef<ModElementKind>(kind);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [hasTexture, setHasTexture] = useState<boolean>(Boolean(textureDataUrl));
  const [parseError, setParseError] = useState<string | null>(null);

  onStatusChangeRef.current = onStatusChange;
  siblingTexturesRef.current = siblingTextures;
  activeKindRef.current = kind;

  // Initialize Three.js renderer, scene, lights, OrbitControls, ResizeObserver once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL unavailable');
      return;
    }

    setWebglError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width));
    const initH = Math.max(1, Math.floor(rect.height));
    renderer.setSize(initW, initH);
    renderer.domElement.className = 'viewport-3d-canvas';
    renderer.domElement.setAttribute('aria-label', '3D Model Preview');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.05, 100);
    const initCam =
      activeKindRef.current === 'block' ? DEFAULT_BLOCK_CAM : DEFAULT_ITEM_CAM;
    camera.position.set(initCam[0], initCam[1], initCam[2]);

    // Soft neutral lighting to keep full-color textures vivid and accurate
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.9);
    const keyDir = new THREE.DirectionalLight(0xffffff, 1.4);
    keyDir.position.set(4, 6, 3);
    const fillDir = new THREE.DirectionalLight(0xffffff, 0.5);
    fillDir.position.set(-4, 2.5, -3);
    scene.add(ambient, hemi, keyDir, fillDir);

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    const grid = buildGrid(theme, -0.5);
    grid.visible = showGrid;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.1;
    controls.maxDistance = 8.0;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 2.0;
    controls.target.set(0, 0, 0);
    controls.update();

    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    modelHolderRef.current = modelHolder;
    gridRef.current = grid;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeObjectTree(modelHolder);
      if (gridRef.current) {
        disposeObjectTree(gridRef.current);
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      modelHolderRef.current = null;
      gridRef.current = null;
    };
  }, []);

  // Update monochrome grid when theme or visibility toggles
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (gridRef.current) {
      scene.remove(gridRef.current);
      disposeObjectTree(gridRef.current);
    }
    const nextGrid = buildGrid(theme, -0.5);
    nextGrid.visible = showGrid;
    scene.add(nextGrid);
    gridRef.current = nextGrid;
  }, [theme, showGrid]);

  // Update OrbitControls auto-rotate
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Reset camera when element changes or user presses Reset Camera
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const pos = kind === 'block' ? DEFAULT_BLOCK_CAM : DEFAULT_ITEM_CAM;
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(0, 0, 0);
    controls.update();
  }, [kind, elementId, resetSignal]);

  // Rebuild model mesh immediately when JSON or texture changes
  useEffect(() => {
    const holder = modelHolderRef.current;
    if (!holder) return;

    let cancelled = false;

    const rebuild = async () => {
      const parsed = await loadParsedModel(kind, modelPath, modelJsonOverride);
      if (cancelled) return;

      setParseError(parsed.parseError);
      onStatusChangeRef.current?.({
        mode: parsed.mode,
        parent: parsed.parent,
        parseError: parsed.parseError,
      });

      const { group, hasTexture: resolvedHasTex } = await buildModelObject(
        parsed,
        textureDataUrl,
        modId,
        kind,
        elementId,
        siblingTexturesRef.current,
        theme,
      );

      if (cancelled) {
        disposeObjectTree(group);
        return;
      }

      // Cleanly dispose previous model before attaching the rebuilt one
      while (holder.children.length > 0) {
        const child = holder.children[0];
        holder.remove(child);
        disposeObjectTree(child);
      }

      holder.add(group);
      setHasTexture(resolvedHasTex);
    };

    void rebuild();

    return () => {
      cancelled = true;
    };
  }, [kind, modId, elementId, modelPath, modelJsonOverride, modelRevision, textureDataUrl, theme]);

  if (webglError) {
    return (
      <div className="viewport-3d-fallback">
        <span>WebGL unavailable: {webglError}</span>
      </div>
    );
  }

  return (
    <div className="viewport-3d-host" ref={containerRef}>
      {!hasTexture && (
        <div className="viewport-3d-badge">{noTextureLabel}</div>
      )}
      {parseError && (
        <div className="viewport-3d-error" title={parseError}>
          JSON: {parseError}
        </div>
      )}
    </div>
  );
}
