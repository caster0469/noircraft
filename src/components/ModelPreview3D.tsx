import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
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
import {
  buildFirstPersonRig,
  buildSteveRig,
  setFirstPersonPoseTargets,
  setSteveHoldPoseTargets,
  stepFirstPersonRigAnimation,
  stepSteveRigAnimation,
  type FirstPersonRig,
  type SteveRig,
} from '../lib/mcSteveRig';
import { poseModeToDisplaySlot } from '../lib/modelAssets';
import { simulateTrajectory } from '../lib/projectiles';
import { loadObjAssetBundle, readFile } from '../lib/tauri';
import type {
  BallisticsOverlayParams,
  DisplayTransform,
  FaceDir,
  HoldPose,
  ModElementKind,
  ModelDisplayTransforms,
  ObjAssetBundle,
  ObjAssetOverride,
  PreviewPoseMode,
  ThemeMode,
} from '../types';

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
  ballistics?: BallisticsOverlayParams | null;
  poseMode?: PreviewPoseMode;
  holdPose?: HoldPose;
  displayTransforms?: ModelDisplayTransforms | null;
  objAssetOverride?: ObjAssetOverride | null;
  faceTextureUrls?: Partial<Record<FaceDir, string>> | null;
  onStatusChange?: (status: ModelPreviewStatus) => void;
}

const DEFAULT_BLOCK_CAM: [number, number, number] = [2.15, 1.65, 2.15];
const DEFAULT_ITEM_CAM: [number, number, number] = [1.05, 0.45, 2.05];
const DEFAULT_THIRD_PERSON_CAM: [number, number, number] = [1.75, 0.85, -2.55];
const DEFAULT_GROUND_CAM: [number, number, number] = [1.45, 0.75, 1.65];
const DEFAULT_GUI_ITEM_CAM: [number, number, number] = [0.0, 0.0, 2.35];
const DEFAULT_GUI_BLOCK_CAM: [number, number, number] = [2.05, 1.65, 2.05];
const DEFAULT_BALLISTICS_CAM: [number, number, number] = [2.95, 1.35, 1.55];
const DEFAULT_BALLISTICS_TARGET: [number, number, number] = [0.0, -0.15, -1.25];
const DEFAULT_MAIN_FOV = 36;
const FIRST_PERSON_FOV = 70;
const MC_PX = 1 / 16;

// Dedicated palm-tip grip anchor attached to Steve's rightArmPivot.
// Right arm local bounds: x [-2, 2], y [-10, 2], z [-2, 2] px (distal tip y = -10 px, front z = -2 px).
// Rotating -90° around X maps Minecraft JSON display axes (+X right, +Y forward, +Z up along arm).
const ONE_HAND_GRIP_POS = new THREE.Vector3(0, -10.5 * MC_PX, -3.5 * MC_PX);
const TWO_HAND_GRIP_POS = new THREE.Vector3(-2.2 * MC_PX, -10.5 * MC_PX, -3.5 * MC_PX);
const ONE_HAND_GRIP_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(-Math.PI / 2, 0, 0),
);
const ONE_HAND_RIGHT_ARM_DEG: [number, number, number] = [34, 0, 0];
const ONE_HAND_LEFT_ARM_DEG: [number, number, number] = [4, 0, -3];
const TWO_HAND_RIGHT_ARM_DEG: [number, number, number] = [88, 20, 0];
const TWO_HAND_LEFT_ARM_DEG: [number, number, number] = [88, -26, 0];

// Shared 1st-person framing for both main `1人称` view and bottom-left PIP inset (FOV 70°).
const FP_RIGHT_ARM_POS: [number, number, number] = [0.5, -0.44, -1.35];
const FP_ITEM_MOUNT_POS: [number, number, number] = [-0.16, 0.06, -0.05];
const FP_ONE_HAND_RIGHT_ROT_DEG: [number, number, number] = [2, 6, 0];
const FP_TWO_HAND_RIGHT_ROT_DEG: [number, number, number] = [4, 10, 0];
const FP_TWO_HAND_LEFT_POS: [number, number, number] = [-0.3, -0.5, -1.32];
const FP_TWO_HAND_LEFT_ROT_DEG: [number, number, number] = [10, -34, 12];
const FP_ONE_HAND_LEFT_POS: [number, number, number] = [-0.92, -1.15, -1.32];

const _scratchArmQuat = new THREE.Quaternion();
const _scratchGripQuat = new THREE.Quaternion();

const MAX_EXTRUSION_DIM = 64;
const MAX_PARENT_DEPTH = 4;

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

function createPixelTexture(img: HTMLImageElement, flipY = true): THREE.Texture {
  const tex = new THREE.Texture(img);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = flipY;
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

function applyDisplayTransform(
  target: THREE.Object3D,
  transform: DisplayTransform | null | undefined,
): void {
  if (!transform) {
    target.position.set(0, 0, 0);
    target.rotation.set(0, 0, 0);
    target.scale.set(1, 1, 1);
    return;
  }
  target.rotation.set(
    THREE.MathUtils.degToRad(transform.rotation[0] || 0),
    THREE.MathUtils.degToRad(transform.rotation[1] || 0),
    THREE.MathUtils.degToRad(transform.rotation[2] || 0),
  );
  target.position.set(
    (transform.translation[0] || 0) / 16,
    (transform.translation[1] || 0) / 16,
    (transform.translation[2] || 0) / 16,
  );
  target.scale.set(
    transform.scale[0] || 1,
    transform.scale[1] || 1,
    transform.scale[2] || 1,
  );
}

function attachRightHandGrip(rig: SteveRig): THREE.Group {
  // Use YXZ order so arm yaw swings outstretched arms inward horizontally without sideways roll.
  rig.rightArmPivot.rotation.order = 'YXZ';
  rig.leftArmPivot.rotation.order = 'YXZ';
  const rightHandGrip = new THREE.Group();
  rightHandGrip.name = 'rightHandGrip';
  rightHandGrip.position.copy(ONE_HAND_GRIP_POS);
  rightHandGrip.quaternion.copy(ONE_HAND_GRIP_QUAT);
  rig.rightArmPivot.add(rightHandGrip);
  return rightHandGrip;
}

function applySteveHoldTargets(rig: SteveRig, holdPose: HoldPose): void {
  setSteveHoldPoseTargets(rig, holdPose);
  const rightDeg = holdPose === 'two_hand' ? TWO_HAND_RIGHT_ARM_DEG : ONE_HAND_RIGHT_ARM_DEG;
  const leftDeg = holdPose === 'two_hand' ? TWO_HAND_LEFT_ARM_DEG : ONE_HAND_LEFT_ARM_DEG;
  rig.targetRightRot.set(
    THREE.MathUtils.degToRad(rightDeg[0]),
    THREE.MathUtils.degToRad(rightDeg[1]),
    THREE.MathUtils.degToRad(rightDeg[2]),
  );
  rig.targetLeftRot.set(
    THREE.MathUtils.degToRad(leftDeg[0]),
    THREE.MathUtils.degToRad(leftDeg[1]),
    THREE.MathUtils.degToRad(leftDeg[2]),
  );
}

function stepRightHandGrip(
  rig: SteveRig,
  grip: THREE.Group,
  holdPose: HoldPose,
  dt: number,
  snap = false,
): void {
  const t = snap ? 1 : Math.min(1, dt * 10);
  const targetPos = holdPose === 'two_hand' ? TWO_HAND_GRIP_POS : ONE_HAND_GRIP_POS;
  grip.position.lerp(targetPos, t);

  if (holdPose === 'two_hand') {
    // Counter-rotate grip relative to rightArmPivot so the held item stays aimed straight forward (-Z) with +Y up.
    _scratchArmQuat.setFromEuler(rig.rightArmPivot.rotation);
    _scratchGripQuat.copy(_scratchArmQuat).invert();
    grip.quaternion.slerp(_scratchGripQuat, t);
  } else {
    grip.quaternion.slerp(ONE_HAND_GRIP_QUAT, t);
  }
}

function configureFirstPersonRig(rig: FirstPersonRig): void {
  rig.rightArmPivot.position.set(
    FP_RIGHT_ARM_POS[0],
    FP_RIGHT_ARM_POS[1],
    FP_RIGHT_ARM_POS[2],
  );
  rig.itemMount.position.set(
    FP_ITEM_MOUNT_POS[0],
    FP_ITEM_MOUNT_POS[1],
    FP_ITEM_MOUNT_POS[2],
  );
}

function applyFirstPersonHoldTargets(rig: FirstPersonRig, holdPose: HoldPose): void {
  setFirstPersonPoseTargets(rig, holdPose);
  if (holdPose === 'two_hand') {
    rig.targetRightRot.set(
      THREE.MathUtils.degToRad(FP_TWO_HAND_RIGHT_ROT_DEG[0]),
      THREE.MathUtils.degToRad(FP_TWO_HAND_RIGHT_ROT_DEG[1]),
      THREE.MathUtils.degToRad(FP_TWO_HAND_RIGHT_ROT_DEG[2]),
    );
    rig.targetLeftRot.set(
      THREE.MathUtils.degToRad(FP_TWO_HAND_LEFT_ROT_DEG[0]),
      THREE.MathUtils.degToRad(FP_TWO_HAND_LEFT_ROT_DEG[1]),
      THREE.MathUtils.degToRad(FP_TWO_HAND_LEFT_ROT_DEG[2]),
    );
    rig.targetLeftPos.set(
      FP_TWO_HAND_LEFT_POS[0],
      FP_TWO_HAND_LEFT_POS[1],
      FP_TWO_HAND_LEFT_POS[2],
    );
  } else {
    rig.targetRightRot.set(
      THREE.MathUtils.degToRad(FP_ONE_HAND_RIGHT_ROT_DEG[0]),
      THREE.MathUtils.degToRad(FP_ONE_HAND_RIGHT_ROT_DEG[1]),
      THREE.MathUtils.degToRad(FP_ONE_HAND_RIGHT_ROT_DEG[2]),
    );
    rig.targetLeftPos.set(
      FP_ONE_HAND_LEFT_POS[0],
      FP_ONE_HAND_LEFT_POS[1],
      FP_ONE_HAND_LEFT_POS[2],
    );
  }
}

function buildRotatedUvs(
  uv: [number, number, number, number],
  rotation = 0,
): [[number, number], [number, number], [number, number], [number, number]] {
  const u1 = uv[0] / 16;
  const u2 = uv[2] / 16;
  const v1 = 1 - uv[1] / 16;
  const v2 = 1 - uv[3] / 16;

  const corners: [[number, number], [number, number], [number, number], [number, number]] = [
    [u1, v1],
    [u2, v1],
    [u2, v2],
    [u1, v2],
  ];

  const steps = ((Math.round(rotation / 90) % 4) + 4) % 4;
  if (steps === 0) return corners;
  return [
    corners[(4 - steps) % 4],
    corners[(5 - steps) % 4],
    corners[(6 - steps) % 4],
    corners[(7 - steps) % 4],
  ];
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

      pushQuad([x0, y0, halfZ], [x1, y0, halfZ], [x1, y1, halfZ], [x0, y1, halfZ], [0, 0, 1], u, v);
      pushQuad([x1, y0, -halfZ], [x0, y0, -halfZ], [x0, y1, -halfZ], [x1, y1, -halfZ], [0, 0, -1], u, v);

      if (!isOpaque(x - 1, y)) {
        pushQuad([x0, y0, -halfZ], [x0, y0, halfZ], [x0, y1, halfZ], [x0, y1, -halfZ], [-1, 0, 0], u, v);
      }
      if (!isOpaque(x + 1, y)) {
        pushQuad([x1, y0, halfZ], [x1, y0, -halfZ], [x1, y1, -halfZ], [x1, y1, halfZ], [1, 0, 0], u, v);
      }
      if (!isOpaque(x, y - 1)) {
        pushQuad([x0, y1, halfZ], [x1, y1, halfZ], [x1, y1, -halfZ], [x0, y1, -halfZ], [0, 1, 0], u, v);
      }
      if (!isOpaque(x, y + 1)) {
        pushQuad([x0, y0, -halfZ], [x1, y0, -halfZ], [x1, y0, halfZ], [x0, y0, halfZ], [0, -1, 0], u, v);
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

function buildBallisticsOverlay(
  params: BallisticsOverlayParams,
  theme: ThemeMode,
): THREE.Group {
  const group = new THREE.Group();
  const ox = Number.isFinite(params.muzzleOffset[0]) ? params.muzzleOffset[0] : 0;
  const oy = Number.isFinite(params.muzzleOffset[1]) ? params.muzzleOffset[1] : 0;
  const oz = Number.isFinite(params.muzzleOffset[2]) ? -params.muzzleOffset[2] : -0.5;

  const primaryColor = theme === 'dark' ? 0xf5f5f5 : 0x171717;
  const mutedColor = theme === 'dark' ? 0xa3a3a3 : 0x525252;

  const arm = 0.14;
  const crosshairPositions = new Float32Array([
    ox - arm, oy, oz, ox + arm, oy, oz,
    ox, oy - arm, oz, ox, oy + arm, oz,
    ox, oy, oz - arm, ox, oy, oz + arm,
  ]);
  const crosshairGeo = new THREE.BufferGeometry();
  crosshairGeo.setAttribute('position', new THREE.BufferAttribute(crosshairPositions, 3));
  const crosshairMat = new THREE.LineBasicMaterial({
    color: primaryColor,
    transparent: true,
    opacity: 0.95,
  });
  group.add(new THREE.LineSegments(crosshairGeo, crosshairMat));

  const dot = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.032, 0),
    new THREE.MeshBasicMaterial({ color: primaryColor }),
  );
  dot.position.set(ox, oy, oz);
  group.add(dot);

  if (Math.hypot(ox, oy, oz) > 0.01) {
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(ox, oy, oz),
    ]);
    group.add(
      new THREE.Line(
        linkGeo,
        new THREE.LineBasicMaterial({ color: mutedColor, transparent: true, opacity: 0.45 }),
      ),
    );
  }

  const coneLength = 1.65;
  const safeSpread = Math.min(60, Math.max(0.25, params.spreadDegrees));
  const coneRadius = Math.max(0.02, coneLength * Math.tan(THREE.MathUtils.degToRad(safeSpread)));
  const coneGeo = new THREE.ConeGeometry(coneRadius, coneLength, 20, 1, true);
  coneGeo.rotateX(Math.PI / 2);

  const coneFill = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: theme === 'dark' ? 0.08 : 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  coneFill.position.set(ox, oy, oz - coneLength / 2);
  group.add(coneFill);

  const coneWire = new THREE.LineSegments(
    new THREE.WireframeGeometry(coneGeo),
    new THREE.LineBasicMaterial({
      color: mutedColor,
      transparent: true,
      opacity: theme === 'dark' ? 0.48 : 0.42,
    }),
  );
  coneWire.position.set(ox, oy, oz - coneLength / 2);
  group.add(coneWire);

  const ringSegments = 32;
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= ringSegments; i += 1) {
    const theta = (i / ringSegments) * Math.PI * 2;
    ringPts.push(
      new THREE.Vector3(
        ox + Math.cos(theta) * coneRadius,
        oy + Math.sin(theta) * coneRadius,
        oz - coneLength,
      ),
    );
  }
  group.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: primaryColor, transparent: true, opacity: 0.72 }),
    ),
  );

  const traj = simulateTrajectory(
    params.muzzleOffset,
    params.velocity,
    params.gravity,
    params.maxRange,
  );
  if (traj.points.length >= 2) {
    const arcPts = traj.points.map(([px, py, pz]) => new THREE.Vector3(px, py, pz));
    const arcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPts),
      new THREE.LineDashedMaterial({
        color: primaryColor,
        dashSize: 0.09,
        gapSize: 0.055,
        transparent: true,
        opacity: 0.92,
      }),
    );
    arcLine.computeLineDistances();
    group.add(arcLine);

    const endMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({
        color: primaryColor,
        wireframe: true,
        transparent: true,
        opacity: 0.9,
      }),
    );
    endMarker.position.copy(arcPts[arcPts.length - 1]);
    group.add(endMarker);
  }

  return group;
}

function parseMtlMapKdRefs(rawMtl: string): {
  strippedMtl: string;
  materialTexRefs: Record<string, string>;
} {
  const materialTexRefs: Record<string, string> = {};
  let currentMtl = '';
  const strippedLines: string[] = [];

  for (const line of rawMtl.split(/\r?\n/)) {
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('newmtl ')) {
      currentMtl = trimmed.slice(7).trim();
      strippedLines.push(line);
    } else if (lower.startsWith('map_kd ')) {
      const rest = trimmed.slice(7).trim();
      const ref = rest.startsWith('-')
        ? rest.split(/\s+/).pop() ?? rest
        : rest;
      if (currentMtl) {
        materialTexRefs[currentMtl] = ref.replace(/^"|"$/g, '');
      }
      // Omit map_Kd so MTLLoader does not issue broken relative browser HTTP requests.
    } else {
      strippedLines.push(line);
    }
  }
  return { strippedMtl: strippedLines.join('\n'), materialTexRefs };
}

function lookupObjTextureUrl(
  texRef: string | undefined,
  texMap: Record<string, string>,
  fallbackDataUrl: string | null,
): string | null {
  if (texRef) {
    if (texMap[texRef]) return texMap[texRef];
    const clean = texRef.replace(/\\/g, '/');
    const fname = clean.split('/').pop() ?? clean;
    if (texMap[fname]) return texMap[fname];
    const stem = fname.replace(/\.png$/i, '');
    if (texMap[stem]) return texMap[stem];
    const afterColon = texRef.includes(':') ? texRef.split(':')[1] : texRef;
    const afterColonStem = afterColon.split('/').pop()?.replace(/\.png$/i, '') ?? '';
    if (afterColonStem && texMap[afterColonStem]) return texMap[afterColonStem];
  }
  const firstExtra = Object.values(texMap)[0];
  return firstExtra ?? fallbackDataUrl;
}

async function buildObjModelObject(
  bundle: ObjAssetBundle,
  extraUrls: Record<string, string>,
  primaryDataUrl: string | null,
  theme: ThemeMode,
): Promise<{ group: THREE.Group; hasTexture: boolean }> {
  const mergedTexMap: Record<string, string> = {
    ...bundle.textures,
    ...extraUrls,
  };

  let materialTexRefs: Record<string, string> = {};
  const objLoader = new OBJLoader();

  if (bundle.mtlText) {
    const { strippedMtl, materialTexRefs: refs } = parseMtlMapKdRefs(bundle.mtlText);
    materialTexRefs = refs;
    try {
      const mtlLoader = new MTLLoader();
      const materials = mtlLoader.parse(strippedMtl, '');
      materials.preload();
      objLoader.setMaterials(materials);
    } catch {
      // Fall back to untextured mesh with manually resolved textures
    }
  }

  const parsedObj = objLoader.parse(bundle.objText);
  const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
  let hasTexture = false;

  const getTex = async (url: string | null): Promise<THREE.Texture | null> => {
    if (!url) return null;
    let p = imageCache.get(url);
    if (!p) {
      p = loadImage(url).catch(() => null);
      imageCache.set(url, p);
    }
    const img = await p;
    if (!img) return null;
    return createPixelTexture(img, true);
  };

  const meshes: THREE.Mesh[] = [];
  parsedObj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      meshes.push(child as THREE.Mesh);
    }
  });

  for (const mesh of meshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats: THREE.Material[] = [];
    for (const mat of mats) {
      const matName = mat?.name ?? '';
      const texRef = materialTexRefs[matName];
      const url = lookupObjTextureUrl(texRef, mergedTexMap, primaryDataUrl);
      const tex = await getTex(url);
      if (tex) {
        hasTexture = true;
        nextMats.push(createTexturedMaterial(tex, { doubleSide: true }));
      } else if (mat && (mat as THREE.MeshPhongMaterial).color) {
        const phong = mat as THREE.MeshPhongMaterial;
        nextMats.push(
          new THREE.MeshLambertMaterial({
            color: phong.color.clone(),
            side: THREE.DoubleSide,
          }),
        );
      } else {
        nextMats.push(createPlaceholderMaterial(theme));
      }
    }
    mesh.material = nextMats.length === 1 ? nextMats[0] : nextMats;
  }

  // Normalize very large/tiny Blender exports gently so they fit nicely in the viewport.
  const wrap = new THREE.Group();
  wrap.add(parsedObj);
  const box = new THREE.Box3().setFromObject(parsedObj);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    parsedObj.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 2.4 || (maxDim > 0 && maxDim < 0.25)) {
      const scale = 1.0 / maxDim;
      parsedObj.scale.multiplyScalar(scale);
    }
  }

  return { group: wrap, hasTexture };
}

function resolveObjPathFromModelRef(
  modelPath: string | null | undefined,
  objModelRef: string | null | undefined,
): string | null {
  if (!modelPath || !objModelRef) return null;
  const normalized = modelPath.replace(/\\/g, '/');
  const marker = '/assets/';
  const idx = normalized.lastIndexOf(marker);
  if (idx === -1) return null;
  const base = normalized.slice(0, idx + marker.length);
  const parts = objModelRef.split(':');
  if (parts.length !== 2) return null;
  const [ns, rel] = parts;
  return `${base}${ns}/${rel.replace(/^\/+/, '')}`;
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
  faceTextureUrls: Partial<Record<FaceDir, string>> | null | undefined,
  theme: ThemeMode,
): Promise<{ group: THREE.Group; hasTexture: boolean }> {
  const group = new THREE.Group();
  const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

  const getTextureForRef = async (
    texRef: string | null | undefined,
    overrideUrl?: string | null,
  ): Promise<{ img: HTMLImageElement; texture: THREE.Texture } | null> => {
    const dataUrl =
      overrideUrl ??
      lookupTextureDataUrl(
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

  if (parsed.mode === 'cube_all' || parsed.mode === 'cube' || faceTextureUrls) {
    const faceTexResults = await Promise.all(
      BOX_MATERIAL_FACES.map((dir) =>
        getTextureForRef(parsed.faceTextures[dir], faceTextureUrls?.[dir] ?? null),
      ),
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

function addStandardLights(scene: THREE.Scene): void {
  const ambient = new THREE.AmbientLight(0xffffff, 0.85);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.9);
  const keyDir = new THREE.DirectionalLight(0xffffff, 1.4);
  keyDir.position.set(4, 6, 3);
  const fillDir = new THREE.DirectionalLight(0xffffff, 0.5);
  fillDir.position.set(-4, 2.5, -3);
  scene.add(ambient, hemi, keyDir, fillDir);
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
  ballistics = null,
  poseMode = 'free',
  holdPose = 'one_hand',
  displayTransforms = null,
  objAssetOverride = null,
  faceTextureUrls = null,
  onStatusChange,
}: ModelPreview3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const pipSceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pipCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelHolderRef = useRef<THREE.Group | null>(null);
  const modelDisplayGroupRef = useRef<THREE.Group | null>(null);
  const fpPipDisplayGroupRef = useRef<THREE.Group | null>(null);
  const ballisticsHolderRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const steveRigRef = useRef<SteveRig | null>(null);
  const rightHandGripRef = useRef<THREE.Group | null>(null);
  const fpRigRef = useRef<FirstPersonRig | null>(null);
  const fpPipRigRef = useRef<FirstPersonRig | null>(null);
  const builtModelRef = useRef<THREE.Group | null>(null);
  const parsedDisplayRef = useRef<ModelDisplayTransforms | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 1, h: 1 });

  const onStatusChangeRef = useRef(onStatusChange);
  const siblingTexturesRef = useRef(siblingTextures);
  const activeKindRef = useRef<ModElementKind>(kind);
  const hasBallisticsModeRef = useRef<boolean>(Boolean(ballistics));
  const poseModeRef = useRef<PreviewPoseMode>(poseMode);
  const holdPoseRef = useRef<HoldPose>(holdPose);
  const displayTransformsRef = useRef<ModelDisplayTransforms | null>(displayTransforms);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [hasTexture, setHasTexture] = useState<boolean>(Boolean(textureDataUrl));
  const [parseError, setParseError] = useState<string | null>(null);

  onStatusChangeRef.current = onStatusChange;
  siblingTexturesRef.current = siblingTextures;
  activeKindRef.current = kind;
  hasBallisticsModeRef.current = Boolean(ballistics);
  poseModeRef.current = poseMode;
  holdPoseRef.current = holdPose;
  displayTransformsRef.current = displayTransforms;

  const getEffectiveDisplay = (slotMode: PreviewPoseMode): DisplayTransform | null => {
    const slot = poseModeToDisplaySlot(slotMode);
    if (!slot) return null;
    return (
      displayTransformsRef.current?.[slot] ??
      parsedDisplayRef.current?.[slot] ??
      null
    );
  };

  // Attach the currently built model to the right holder for the active pose mode.
  const syncModelAttachment = () => {
    const model = builtModelRef.current;
    const holder = modelHolderRef.current;
    const dispGroup = modelDisplayGroupRef.current;
    const steveRig = steveRigRef.current;
    const rightHandGrip = rightHandGripRef.current;
    const fpRig = fpRigRef.current;
    const fpPipRig = fpPipRigRef.current;
    const fpPipDisp = fpPipDisplayGroupRef.current;
    if (!holder || !dispGroup || !steveRig || !rightHandGrip || !fpRig || !fpPipRig || !fpPipDisp) {
      return;
    }

    // Clear mounts without disposing geometries/textures (reused across pose modes).
    holder.clear();
    steveRig.itemMount.clear();
    rightHandGrip.clear();
    fpRig.itemMount.clear();
    fpPipRig.itemMount.clear();
    dispGroup.clear();
    fpPipDisp.clear();

    const mode = poseModeRef.current;
    steveRig.root.visible = mode === 'thirdperson';
    fpRig.root.visible = mode === 'firstperson';

    if (!model) return;

    const activeTransform = getEffectiveDisplay(mode);
    applyDisplayTransform(dispGroup, activeTransform);
    dispGroup.add(model);

    if (mode === 'thirdperson') {
      rightHandGrip.add(dispGroup);
      // Mirror a live lightweight clone into the 1st-person PIP inset
      const fpTransform = getEffectiveDisplay('firstperson');
      applyDisplayTransform(fpPipDisp, fpTransform);
      fpPipDisp.add(model.clone(true));
      fpPipRig.itemMount.add(fpPipDisp);
    } else if (mode === 'firstperson') {
      fpRig.itemMount.add(dispGroup);
    } else {
      holder.add(dispGroup);
    }
  };

  // Initialize Three.js renderer, main scene, 1st-person PIP scene, rigs, lights, OrbitControls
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
    renderer.autoClear = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, Math.floor(rect.width));
    const initH = Math.max(1, Math.floor(rect.height));
    sizeRef.current = { w: initW, h: initH };
    renderer.setSize(initW, initH);
    renderer.domElement.className = 'viewport-3d-canvas';
    renderer.domElement.setAttribute('aria-label', '3D Model Preview');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initFov = poseModeRef.current === 'firstperson' ? FIRST_PERSON_FOV : DEFAULT_MAIN_FOV;
    const camera = new THREE.PerspectiveCamera(initFov, initW / initH, 0.05, 100);
    const initCam = hasBallisticsModeRef.current
      ? DEFAULT_BALLISTICS_CAM
      : activeKindRef.current === 'block'
        ? DEFAULT_BLOCK_CAM
        : DEFAULT_ITEM_CAM;
    camera.position.set(initCam[0], initCam[1], initCam[2]);
    addStandardLights(scene);

    const modelHolder = new THREE.Group();
    const modelDisplayGroup = new THREE.Group();
    scene.add(modelHolder);

    const ballisticsHolder = new THREE.Group();
    scene.add(ballisticsHolder);

    const steveRig = buildSteveRig(theme);
    const rightHandGrip = attachRightHandGrip(steveRig);
    steveRig.root.visible = poseModeRef.current === 'thirdperson';
    applySteveHoldTargets(steveRig, holdPoseRef.current);
    stepSteveRigAnimation(steveRig, 1, true);
    stepRightHandGrip(steveRig, rightHandGrip, holdPoseRef.current, 1, true);
    scene.add(steveRig.root);

    const fpRig = buildFirstPersonRig(theme);
    configureFirstPersonRig(fpRig);
    fpRig.root.visible = poseModeRef.current === 'firstperson';
    applyFirstPersonHoldTargets(fpRig, holdPoseRef.current);
    stepFirstPersonRigAnimation(fpRig, 1, true);
    scene.add(fpRig.root);

    // Secondary lightweight scene for bottom-left 1st-person PIP inset in 3rd-person mode
    const pipScene = new THREE.Scene();
    addStandardLights(pipScene);
    const pipCamera = new THREE.PerspectiveCamera(FIRST_PERSON_FOV, 4 / 3, 0.05, 50);
    pipCamera.position.set(0, 0, 0);
    const fpPipRig = buildFirstPersonRig(theme);
    configureFirstPersonRig(fpPipRig);
    applyFirstPersonHoldTargets(fpPipRig, holdPoseRef.current);
    stepFirstPersonRigAnimation(fpPipRig, 1, true);
    pipScene.add(fpPipRig.root);
    const fpPipDisplayGroup = new THREE.Group();

    const grid = buildGrid(theme, -0.5);
    grid.visible = showGrid;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.85;
    controls.maxDistance = hasBallisticsModeRef.current ? 16.0 : 8.0;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 2.0;
    if (hasBallisticsModeRef.current) {
      controls.target.set(
        DEFAULT_BALLISTICS_TARGET[0],
        DEFAULT_BALLISTICS_TARGET[1],
        DEFAULT_BALLISTICS_TARGET[2],
      );
    }
    controls.update();

    sceneRef.current = scene;
    pipSceneRef.current = pipScene;
    cameraRef.current = camera;
    pipCameraRef.current = pipCamera;
    controlsRef.current = controls;
    modelHolderRef.current = modelHolder;
    modelDisplayGroupRef.current = modelDisplayGroup;
    fpPipDisplayGroupRef.current = fpPipDisplayGroup;
    ballisticsHolderRef.current = ballisticsHolder;
    gridRef.current = grid;
    steveRigRef.current = steveRig;
    rightHandGripRef.current = rightHandGrip;
    fpRigRef.current = fpRig;
    fpPipRigRef.current = fpPipRig;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      sizeRef.current = { w, h };
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const mode = poseModeRef.current;
      const targetFov = mode === 'firstperson' ? FIRST_PERSON_FOV : DEFAULT_MAIN_FOV;
      if (camera.fov !== targetFov) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
      if (mode === 'firstperson') {
        controls.enabled = false;
        camera.position.set(0, 0, 0);
        camera.lookAt(0, 0, -1);
      } else {
        controls.enabled = true;
        controls.update();
      }

      if (steveRigRef.current) {
        stepSteveRigAnimation(steveRigRef.current, dt);
        if (rightHandGripRef.current) {
          stepRightHandGrip(steveRigRef.current, rightHandGripRef.current, holdPoseRef.current, dt);
        }
      }
      if (fpRigRef.current) {
        stepFirstPersonRigAnimation(fpRigRef.current, dt);
      }
      if (fpPipRigRef.current) {
        stepFirstPersonRigAnimation(fpPipRigRef.current, dt);
      }

      if (mode === 'ground' && modelHolderRef.current) {
        const t = now * 0.001;
        modelHolderRef.current.position.y = -0.15 + Math.sin(t * 2.2) * 0.06;
        modelHolderRef.current.rotation.y = t * 0.85;
      } else if (modelHolderRef.current) {
        modelHolderRef.current.position.y = 0;
        modelHolderRef.current.rotation.y = 0;
      }

      const { w, h } = sizeRef.current;
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.setViewport(0, 0, w, h);
      renderer.render(scene, camera);

      // Render crisp bottom-left 1st-person PIP inset when in 3rd-person mode
      if (mode === 'thirdperson' && w > 260 && h > 200) {
        const pipW = Math.min(184, Math.floor(w * 0.28));
        const pipH = Math.floor(pipW * 0.72);
        const pad = 10;
        const bottomOffset = 10;
        pipCamera.aspect = pipW / Math.max(1, pipH);
        pipCamera.updateProjectionMatrix();
        renderer.setScissorTest(true);
        renderer.setViewport(pad, bottomOffset, pipW, pipH);
        renderer.setScissor(pad, bottomOffset, pipW, pipH);
        renderer.clearDepth();
        renderer.render(pipScene, pipCamera);
        renderer.setScissorTest(false);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      if (builtModelRef.current) {
        disposeObjectTree(builtModelRef.current);
        builtModelRef.current = null;
      }
      disposeObjectTree(ballisticsHolder);
      if (gridRef.current) disposeObjectTree(gridRef.current);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      pipSceneRef.current = null;
      cameraRef.current = null;
      pipCameraRef.current = null;
      controlsRef.current = null;
      modelHolderRef.current = null;
      ballisticsHolderRef.current = null;
      gridRef.current = null;
      steveRigRef.current = null;
      rightHandGripRef.current = null;
      fpRigRef.current = null;
      fpPipRigRef.current = null;
    };
  }, []);

  // Update monochrome grid and Steve/FP rig colors when theme or visibility toggles
  useEffect(() => {
    const scene = sceneRef.current;
    const pipScene = pipSceneRef.current;
    if (!scene || !pipScene) return;

    if (gridRef.current) {
      scene.remove(gridRef.current);
      disposeObjectTree(gridRef.current);
    }
    const nextGrid = buildGrid(theme, poseMode === 'thirdperson' ? -1.0 : -0.5);
    nextGrid.visible = showGrid && poseMode !== 'gui' && poseMode !== 'firstperson';
    scene.add(nextGrid);
    gridRef.current = nextGrid;

    if (steveRigRef.current) {
      scene.remove(steveRigRef.current.root);
    }
    const nextSteve = buildSteveRig(theme);
    const nextGrip = attachRightHandGrip(nextSteve);
    applySteveHoldTargets(nextSteve, holdPoseRef.current);
    stepSteveRigAnimation(nextSteve, 1, true);
    stepRightHandGrip(nextSteve, nextGrip, holdPoseRef.current, 1, true);
    scene.add(nextSteve.root);
    steveRigRef.current = nextSteve;
    rightHandGripRef.current = nextGrip;

    if (fpRigRef.current) {
      scene.remove(fpRigRef.current.root);
    }
    const nextFp = buildFirstPersonRig(theme);
    configureFirstPersonRig(nextFp);
    applyFirstPersonHoldTargets(nextFp, holdPoseRef.current);
    stepFirstPersonRigAnimation(nextFp, 1, true);
    scene.add(nextFp.root);
    fpRigRef.current = nextFp;

    if (fpPipRigRef.current) {
      pipScene.remove(fpPipRigRef.current.root);
    }
    const nextPipFp = buildFirstPersonRig(theme);
    configureFirstPersonRig(nextPipFp);
    applyFirstPersonHoldTargets(nextPipFp, holdPoseRef.current);
    stepFirstPersonRigAnimation(nextPipFp, 1, true);
    pipScene.add(nextPipFp.root);
    fpPipRigRef.current = nextPipFp;

    syncModelAttachment();
  }, [theme, showGrid, poseMode]);

  // Animate Steve / FP arms whenever holdPose switches
  useEffect(() => {
    if (steveRigRef.current) applySteveHoldTargets(steveRigRef.current, holdPose);
    if (fpRigRef.current) applyFirstPersonHoldTargets(fpRigRef.current, holdPose);
    if (fpPipRigRef.current) applyFirstPersonHoldTargets(fpPipRigRef.current, holdPose);
  }, [holdPose]);

  // Re-apply display transforms live when sliders change
  useEffect(() => {
    syncModelAttachment();
  }, [displayTransforms, poseMode]);

  // Update OrbitControls auto-rotate
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate && poseMode === 'free';
    }
  }, [autoRotate, poseMode]);

  // Rebuild live Three.js ballistics overlay (preserved from M2.5-2)
  const hasBallistics = Boolean(ballistics);
  const ballisticsVisible = (ballistics?.visible ?? false) && poseMode === 'free';
  const muzzleX = ballistics?.muzzleOffset[0] ?? 0;
  const muzzleY = ballistics?.muzzleOffset[1] ?? 0;
  const muzzleZ = ballistics?.muzzleOffset[2] ?? 0.5;
  const bVelocity = ballistics?.velocity ?? 1.8;
  const bSpread = ballistics?.spreadDegrees ?? 2.5;
  const bGravity = ballistics?.gravity ?? true;
  const bMaxRange = ballistics?.maxRange ?? 48;
  const bPelletCount = ballistics?.pelletCount ?? 1;

  useEffect(() => {
    const holder = ballisticsHolderRef.current;
    if (!holder) return;
    while (holder.children.length > 0) {
      const child = holder.children[0];
      holder.remove(child);
      disposeObjectTree(child);
    }
    if (!hasBallistics || !ballisticsVisible) return;
    holder.add(
      buildBallisticsOverlay(
        {
          visible: ballisticsVisible,
          muzzleOffset: [muzzleX, muzzleY, muzzleZ],
          velocity: bVelocity,
          spreadDegrees: bSpread,
          gravity: bGravity,
          maxRange: bMaxRange,
          pelletCount: bPelletCount,
        },
        theme,
      ),
    );
  }, [
    hasBallistics,
    ballisticsVisible,
    muzzleX,
    muzzleY,
    muzzleZ,
    bVelocity,
    bSpread,
    bGravity,
    bMaxRange,
    bPelletCount,
    theme,
  ]);

  // Position camera appropriately for each pose mode / reset signal
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    controls.maxDistance = hasBallistics ? 16.0 : 8.0;

    if (poseMode === 'firstperson') {
      if (camera.fov !== FIRST_PERSON_FOV) {
        camera.fov = FIRST_PERSON_FOV;
        camera.updateProjectionMatrix();
      }
      camera.position.set(0, 0, 0);
      camera.lookAt(0, 0, -1);
      return;
    }

    if (camera.fov !== DEFAULT_MAIN_FOV) {
      camera.fov = DEFAULT_MAIN_FOV;
      camera.updateProjectionMatrix();
    }

    if (poseMode === 'thirdperson') {
      camera.position.set(
        DEFAULT_THIRD_PERSON_CAM[0],
        DEFAULT_THIRD_PERSON_CAM[1],
        DEFAULT_THIRD_PERSON_CAM[2],
      );
      controls.target.set(0, 0.05, -0.15);
    } else if (poseMode === 'gui') {
      const cam = kind === 'block' ? DEFAULT_GUI_BLOCK_CAM : DEFAULT_GUI_ITEM_CAM;
      camera.position.set(cam[0], cam[1], cam[2]);
      controls.target.set(0, 0, 0);
    } else if (poseMode === 'ground') {
      camera.position.set(
        DEFAULT_GROUND_CAM[0],
        DEFAULT_GROUND_CAM[1],
        DEFAULT_GROUND_CAM[2],
      );
      controls.target.set(0, -0.1, 0);
    } else if (hasBallistics) {
      camera.position.set(
        DEFAULT_BALLISTICS_CAM[0],
        DEFAULT_BALLISTICS_CAM[1],
        DEFAULT_BALLISTICS_CAM[2],
      );
      controls.target.set(
        DEFAULT_BALLISTICS_TARGET[0],
        DEFAULT_BALLISTICS_TARGET[1],
        DEFAULT_BALLISTICS_TARGET[2],
      );
    } else {
      const pos = kind === 'block' ? DEFAULT_BLOCK_CAM : DEFAULT_ITEM_CAM;
      camera.position.set(pos[0], pos[1], pos[2]);
      controls.target.set(0, 0, 0);
    }
    controls.update();
  }, [kind, elementId, resetSignal, hasBallistics, poseMode]);

  // Rebuild model mesh whenever JSON, OBJ/MTL, face textures, or primary texture changes
  const objOverridePath = objAssetOverride?.objPath ?? null;
  const objOverrideMtl = objAssetOverride?.mtlPath ?? null;
  const faceUrlKey = faceTextureUrls
    ? FACE_DIRS_KEY(faceTextureUrls)
    : '';
  const siblingKey = Object.keys(siblingTextures).sort().join('|');

  useEffect(() => {
    let cancelled = false;

    const rebuild = async () => {
      let nextGroup: THREE.Group;
      let resolvedHasTex = false;

      if (objOverridePath) {
        try {
          const bundle = await loadObjAssetBundle({
            objPath: objOverridePath,
            mtlPath: objOverrideMtl,
            extraTexturePaths: objAssetOverride?.extraTexturePaths,
          });
          if (cancelled) return;
          const res = await buildObjModelObject(
            bundle,
            {
              ...siblingTexturesRef.current,
              ...(objAssetOverride?.extraTextureUrls ?? {}),
            },
            textureDataUrl,
            theme,
          );
          if (cancelled) {
            disposeObjectTree(res.group);
            return;
          }
          nextGroup = res.group;
          resolvedHasTex = res.hasTexture;
          parsedDisplayRef.current = displayTransformsRef.current;
          setParseError(null);
          onStatusChangeRef.current?.({
            mode: 'forge_obj',
            parent: null,
            parseError: null,
          });
        } catch (err) {
          if (cancelled) return;
          setParseError(String(err));
          onStatusChangeRef.current?.({
            mode: 'forge_obj',
            parent: null,
            parseError: String(err),
          });
          nextGroup = new THREE.Group();
        }
      } else {
        const parsed = await loadParsedModel(kind, modelPath, modelJsonOverride);
        if (cancelled) return;
        parsedDisplayRef.current = parsed.display ?? null;
        setParseError(parsed.parseError);
        onStatusChangeRef.current?.({
          mode: parsed.mode,
          parent: parsed.parent,
          parseError: parsed.parseError,
        });

        if (parsed.mode === 'forge_obj' && parsed.objModelRef) {
          const objPath = resolveObjPathFromModelRef(modelPath, parsed.objModelRef);
          if (objPath) {
            try {
              const bundle = await loadObjAssetBundle({ objPath });
              if (cancelled) return;
              const res = await buildObjModelObject(
                bundle,
                siblingTexturesRef.current,
                textureDataUrl,
                theme,
              );
              if (cancelled) {
                disposeObjectTree(res.group);
                return;
              }
              nextGroup = res.group;
              resolvedHasTex = res.hasTexture;
            } catch (err) {
              if (cancelled) return;
              setParseError(String(err));
              nextGroup = new THREE.Group();
            }
          } else {
            nextGroup = new THREE.Group();
          }
        } else {
          const res = await buildModelObject(
            parsed,
            textureDataUrl,
            modId,
            kind,
            elementId,
            siblingTexturesRef.current,
            faceTextureUrls,
            theme,
          );
          if (cancelled) {
            disposeObjectTree(res.group);
            return;
          }
          nextGroup = res.group;
          resolvedHasTex = res.hasTexture;
        }
      }

      if (builtModelRef.current) {
        disposeObjectTree(builtModelRef.current);
      }
      builtModelRef.current = nextGroup;
      syncModelAttachment();
      setHasTexture(resolvedHasTex);
    };

    void rebuild();

    return () => {
      cancelled = true;
    };
  }, [
    kind,
    modId,
    elementId,
    modelPath,
    modelJsonOverride,
    modelRevision,
    textureDataUrl,
    theme,
    objOverridePath,
    objOverrideMtl,
    faceUrlKey,
    siblingKey,
  ]);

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
          Model: {parseError}
        </div>
      )}
    </div>
  );
}

function FACE_DIRS_KEY(urls: Partial<Record<FaceDir, string>>): string {
  return (['up', 'down', 'north', 'south', 'east', 'west'] as FaceDir[])
    .map((d) => `${d}:${urls[d]?.length ?? 0}`)
    .join(',');
}
