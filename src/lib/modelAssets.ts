import type {
  DisplayTransform,
  DisplayTransformSlot,
  FaceDir,
  ModelDisplayTransforms,
  PreviewPoseMode,
} from '../types';

export const FACE_DIRS: FaceDir[] = ['up', 'down', 'north', 'south', 'east', 'west'];

export const FACE_LABELS: Record<FaceDir, { ja: string; en: string }> = {
  up: { ja: '上 (UP)', en: 'UP' },
  down: { ja: '下 (DOWN)', en: 'DOWN' },
  north: { ja: '北 (NORTH)', en: 'NORTH' },
  south: { ja: '南 (SOUTH)', en: 'SOUTH' },
  east: { ja: '東 (EAST)', en: 'EAST' },
  west: { ja: '西 (WEST)', en: 'WEST' },
};

export const DISPLAY_SLOTS: {
  slot: DisplayTransformSlot;
  pose: PreviewPoseMode;
  labelJa: string;
  labelEn: string;
}[] = [
  {
    slot: 'firstperson_righthand',
    pose: 'firstperson',
    labelJa: '1人称 (右手)',
    labelEn: '1st Person',
  },
  {
    slot: 'thirdperson_righthand',
    pose: 'thirdperson',
    labelJa: '3人称 (右手)',
    labelEn: '3rd Person',
  },
  {
    slot: 'gui',
    pose: 'gui',
    labelJa: 'GUI',
    labelEn: 'GUI',
  },
  {
    slot: 'ground',
    pose: 'ground',
    labelJa: 'Ground (落下)',
    labelEn: 'Ground',
  },
];

export function poseModeToDisplaySlot(pose: PreviewPoseMode): DisplayTransformSlot | null {
  switch (pose) {
    case 'firstperson':
      return 'firstperson_righthand';
    case 'thirdperson':
      return 'thirdperson_righthand';
    case 'gui':
      return 'gui';
    case 'ground':
      return 'ground';
    default:
      return null;
  }
}

export function createIdentityTransform(): DisplayTransform {
  return {
    rotation: [0, 0, 0],
    translation: [0, 0, 0],
    scale: [1, 1, 1],
  };
}

export type DisplayPresetId = 'standard' | 'rifle' | 'sword';

export const DISPLAY_TRANSFORM_PRESETS: Record<
  DisplayPresetId,
  ModelDisplayTransforms
> = {
  standard: {
    firstperson_righthand: {
      rotation: [0, -90, 25],
      translation: [1.13, 3.2, 1.13],
      scale: [0.68, 0.68, 0.68],
    },
    thirdperson_righthand: {
      rotation: [0, 0, 0],
      translation: [0, 3, 1],
      scale: [0.55, 0.55, 0.55],
    },
    gui: {
      rotation: [0, 0, 0],
      translation: [0, 0, 0],
      scale: [1, 1, 1],
    },
    ground: {
      rotation: [0, 0, 0],
      translation: [0, 2, 0],
      scale: [0.5, 0.5, 0.5],
    },
  },
  rifle: {
    firstperson_righthand: {
      rotation: [0, 0, 0],
      translation: [0.5, 2.5, -2.0],
      scale: [0.9, 0.9, 0.9],
    },
    thirdperson_righthand: {
      rotation: [0, 0, 0],
      translation: [0, 2.5, -2.5],
      scale: [0.85, 0.85, 0.85],
    },
    gui: {
      rotation: [15, -45, -10],
      translation: [0, -1, 0],
      scale: [0.75, 0.75, 0.75],
    },
    ground: {
      rotation: [0, 0, 90],
      translation: [0, 2, 0],
      scale: [0.55, 0.55, 0.55],
    },
  },
  sword: {
    firstperson_righthand: {
      rotation: [0, -90, 25],
      translation: [1.13, 3.2, 1.13],
      scale: [0.68, 0.68, 0.68],
    },
    thirdperson_righthand: {
      rotation: [0, -90, 55],
      translation: [0, 4.0, 0.5],
      scale: [0.85, 0.85, 0.85],
    },
    gui: {
      rotation: [0, 0, 0],
      translation: [0, 0, 0],
      scale: [1, 1, 1],
    },
    ground: {
      rotation: [0, 0, 0],
      translation: [0, 2, 0],
      scale: [0.5, 0.5, 0.5],
    },
  },
};

export function cloneDisplayTransforms(
  src?: ModelDisplayTransforms | null,
): ModelDisplayTransforms {
  if (!src) return {};
  const out: ModelDisplayTransforms = {};
  for (const { slot } of DISPLAY_SLOTS) {
    const t = src[slot];
    if (t) {
      out[slot] = {
        rotation: [t.rotation[0], t.rotation[1], t.rotation[2]],
        translation: [t.translation[0], t.translation[1], t.translation[2]],
        scale: [t.scale[0], t.scale[1], t.scale[2]],
      };
    }
  }
  return out;
}

export function getDisplayTransformOrDefault(
  display: ModelDisplayTransforms | null | undefined,
  slot: DisplayTransformSlot,
): DisplayTransform {
  const existing = display?.[slot];
  if (!existing) return createIdentityTransform();
  return existing;
}

export function basenameOf(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.split(/[\\/]/).pop() ?? path;
}
