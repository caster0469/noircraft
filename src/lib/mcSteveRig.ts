import * as THREE from 'three';
import type { HoldPose, ThemeMode } from '../types';

export interface SteveRig {
  root: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  headPivot: THREE.Group;
  itemMount: THREE.Group;
  targetRightRot: THREE.Euler;
  targetLeftRot: THREE.Euler;
}

export interface FirstPersonRig {
  root: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  itemMount: THREE.Group;
  targetRightRot: THREE.Euler;
  targetLeftRot: THREE.Euler;
  targetLeftPos: THREE.Vector3;
}

function createMonochromePart(
  w: number,
  h: number,
  d: number,
  theme: ThemeMode,
  opacity = 0.28,
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(w, h, d);
  const fillColor = theme === 'dark' ? 0xd4d4d4 : 0x404040;
  const edgeColor = theme === 'dark' ? 0xf5f5f5 : 0x171717;

  const mat = new THREE.MeshBasicMaterial({
    color: fillColor,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  const wireGeo = new THREE.EdgesGeometry(geo);
  const wireMat = new THREE.LineBasicMaterial({
    color: edgeColor,
    transparent: true,
    opacity: theme === 'dark' ? 0.55 : 0.48,
  });
  const wire = new THREE.LineSegments(wireGeo, wireMat);
  group.add(wire);

  return group;
}

/**
 * Builds a minimal translucent monochrome Minecraft Steve rig in pixel-scaled units
 * (1 block = 1.0 unit = 16 px). Faces forward along -Z.
 */
export function buildSteveRig(theme: ThemeMode): SteveRig {
  const px = 1 / 16;
  const root = new THREE.Group();

  // Legs (y: 0..12px)
  const rightLeg = createMonochromePart(4 * px, 12 * px, 4 * px, theme, 0.22);
  rightLeg.position.set(2 * px, 6 * px, 0);
  root.add(rightLeg);

  const leftLeg = createMonochromePart(4 * px, 12 * px, 4 * px, theme, 0.22);
  leftLeg.position.set(-2 * px, 6 * px, 0);
  root.add(leftLeg);

  // Torso (y: 12..24px)
  const torso = createMonochromePart(8 * px, 12 * px, 4 * px, theme, 0.26);
  torso.position.set(0, 18 * px, 0);
  root.add(torso);

  // Head pivot at neck (y: 24px)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 24 * px, 0);
  const head = createMonochromePart(8 * px, 8 * px, 8 * px, theme, 0.3);
  head.position.set(0, 4 * px, 0);
  headPivot.add(head);

  // Subtle visor line on the front (-Z) so forward orientation is unmistakable
  const visorGeo = new THREE.BoxGeometry(6 * px, 1.2 * px, 0.25 * px);
  const visorMat = new THREE.MeshBasicMaterial({
    color: theme === 'dark' ? 0xffffff : 0x0a0a0a,
    transparent: true,
    opacity: 0.45,
  });
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 4.2 * px, -4.05 * px);
  headPivot.add(visor);
  root.add(headPivot);

  // Right Arm pivot at shoulder (x: +6px, y: 22px)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(6 * px, 22 * px, 0);
  const rightArmMesh = createMonochromePart(4 * px, 12 * px, 4 * px, theme, 0.3);
  rightArmMesh.position.set(0, -4 * px, 0);
  rightArmPivot.add(rightArmMesh);

  // Item mount placed in front of the right hand (-Z from hand center)
  const itemMount = new THREE.Group();
  itemMount.position.set(0, -9 * px, -2.5 * px);
  rightArmPivot.add(itemMount);
  root.add(rightArmPivot);

  // Left Arm pivot at shoulder (x: -6px, y: 22px)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-6 * px, 22 * px, 0);
  const leftArmMesh = createMonochromePart(4 * px, 12 * px, 4 * px, theme, 0.3);
  leftArmMesh.position.set(0, -4 * px, 0);
  leftArmPivot.add(leftArmMesh);
  root.add(leftArmPivot);

  // Center Steve vertically around origin so OrbitControls frames him naturally
  root.position.set(0, -1.0, 0);

  return {
    root,
    rightArmPivot,
    leftArmPivot,
    headPivot,
    itemMount,
    targetRightRot: new THREE.Euler(0, 0, 0),
    targetLeftRot: new THREE.Euler(0, 0, 0),
  };
}

/**
 * Sets target arm rotations on the 3rd-person Steve rig matching Minecraft's
 * HumanoidModel.ArmPose.ITEM (one_hand) vs CROSSBOW_HOLD (two_hand).
 */
export function setSteveHoldPoseTargets(rig: SteveRig, holdPose: HoldPose): void {
  if (holdPose === 'two_hand') {
    // Both arms raised forward & angled inward around the grip (CROSSBOW_HOLD style)
    rig.targetRightRot.set(THREE.MathUtils.degToRad(88), THREE.MathUtils.degToRad(16), THREE.MathUtils.degToRad(-6));
    rig.targetLeftRot.set(THREE.MathUtils.degToRad(86), THREE.MathUtils.degToRad(-38), THREE.MathUtils.degToRad(10));
  } else {
    // Standard single right-hand raise (ArmPose.ITEM), left arm relaxed
    rig.targetRightRot.set(THREE.MathUtils.degToRad(34), THREE.MathUtils.degToRad(0), THREE.MathUtils.degToRad(0));
    rig.targetLeftRot.set(THREE.MathUtils.degToRad(4), THREE.MathUtils.degToRad(0), THREE.MathUtils.degToRad(-3));
  }
}

export function stepSteveRigAnimation(rig: SteveRig, dt: number, snap = false): void {
  const t = snap ? 1 : Math.min(1, dt * 10);
  rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
    rig.rightArmPivot.rotation.x,
    rig.targetRightRot.x,
    t,
  );
  rig.rightArmPivot.rotation.y = THREE.MathUtils.lerp(
    rig.rightArmPivot.rotation.y,
    rig.targetRightRot.y,
    t,
  );
  rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(
    rig.rightArmPivot.rotation.z,
    rig.targetRightRot.z,
    t,
  );
  rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.x,
    rig.targetLeftRot.x,
    t,
  );
  rig.leftArmPivot.rotation.y = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.y,
    rig.targetLeftRot.y,
    t,
  );
  rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.z,
    rig.targetLeftRot.z,
    t,
  );
}

/**
 * Minimal translucent monochrome first-person arms rig for `1人称` mode and the
 * bottom-left PIP inset in `3人称` mode.
 */
export function buildFirstPersonRig(theme: ThemeMode): FirstPersonRig {
  const root = new THREE.Group();

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.62, -0.52, -0.58);
  const rightArmMesh = createMonochromePart(0.24, 0.24, 0.72, theme, 0.26);
  rightArmMesh.position.set(0, -0.1, 0.26);
  rightArmPivot.add(rightArmMesh);

  const itemMount = new THREE.Group();
  itemMount.position.set(-0.08, 0.16, -0.22);
  rightArmPivot.add(itemMount);
  root.add(rightArmPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.55, -0.58, -0.58);
  const leftArmMesh = createMonochromePart(0.24, 0.24, 0.72, theme, 0.26);
  leftArmMesh.position.set(0, -0.1, 0.26);
  leftArmPivot.add(leftArmMesh);
  root.add(leftArmPivot);

  return {
    root,
    rightArmPivot,
    leftArmPivot,
    itemMount,
    targetRightRot: new THREE.Euler(0, 0, 0),
    targetLeftRot: new THREE.Euler(0, 0, 0),
    targetLeftPos: new THREE.Vector3(-0.55, -0.58, -0.58),
  };
}

export function setFirstPersonPoseTargets(
  rig: FirstPersonRig,
  holdPose: HoldPose,
): void {
  if (holdPose === 'two_hand') {
    rig.targetRightRot.set(THREE.MathUtils.degToRad(4), THREE.MathUtils.degToRad(14), 0);
    rig.targetLeftRot.set(THREE.MathUtils.degToRad(10), THREE.MathUtils.degToRad(-38), THREE.MathUtils.degToRad(12));
    rig.targetLeftPos.set(-0.24, -0.44, -0.68);
  } else {
    rig.targetRightRot.set(THREE.MathUtils.degToRad(2), THREE.MathUtils.degToRad(6), 0);
    rig.targetLeftRot.set(THREE.MathUtils.degToRad(-35), THREE.MathUtils.degToRad(-10), 0);
    rig.targetLeftPos.set(-0.92, -1.15, -0.62);
  }
}

export function stepFirstPersonRigAnimation(
  rig: FirstPersonRig,
  dt: number,
  snap = false,
): void {
  const t = snap ? 1 : Math.min(1, dt * 10);
  rig.leftArmPivot.visible = rig.targetLeftPos.y > -1.0 || rig.leftArmPivot.position.y > -0.98;
  rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
    rig.rightArmPivot.rotation.x,
    rig.targetRightRot.x,
    t,
  );
  rig.rightArmPivot.rotation.y = THREE.MathUtils.lerp(
    rig.rightArmPivot.rotation.y,
    rig.targetRightRot.y,
    t,
  );
  rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.x,
    rig.targetLeftRot.x,
    t,
  );
  rig.leftArmPivot.rotation.y = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.y,
    rig.targetLeftRot.y,
    t,
  );
  rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
    rig.leftArmPivot.rotation.z,
    rig.targetLeftRot.z,
    t,
  );
  rig.leftArmPivot.position.lerp(rig.targetLeftPos, t);
}
