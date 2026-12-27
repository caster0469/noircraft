import type { Locale } from '../i18n';
import type {
  ModProjectileEntry,
  ProjectileDraft,
  WeaponHoldPose,
  WeaponModelSource,
} from '../types';

export const DEFAULT_MUZZLE_OFFSET: [number, number, number] = [0.0, 0.0, 0.5];
export const MC_PROJECTILE_GRAVITY = 0.03; // blocks/tick^2 for ThrowableItemProjectile
export const MC_PROJECTILE_DRAG = 0.99;

export function createEmptyProjectileDraft(): ProjectileDraft {
  return {
    id: '',
    nameJa: '',
    nameEn: '',
    mode: 'ranged',
    holdPose: 'two_hand',
    modelSource: '2d',
    muzzleOffset: [...DEFAULT_MUZZLE_OFFSET],
    damage: 4,
    maxRange: 48,
    velocity: 1.8,
    spreadDegrees: 2.5,
    gravity: true,
    cooldownTicks: 10,
    pelletCount: 1,
    consumeOnUse: true,
    ammoItemId: '',
    explosionPower: 0,
    textureSourcePath: null,
    textureBase64: null,
  };
}

export function projectileEntryToDraft(entry: ModProjectileEntry): ProjectileDraft {
  return {
    id: entry.id,
    nameJa: entry.nameJa,
    nameEn: entry.nameEn,
    mode: entry.mode,
    holdPose: entry.holdPose,
    modelSource: entry.modelSource,
    muzzleOffset: [
      entry.muzzleOffset[0] ?? 0,
      entry.muzzleOffset[1] ?? 0,
      entry.muzzleOffset[2] ?? 0.5,
    ],
    damage: entry.damage,
    maxRange: entry.maxRange,
    velocity: entry.velocity,
    spreadDegrees: entry.spreadDegrees,
    gravity: entry.gravity,
    cooldownTicks: entry.cooldownTicks,
    pelletCount: entry.pelletCount,
    consumeOnUse: entry.consumeOnUse,
    ammoItemId: entry.ammoItemId ?? '',
    explosionPower: entry.explosionPower,
    textureSourcePath: null,
    textureBase64: null,
  };
}

export function getHoldPoseOptions(
  locale: Locale,
): { value: WeaponHoldPose; label: string }[] {
  return locale === 'ja'
    ? [
        { value: 'one_hand', label: '片手持ち (One Hand)' },
        { value: 'two_hand', label: '両手構え (Two Hand)' },
      ]
    : [
        { value: 'one_hand', label: 'One Hand (ArmPose.ITEM)' },
        { value: 'two_hand', label: 'Two Hand (CROSSBOW_HOLD)' },
      ];
}

export function getModelSourceOptions(
  locale: Locale,
): { value: WeaponModelSource; label: string }[] {
  return locale === 'ja'
    ? [
        { value: '2d', label: '2D アイテム (PNG)' },
        { value: 'blockbench', label: 'Blockbench (elements JSON)' },
        { value: 'blender_obj', label: 'Blender OBJ (JSON 変換)' },
      ]
    : [
        { value: '2d', label: '2D Item (PNG)' },
        { value: 'blockbench', label: 'Blockbench (elements JSON)' },
        { value: 'blender_obj', label: 'Blender OBJ (JSON)' },
      ];
}

/**
 * Computes visual scale (scene units per Minecraft block) so trajectories of any
 * maxRange (1..512 blocks) stay readable inside the 3D Ballistics Viewport.
 */
export function computeBallisticsScale(maxRange: number): number {
  const safeRange = Math.max(1, Number.isFinite(maxRange) ? maxRange : 48);
  const targetSpanUnits = 3.2;
  return Math.min(0.28, Math.max(0.015, targetSpanUnits / safeRange));
}

export interface TrajectoryResult {
  points: [number, number, number][];
  totalBlocks: number;
  maxDropBlocks: number;
  ticks: number;
}

/**
 * Simulates Minecraft ThrowableItemProjectile motion starting from the muzzle origin
 * along local forward (-Z), stopping at `maxRange` blocks traveled from spawn.
 */
export function simulateTrajectory(
  muzzleOffset: [number, number, number],
  velocity: number,
  gravity: boolean,
  maxRange: number,
): TrajectoryResult {
  const scale = computeBallisticsScale(maxRange);
  const ox = muzzleOffset[0];
  const oy = muzzleOffset[1];
  const oz = -muzzleOffset[2];

  const safeVel = Math.max(0.05, Number.isFinite(velocity) ? velocity : 1.0);
  const safeMax = Math.max(1, Number.isFinite(maxRange) ? maxRange : 48);
  const maxDistSq = safeMax * safeMax;

  let x = 0;
  let y = 0;
  let z = 0;
  const vx = 0;
  let vy = 0;
  let vz = -safeVel;

  const points: [number, number, number][] = [[ox, oy, oz]];
  let maxDrop = 0;
  let ticks = 0;
  const maxTicks = 240;

  for (let i = 0; i < maxTicks; i += 1) {
    x += vx;
    y += vy;
    z += vz;
    ticks += 1;

    const distSq = x * x + y * y + z * z;
    if (-y > maxDrop) maxDrop = -y;

    if (distSq >= maxDistSq) {
      const dist = Math.sqrt(distSq);
      const ratio = dist > 0 ? safeMax / dist : 1;
      const cx = x * ratio;
      const cy = y * ratio;
      const cz = z * ratio;
      points.push([ox + cx * scale, oy + cy * scale, oz + cz * scale]);
      return {
        points,
        totalBlocks: safeMax,
        maxDropBlocks: Math.max(0, -cy),
        ticks,
      };
    }

    points.push([ox + x * scale, oy + y * scale, oz + z * scale]);

    // Minecraft drag & gravity update order
    vz *= MC_PROJECTILE_DRAG;
    vy *= MC_PROJECTILE_DRAG;
    if (gravity) {
      vy -= MC_PROJECTILE_GRAVITY;
    }

    if (Math.abs(vz) < 0.005 && Math.abs(vy) < 0.005) {
      break;
    }
  }

  return {
    points,
    totalBlocks: Math.sqrt(x * x + y * y + z * z),
    maxDropBlocks: maxDrop,
    ticks,
  };
}
