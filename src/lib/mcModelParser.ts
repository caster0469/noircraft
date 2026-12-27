import type { ModElementKind } from '../types';

export type McFaceDir = 'north' | 'south' | 'east' | 'west' | 'up' | 'down';

export interface McModelRotation {
  origin: [number, number, number];
  axis: 'x' | 'y' | 'z';
  angle: number;
  rescale?: boolean;
}

export interface McModelFace {
  uv?: [number, number, number, number];
  texture: string;
  cullface?: McFaceDir;
  rotation?: number;
  tintindex?: number;
}

export interface McModelElement {
  from: [number, number, number];
  to: [number, number, number];
  rotation?: McModelRotation;
  shade?: boolean;
  faces?: Partial<Record<McFaceDir, McModelFace>>;
}

export interface McModelJson {
  parent?: string;
  textures?: Record<string, string>;
  elements?: McModelElement[];
  ambientocclusion?: boolean;
}

export type ParsedModelMode =
  | 'elements'
  | 'cube_all'
  | 'cube'
  | 'item_generated'
  | 'item_handheld';

export interface ParsedMcModel {
  mode: ParsedModelMode;
  parent: string | null;
  textures: Record<string, string>;
  elements: McModelElement[];
  faceTextures: Record<McFaceDir, string | null>;
  itemLayerTextures: string[];
  parseError: string | null;
}

const ALL_FACES: McFaceDir[] = ['north', 'south', 'east', 'west', 'up', 'down'];

/** Normalizes a Minecraft resource location (e.g. `minecraft:block/cube_all` -> `block/cube_all`). */
export function stripNamespace(ref: string): { namespace: string; path: string } {
  const trimmed = ref.trim();
  const idx = trimmed.indexOf(':');
  if (idx === -1) {
    return { namespace: 'minecraft', path: trimmed };
  }
  return {
    namespace: trimmed.slice(0, idx),
    path: trimmed.slice(idx + 1),
  };
}

/**
 * Resolves `#texture_var` references recursively with a cycle guard.
 * Returns a concrete texture resource path (without leading `#`), or null if unresolved.
 */
export function resolveTextureVariable(
  ref: string | null | undefined,
  textures: Record<string, string>,
  depth = 0,
): string | null {
  if (!ref || depth > 12) return null;
  const trimmed = ref.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('#')) {
    return trimmed;
  }
  const key = trimmed.slice(1);
  if (!(key in textures)) return null;
  return resolveTextureVariable(textures[key], textures, depth + 1);
}

/**
 * Given a model file path like `.../assets/<modid>/models/block/foo.json` and a parent
 * ref like `<modid>:block/bar`, returns the resolved local filesystem path if it belongs
 * to the same mod assets directory.
 */
export function resolveParentModelPath(
  currentModelPath: string | null | undefined,
  parentRef: string | null | undefined,
): string | null {
  if (!currentModelPath || !parentRef) return null;
  const { namespace, path } = stripNamespace(parentRef);
  if (namespace === 'minecraft') return null;

  const normalized = currentModelPath.replace(/\\/g, '/');
  const marker = '/assets/';
  const assetsIdx = normalized.lastIndexOf(marker);
  if (assetsIdx === -1) return null;

  const afterAssets = normalized.slice(assetsIdx + marker.length);
  const slashIdx = afterAssets.indexOf('/');
  if (slashIdx === -1) return null;

  const currentModId = afterAssets.slice(0, slashIdx);
  if (namespace !== currentModId && !parentRef.includes(':')) {
    return null;
  }
  if (namespace !== currentModId) {
    // Only read parent models belonging to the active mod namespace.
    return null;
  }

  const base = normalized.slice(0, assetsIdx + marker.length);
  const cleanRel = path.replace(/^\/+/, '').replace(/\.json$/i, '');
  if (cleanRel.includes('..')) return null;

  return `${base}${namespace}/models/${cleanRel}.json`;
}

function isTuple3(value: unknown): value is [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function isTuple4(value: unknown): value is [number, number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

function sanitizeRotation(raw: unknown): McModelRotation | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!isTuple3(obj.origin)) return undefined;
  if (obj.axis !== 'x' && obj.axis !== 'y' && obj.axis !== 'z') return undefined;
  if (typeof obj.angle !== 'number' || !Number.isFinite(obj.angle)) return undefined;
  return {
    origin: obj.origin,
    axis: obj.axis,
    angle: obj.angle,
    rescale: obj.rescale === true,
  };
}

function sanitizeFaces(
  raw: unknown,
): Partial<Record<McFaceDir, McModelFace>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const result: Partial<Record<McFaceDir, McModelFace>> = {};
  for (const dir of ALL_FACES) {
    const faceRaw = obj[dir];
    if (!faceRaw || typeof faceRaw !== 'object') continue;
    const faceObj = faceRaw as Record<string, unknown>;
    if (typeof faceObj.texture !== 'string') continue;
    const face: McModelFace = { texture: faceObj.texture };
    if (isTuple4(faceObj.uv)) {
      face.uv = faceObj.uv;
    }
    if (typeof faceObj.rotation === 'number' && Number.isFinite(faceObj.rotation)) {
      face.rotation = faceObj.rotation;
    }
    if (typeof faceObj.tintindex === 'number' && Number.isFinite(faceObj.tintindex)) {
      face.tintindex = faceObj.tintindex;
    }
    result[dir] = face;
  }
  return result;
}

function sanitizeElements(raw: unknown): McModelElement[] {
  if (!Array.isArray(raw)) return [];
  const elements: McModelElement[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (!isTuple3(obj.from) || !isTuple3(obj.to)) continue;
    elements.push({
      from: obj.from,
      to: obj.to,
      rotation: sanitizeRotation(obj.rotation),
      shade: typeof obj.shade === 'boolean' ? obj.shade : undefined,
      faces: sanitizeFaces(obj.faces),
    });
  }
  return elements;
}

export function parseRawModelObject(rawJson: string): {
  model: McModelJson | null;
  error: string | null;
} {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { model: null, error: 'Model JSON root must be an object.' };
    }
    const obj = parsed as Record<string, unknown>;
    const textures: Record<string, string> = {};
    if (obj.textures && typeof obj.textures === 'object' && !Array.isArray(obj.textures)) {
      for (const [k, v] of Object.entries(obj.textures as Record<string, unknown>)) {
        if (typeof v === 'string') {
          textures[k] = v;
        }
      }
    }
    return {
      model: {
        parent: typeof obj.parent === 'string' ? obj.parent : undefined,
        textures,
        elements: sanitizeElements(obj.elements),
        ambientocclusion:
          typeof obj.ambientocclusion === 'boolean' ? obj.ambientocclusion : undefined,
      },
      error: null,
    };
  } catch (err) {
    return {
      model: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function emptyFaceTextures(): Record<McFaceDir, string | null> {
  return {
    north: null,
    south: null,
    east: null,
    west: null,
    up: null,
    down: null,
  };
}

function buildFaceTextures(
  parentPath: string,
  textures: Record<string, string>,
): Record<McFaceDir, string | null> {
  const resolve = (keys: string[]): string | null => {
    for (const key of keys) {
      const val = resolveTextureVariable(`#${key}`, textures);
      if (val) return val;
    }
    return null;
  };

  if (parentPath === 'block/cube_column' || parentPath === 'block/cube_column_horizontal') {
    const end = resolve(['end', 'up', 'down', 'all', 'particle']);
    const side = resolve(['side', 'all', 'particle']);
    return {
      north: side,
      south: side,
      east: side,
      west: side,
      up: end,
      down: end,
    };
  }

  if (parentPath === 'block/orientable' || parentPath === 'block/orientable_with_bottom') {
    const front = resolve(['front', 'north', 'side', 'all', 'particle']);
    const side = resolve(['side', 'all', 'particle']);
    const top = resolve(['top', 'up', 'end', 'side', 'all', 'particle']);
    const bottom = resolve(['bottom', 'down', 'top', 'up', 'side', 'all', 'particle']);
    return {
      north: front,
      south: side,
      east: side,
      west: side,
      up: top,
      down: bottom,
    };
  }

  if (parentPath === 'block/cube_bottom_top') {
    const top = resolve(['top', 'up', 'end', 'side', 'all', 'particle']);
    const bottom = resolve(['bottom', 'down', 'end', 'side', 'all', 'particle']);
    const side = resolve(['side', 'all', 'particle']);
    return {
      north: side,
      south: side,
      east: side,
      west: side,
      up: top,
      down: bottom,
    };
  }

  if (parentPath === 'block/cube_all') {
    const all = resolve(['all', 'particle', 'north', 'side', 'layer0']);
    return {
      north: all,
      south: all,
      east: all,
      west: all,
      up: all,
      down: all,
    };
  }

  const fallback = resolve(['all', 'particle', 'side', 'north', 'layer0']);
  return {
    north: resolve(['north', 'front', 'side', 'all', 'particle']) ?? fallback,
    south: resolve(['south', 'side', 'all', 'particle']) ?? fallback,
    east: resolve(['east', 'side', 'all', 'particle']) ?? fallback,
    west: resolve(['west', 'side', 'all', 'particle']) ?? fallback,
    up: resolve(['up', 'top', 'end', 'all', 'particle']) ?? fallback,
    down: resolve(['down', 'bottom', 'end', 'all', 'particle']) ?? fallback,
  };
}

/**
 * Merges a child->root chain of parsed Minecraft models into a single renderable model.
 */
export function resolveMcModelChain(
  chain: McModelJson[],
  fallbackKind: ModElementKind,
  parseError: string | null = null,
): ParsedMcModel {
  const mergedTextures: Record<string, string> = {};
  let mergedElements: McModelElement[] = [];
  let rootParent: string | null = null;

  // Iterate from root ancestor down to child so child overrides parent.
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const model = chain[i];
    if (model.textures) {
      Object.assign(mergedTextures, model.textures);
    }
    if (model.elements && model.elements.length > 0) {
      mergedElements = model.elements;
    }
    if (model.parent && !rootParent) {
      rootParent = model.parent;
    }
  }

  const deepestParent =
    chain.length > 0 ? chain[chain.length - 1].parent ?? rootParent : null;
  const parentPath = deepestParent ? stripNamespace(deepestParent).path : '';

  if (mergedElements.length > 0) {
    return {
      mode: 'elements',
      parent: deepestParent ?? null,
      textures: mergedTextures,
      elements: mergedElements,
      faceTextures: emptyFaceTextures(),
      itemLayerTextures: [],
      parseError,
    };
  }

  const isHandheld =
    parentPath === 'item/handheld' || parentPath === 'item/handheld_rod';
  const isGenerated = parentPath === 'item/generated';
  const isCubeAll = parentPath === 'block/cube_all';
  const isCubeVariant =
    parentPath === 'block/cube' ||
    parentPath === 'block/cube_column' ||
    parentPath === 'block/cube_column_horizontal' ||
    parentPath === 'block/cube_bottom_top' ||
    parentPath === 'block/orientable' ||
    parentPath === 'block/orientable_with_bottom' ||
    parentPath.startsWith('block/cube_');

  if (isHandheld || isGenerated || (!parentPath && fallbackKind === 'item')) {
    const layers: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const resolved = resolveTextureVariable(`#layer${i}`, mergedTextures);
      if (resolved) layers.push(resolved);
    }
    return {
      mode: isHandheld ? 'item_handheld' : 'item_generated',
      parent: deepestParent ?? (isHandheld ? 'minecraft:item/handheld' : 'minecraft:item/generated'),
      textures: mergedTextures,
      elements: [],
      faceTextures: emptyFaceTextures(),
      itemLayerTextures: layers,
      parseError,
    };
  }

  if (isCubeAll) {
    return {
      mode: 'cube_all',
      parent: deepestParent ?? 'minecraft:block/cube_all',
      textures: mergedTextures,
      elements: [],
      faceTextures: buildFaceTextures('block/cube_all', mergedTextures),
      itemLayerTextures: [],
      parseError,
    };
  }

  if (isCubeVariant || fallbackKind === 'block') {
    return {
      mode: parentPath === 'block/cube_all' ? 'cube_all' : 'cube',
      parent: deepestParent ?? 'minecraft:block/cube_all',
      textures: mergedTextures,
      elements: [],
      faceTextures: buildFaceTextures(parentPath || 'block/cube_all', mergedTextures),
      itemLayerTextures: [],
      parseError,
    };
  }

  return {
    mode: 'item_generated',
    parent: deepestParent ?? 'minecraft:item/generated',
    textures: mergedTextures,
    elements: [],
    faceTextures: emptyFaceTextures(),
    itemLayerTextures: [],
    parseError,
  };
}

/**
 * Matches a texture reference (e.g. `modid:block/ruby_block`) against the element's
 * primary texture or a map of sibling textures already loaded in memory.
 */
export function lookupTextureDataUrl(
  texRef: string | null | undefined,
  primaryDataUrl: string | null,
  primaryModId: string,
  primaryKind: ModElementKind,
  primaryElementId: string,
  siblingTextures: Record<string, string>,
): string | null {
  if (!texRef) return primaryDataUrl;
  const trimmed = texRef.trim();
  const { namespace, path } = stripNamespace(trimmed);
  const fullKey = `${namespace}:${path}`;
  const expectedPrimaryPath = `${primaryKind}/${primaryElementId}`;
  const expectedPrimaryFull = primaryModId
    ? `${primaryModId}:${expectedPrimaryPath}`
    : expectedPrimaryPath;

  // Always prefer the active element's live/draft texture when referencing itself.
  if (
    path === expectedPrimaryPath ||
    fullKey === expectedPrimaryFull ||
    (!primaryModId && path.endsWith(`/${primaryElementId}`))
  ) {
    return primaryDataUrl;
  }

  if (fullKey in siblingTextures) return siblingTextures[fullKey];
  if (path in siblingTextures) return siblingTextures[path];

  const baseName = path.split('/').pop() ?? path;
  if (baseName in siblingTextures) return siblingTextures[baseName];

  return primaryDataUrl;
}
