import * as THREE from 'three';
import {
  CARAMELO_RETARGET_CLIPS,
  CARAMELO_RETARGET_JOINT_COUNT,
  type CarameloRetargetClip,
} from './carameloRetargetClips';

export interface RetargetRigBone {
  bone: THREE.Object3D;
  bindLocalQuat: THREE.Quaternion;
  restWorldQuat: THREE.Quaternion;
  invRestWorldQuat: THREE.Quaternion;
  sagittalAxis: THREE.Vector3; // World +X in bone local space
  verticalAxis: THREE.Vector3; // World +Y in bone local space
  rollAxis: THREE.Vector3; // World +Z in bone local space
  restWorldPos: THREE.Vector3;
}

export type CarameloSkeletonFamily = 'std_glb' | 'super_mixamo' | 'tripo_novo1' | 'tripo_novo2' | 'unknown';

export interface CarameloRigMap {
  family: CarameloSkeletonFamily;
  hips: RetargetRigBone | null;
  spine: RetargetRigBone | null;
  spineMid: RetargetRigBone | null;
  chest: RetargetRigBone | null;
  neck: RetargetRigBone | null;
  head: RetargetRigBone | null;
  tail0: RetargetRigBone | null;
  tail1: RetargetRigBone | null;
  flShoulder: RetargetRigBone | null;
  flArm: RetargetRigBone | null;
  flForeArm: RetargetRigBone | null;
  flHand: RetargetRigBone | null;
  frShoulder: RetargetRigBone | null;
  frArm: RetargetRigBone | null;
  frForeArm: RetargetRigBone | null;
  frHand: RetargetRigBone | null;
  hlUpLeg: RetargetRigBone | null;
  hlLeg: RetargetRigBone | null;
  hlFoot: RetargetRigBone | null;
  hrUpLeg: RetargetRigBone | null;
  hrLeg: RetargetRigBone | null;
  hrFoot: RetargetRigBone | null;
  /** True when hips is absent or rooted at floor level (e.g. tripoRoot in novo1) so hips delta folds into spine + hindlegs. */
  hipsAtFloor: boolean;
  /** Joint gain multipliers tuned per skeleton family to prevent mesh pinching / texture stretching. */
  limbGain: number;
  distalPawGain: number;
  spineGain: number;
  rootYScale: number;
}

export interface CarameloRetargetScratch {
  /** Sampled world-delta quaternions for all 22 canonical joints. */
  quats: THREE.Quaternion[];
  /** Secondary scratch buffer for crossfade / lean blending. */
  blendQuats: THREE.Quaternion[];
  /** Third scratch buffer for run-lean directional blending. */
  leanQuats: THREE.Quaternion[];
  rootX: number;
  rootY: number;
  rootZ: number;
}

// Joint indices matching CARAMELO_RETARGET_JOINTS order
export const JOINT_HIPS = 0;
export const JOINT_SPINE_LOWER = 1;
export const JOINT_SPINE_MID = 2;
export const JOINT_CHEST = 3;
export const JOINT_NECK = 4;
export const JOINT_HEAD = 5;
export const JOINT_TAIL0 = 6;
export const JOINT_TAIL1 = 7;
export const JOINT_FL_SHOULDER = 8;
export const JOINT_FL_ARM = 9;
export const JOINT_FL_FOREARM = 10;
export const JOINT_FL_HAND = 11;
export const JOINT_FR_SHOULDER = 12;
export const JOINT_FR_ARM = 13;
export const JOINT_FR_FOREARM = 14;
export const JOINT_FR_HAND = 15;
export const JOINT_HL_UPLEG = 16;
export const JOINT_HL_LEG = 17;
export const JOINT_HL_FOOT = 18;
export const JOINT_HR_UPLEG = 19;
export const JOINT_HR_LEG = 20;
export const JOINT_HR_FOOT = 21;

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);
const IDENTITY_QUAT = new THREE.Quaternion();

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qScaled = new THREE.Quaternion();
const _qExtraPitch = new THREE.Quaternion();
const _qExtraYaw = new THREE.Quaternion();
const _qExtraRoll = new THREE.Quaternion();
const _qFinalWorld = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();

export function createCarameloRetargetScratch(): CarameloRetargetScratch {
  const makePool = () =>
    Array.from({ length: CARAMELO_RETARGET_JOINT_COUNT }, () => new THREE.Quaternion());
  return {
    quats: makePool(),
    blendQuats: makePool(),
    leanQuats: makePool(),
    rootX: 0,
    rootY: 0,
    rootZ: 0,
  };
}

/**
 * Captures a bone's bind pose in standardized dog space (visualHolder local space:
 * Forward = -Z, Up = +Y, Anatomical Right = +X, Anatomical Left = -X).
 */
export function captureRetargetBone(
  root: THREE.Object3D,
  visualHolder: THREE.Object3D,
  ...names: string[]
): RetargetRigBone | null {
  let bone: THREE.Object3D | undefined;
  for (const name of names) {
    bone = root.getObjectByName(name);
    if (bone) break;
  }
  if (!bone) return null;

  const holderWorldQuat = new THREE.Quaternion();
  visualHolder.getWorldQuaternion(holderWorldQuat);
  const invHolderQuat = holderWorldQuat.clone().invert();

  const boneWorldQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(boneWorldQuat);
  // Bone orientation relative to visualHolder (standardized dog space)
  const restWorldQuat = invHolderQuat.clone().multiply(boneWorldQuat).normalize();
  const invRestWorldQuat = restWorldQuat.clone().invert();

  const worldPos = new THREE.Vector3();
  bone.getWorldPosition(worldPos);
  visualHolder.worldToLocal(worldPos);

  return {
    bone,
    bindLocalQuat: bone.quaternion.clone(),
    restWorldQuat,
    invRestWorldQuat,
    sagittalAxis: WORLD_X.clone().applyQuaternion(invRestWorldQuat).normalize(),
    verticalAxis: WORLD_Y.clone().applyQuaternion(invRestWorldQuat).normalize(),
    rollAxis: WORLD_Z.clone().applyQuaternion(invRestWorldQuat).normalize(),
    restWorldPos: worldPos,
  };
}

function assignSidesByWorldX<T extends RetargetRigBone | null>(
  a: T,
  b: T
): { left: T; right: T } {
  if (a && b) {
    // In standardized dog space (facing -Z, up +Y), anatomical Left is -X and Right is +X
    return a.restWorldPos.x <= b.restWorldPos.x ? { left: a, right: b } : { left: b, right: a };
  }
  return { left: a, right: b };
}

/**
 * Resolves the exact verified bone mapping for all 4 Caramelo skeleton families,
 * automatically enforcing anatomical Left (-X) and Right (+X) alignment so limbs
 * never mirror or cross regardless of exporter conventions.
 */
export function resolveCarameloRigMap(
  clonedModel: THREE.Object3D,
  visualHolder: THREE.Object3D,
  specId: string
): CarameloRigMap {
  visualHolder.updateMatrixWorld(true);
  const cap = (...names: string[]) => captureRetargetBone(clonedModel, visualHolder, ...names);

  const hasMixamo = Boolean(
    clonedModel.getObjectByName('mixamorigHips') || clonedModel.getObjectByName('mixamorig:Hips')
  );
  const hasTripoRoot = Boolean(clonedModel.getObjectByName('tripoRoot'));
  const hasStdHips = Boolean(clonedModel.getObjectByName('Hips'));

  if (hasMixamo) {
    const sh = assignSidesByWorldX(
      cap('mixamorigLeftShoulder', 'mixamorig:LeftShoulder'),
      cap('mixamorigRightShoulder', 'mixamorig:RightShoulder')
    );
    const arm = assignSidesByWorldX(
      cap('mixamorigLeftArm', 'mixamorig:LeftArm'),
      cap('mixamorigRightArm', 'mixamorig:RightArm')
    );
    const fa = assignSidesByWorldX(
      cap('mixamorigLeftForeArm', 'mixamorig:LeftForeArm'),
      cap('mixamorigRightForeArm', 'mixamorig:RightForeArm')
    );
    const hand = assignSidesByWorldX(
      cap('mixamorigLeftHand', 'mixamorig:LeftHand'),
      cap('mixamorigRightHand', 'mixamorig:RightHand')
    );
    const up = assignSidesByWorldX(
      cap('mixamorigLeftUpLeg', 'mixamorig:LeftUpLeg'),
      cap('mixamorigRightUpLeg', 'mixamorig:RightUpLeg')
    );
    const leg = assignSidesByWorldX(
      cap('mixamorigLeftLeg', 'mixamorig:LeftLeg'),
      cap('mixamorigRightLeg', 'mixamorig:RightLeg')
    );
    const foot = assignSidesByWorldX(
      cap('mixamorigLeftFoot', 'mixamorig:LeftFoot'),
      cap('mixamorigRightFoot', 'mixamorig:RightFoot')
    );

    return {
      family: 'super_mixamo',
      hips: cap('mixamorigHips', 'mixamorig:Hips'),
      spine: cap('mixamorigSpine', 'mixamorig:Spine'),
      spineMid: cap('mixamorigSpine1', 'mixamorig:Spine1'),
      chest: cap('mixamorigSpine2', 'mixamorig:Spine2'),
      neck: cap('mixamorigNeck', 'mixamorig:Neck'),
      head: cap('mixamorigHead', 'mixamorig:Head'),
      tail0: cap('mixamorigTail', 'mixamorig:Tail'),
      tail1: cap('mixamorigTail1', 'mixamorig:Tail1'),
      flShoulder: sh.left,
      flArm: arm.left,
      flForeArm: fa.left,
      flHand: hand.left,
      frShoulder: sh.right,
      frArm: arm.right,
      frForeArm: fa.right,
      frHand: hand.right,
      hlUpLeg: up.left,
      hlLeg: leg.left,
      hlFoot: foot.left,
      hrUpLeg: up.right,
      hrLeg: leg.right,
      hrFoot: foot.right,
      hipsAtFloor: false,
      limbGain: 0.86,
      distalPawGain: 0.42,
      spineGain: 0.84,
      rootYScale: 0.48,
    };
  }

  if (hasTripoRoot) {
    // Distinguish caramelo_novo1 (31 bones, bone_3=head, bone_4=L shoulder) vs caramelo_novo2 (34 bones, tripoHead_2=head, bone_25=L thigh)
    const isNovo2 = Boolean(
      specId === 'caramelo_novo2' || clonedModel.getObjectByName('tripoHead_2')
    );

    if (isNovo2) {
      const sh = assignSidesByWorldX(cap('bone_11'), cap('bone_16'));
      const arm = assignSidesByWorldX(cap('tripo0_Left_Limb_0'), cap('tripo0_Right_Limb_0'));
      const fa = assignSidesByWorldX(cap('tripo0_Left_Limb_1'), cap('tripo0_Right_Limb_1'));
      const hand = assignSidesByWorldX(cap('tripo0_Left_Limb_2'), cap('tripo0_Right_Limb_2'));
      const up = assignSidesByWorldX(cap('bone_25'), cap('tripo1_Right_Limb_0'));
      const leg = assignSidesByWorldX(cap('bone_26'), cap('tripo1_Right_Limb_1'));
      const foot = assignSidesByWorldX(cap('bone_27'), cap('tripo1_Right_Limb_2'));

      return {
        family: 'tripo_novo2',
        hips: cap('tripoSpine_0'),
        spine: cap('tripoSpine_1'),
        spineMid: null,
        chest: cap('tripoHead_0'),
        neck: cap('tripoHead_1'),
        head: cap('tripoHead_2'),
        tail0: cap('bone_1'),
        tail1: cap('tripoTail_0'),
        flShoulder: sh.left,
        flArm: arm.left,
        flForeArm: fa.left,
        flHand: hand.left,
        frShoulder: sh.right,
        frArm: arm.right,
        frForeArm: fa.right,
        frHand: hand.right,
        hlUpLeg: up.left,
        hlLeg: leg.left,
        hlFoot: foot.left,
        hrUpLeg: up.right,
        hrLeg: leg.right,
        hrFoot: foot.right,
        hipsAtFloor: false,
        limbGain: 0.88,
        distalPawGain: 0.62,
        spineGain: 0.82,
        rootYScale: 0.50,
      };
    }

    // caramelo_novo1.fbx: tripoRoot is at floor level (y=0.03), parent of hindlegs & tripoSpine_0; bone_3 is head (17k verts)
    const sh = assignSidesByWorldX(cap('bone_4'), cap('tripo0_Right_Limb_0'));
    const arm = assignSidesByWorldX(cap('tripo0_Left_Limb_0'), cap('tripo0_Right_Limb_1'));
    const fa = assignSidesByWorldX(cap('tripo0_Left_Limb_1'), cap('tripo0_Right_Limb_2'));
    const hand = assignSidesByWorldX(cap('tripo0_Left_Limb_2'), cap('tripo0_Right_Limb_3'));
    const up = assignSidesByWorldX(cap('tripo1_Left_Limb_0'), cap('tripo1_Right_Limb_0'));
    const leg = assignSidesByWorldX(cap('tripo1_Left_Limb_1'), cap('tripo1_Right_Limb_1'));
    const foot = assignSidesByWorldX(cap('tripo1_Left_Limb_2'), cap('tripo1_Right_Limb_2'));

    return {
      family: 'tripo_novo1',
      hips: null,
      spine: cap('tripoSpine_0'),
      spineMid: null,
      chest: cap('tripoHead_0'),
      neck: null,
      head: cap('bone_3', 'tripoHead_1'),
      tail0: cap('bone_29'),
      tail1: cap('bone_30'),
      flShoulder: sh.left,
      flArm: arm.left,
      flForeArm: fa.left,
      flHand: hand.left,
      frShoulder: sh.right,
      frArm: arm.right,
      frForeArm: fa.right,
      frHand: hand.right,
      hlUpLeg: up.left,
      hlLeg: leg.left,
      hlFoot: foot.left,
      hrUpLeg: up.right,
      hrLeg: leg.right,
      hrFoot: foot.right,
      hipsAtFloor: true,
      limbGain: 0.86,
      distalPawGain: 0.58,
      spineGain: 0.78,
      rootYScale: 0.50,
    };
  }

  // Standard 26-bone GLBs (caramelo_default, style, praia, skin1, samurai, cyber, skin2, diabo, diabo_abissal)
  // Auto-resolve Left (-X) vs Right (+X) because exporter swaps Left*/Right* bone labels after PI Y-rotation.
  const sh = assignSidesByWorldX(cap('LeftShoulder'), cap('RightShoulder'));
  const arm = assignSidesByWorldX(cap('LeftArm'), cap('RightArm'));
  const fa = assignSidesByWorldX(cap('LeftForeArm'), cap('RightForeArm'));
  const hand = assignSidesByWorldX(cap('LeftHand'), cap('RightHand'));
  const up = assignSidesByWorldX(cap('LeftUpLeg'), cap('RightUpLeg'));
  const leg = assignSidesByWorldX(cap('LeftLeg'), cap('RightLeg'));
  const foot = assignSidesByWorldX(cap('LeftFoot'), cap('RightFoot'));

  return {
    family: hasStdHips ? 'std_glb' : 'unknown',
    hips: cap('Hips'),
    spine: cap('Spine'),
    spineMid: null,
    chest: cap('Spine1'),
    neck: cap('Neck'),
    head: cap('Head'),
    tail0: cap('Tail'),
    tail1: cap('Tail1'),
    flShoulder: sh.left,
    flArm: arm.left,
    flForeArm: fa.left,
    flHand: hand.left,
    frShoulder: sh.right,
    frArm: arm.right,
    frForeArm: fa.right,
    frHand: hand.right,
    hlUpLeg: up.left,
    hlLeg: leg.left,
    hlFoot: foot.left,
    hrUpLeg: up.right,
    hrLeg: leg.right,
    hrFoot: foot.right,
    hipsAtFloor: false,
    limbGain: 0.92,
    distalPawGain: 0.68,
    spineGain: 0.90,
    rootYScale: 0.54,
  };
}

/**
 * Samples a baked cyclic retarget clip at normalized phase u ∈ [0, 1) using Zero-GC SLERP.
 */
export function sampleRetargetClip(
  clip: CarameloRetargetClip,
  phase01: number,
  outQuats: THREE.Quaternion[]
): { rootX: number; rootY: number; rootZ: number } {
  const n = clip.frameCount;
  const wrapped = ((phase01 % 1) + 1) % 1;
  const scaled = wrapped * n;
  const f0 = Math.floor(scaled) % n;
  const f1 = (f0 + 1) % n;
  const frac = scaled - Math.floor(scaled);

  const qArr = clip.quats;
  const stride = CARAMELO_RETARGET_JOINT_COUNT * 4;
  const base0 = f0 * stride;
  const base1 = f1 * stride;

  for (let j = 0; j < CARAMELO_RETARGET_JOINT_COUNT; j++) {
    const o0 = base0 + j * 4;
    const o1 = base1 + j * 4;
    _qA.set(qArr[o0], qArr[o0 + 1], qArr[o0 + 2], qArr[o0 + 3]);
    _qB.set(qArr[o1], qArr[o1 + 1], qArr[o1 + 2], qArr[o1 + 3]);
    if (_qA.dot(_qB) < 0) {
      _qB.set(-_qB.x, -_qB.y, -_qB.z, -_qB.w);
    }
    outQuats[j].copy(_qA).slerp(_qB, frac).normalize();
  }

  return {
    rootX: clip.rootXOffsetNorm[f0] + (clip.rootXOffsetNorm[f1] - clip.rootXOffsetNorm[f0]) * frac,
    rootY: clip.rootYOffsetNorm[f0] + (clip.rootYOffsetNorm[f1] - clip.rootYOffsetNorm[f0]) * frac,
    rootZ: clip.rootZOffsetNorm[f0] + (clip.rootZOffsetNorm[f1] - clip.rootZOffsetNorm[f0]) * frac,
  };
}

/**
 * Evaluates the blended locomotion pose from the new FBX animations:
 * - Idle Breathing (standing / garage)
 * - Walk Loop (slow speed)
 * - Run Loop + Run Lean Left / Run Lean Right (gallop with lane-change banking)
 * Zero heap allocations per frame.
 */
export function evaluateBlendedLocomotionPose(
  scratch: CarameloRetargetScratch,
  idlePhase01: number,
  walkPhase01: number,
  runPhase01: number,
  walkWeight: number,
  runWeight: number,
  steerLean: number
): void {
  // 1. Base idle breathing pose
  const idleRoot = sampleRetargetClip(
    CARAMELO_RETARGET_CLIPS.idleBreathing,
    idlePhase01,
    scratch.quats
  );
  let rx = idleRoot.rootX;
  let ry = idleRoot.rootY;
  let rz = idleRoot.rootZ;

  // 2. Blend Walk Loop if active
  if (walkWeight > 0.001) {
    const walkRoot = sampleRetargetClip(
      CARAMELO_RETARGET_CLIPS.walkLoop,
      walkPhase01,
      scratch.blendQuats
    );
    const w = THREE.MathUtils.clamp(walkWeight, 0, 1);
    for (let j = 0; j < CARAMELO_RETARGET_JOINT_COUNT; j++) {
      scratch.quats[j].slerp(scratch.blendQuats[j], w).normalize();
    }
    rx = THREE.MathUtils.lerp(rx, walkRoot.rootX, w);
    ry = THREE.MathUtils.lerp(ry, walkRoot.rootY, w);
    rz = THREE.MathUtils.lerp(rz, walkRoot.rootZ, w);
  }

  // 3. Blend Run Loop + phase-locked Run Lean Left / Right if active
  if (runWeight > 0.001) {
    const runRoot = sampleRetargetClip(
      CARAMELO_RETARGET_CLIPS.runLoop,
      runPhase01,
      scratch.blendQuats
    );
    let rrx = runRoot.rootX;
    let rry = runRoot.rootY;
    let rrz = runRoot.rootZ;

    const absSteer = Math.min(1, Math.abs(steerLean) * 1.15);
    if (absSteer > 0.02) {
      const leanClip =
        steerLean < 0
          ? CARAMELO_RETARGET_CLIPS.runLeanLeft
          : CARAMELO_RETARGET_CLIPS.runLeanRight;
      const leanRoot = sampleRetargetClip(leanClip, runPhase01, scratch.leanQuats);
      for (let j = 0; j < CARAMELO_RETARGET_JOINT_COUNT; j++) {
        scratch.blendQuats[j].slerp(scratch.leanQuats[j], absSteer).normalize();
      }
      rrx = THREE.MathUtils.lerp(rrx, leanRoot.rootX, absSteer);
      rry = THREE.MathUtils.lerp(rry, leanRoot.rootY, absSteer);
      rrz = THREE.MathUtils.lerp(rrz, leanRoot.rootZ, absSteer);
    }

    const w = THREE.MathUtils.clamp(runWeight, 0, 1);
    for (let j = 0; j < CARAMELO_RETARGET_JOINT_COUNT; j++) {
      scratch.quats[j].slerp(scratch.blendQuats[j], w).normalize();
    }
    rx = THREE.MathUtils.lerp(rx, rrx, w);
    ry = THREE.MathUtils.lerp(ry, rry, w);
    rz = THREE.MathUtils.lerp(rz, rrz, w);
  }

  scratch.rootX = rx;
  scratch.rootY = ry;
  scratch.rootZ = rz;
}

/**
 * Applies a standardized dog-space world-delta quaternion (scaled by gain) plus optional
 * world-space pitch/yaw/roll additives directly onto a target bone with exact basis conjugation.
 * Zero allocations.
 */
export function applyWorldDeltaToRetargetBone(
  rb: RetargetRigBone | null,
  worldDelta: THREE.Quaternion | null,
  gain = 1.0,
  extraPitchRad = 0,
  extraYawRad = 0,
  extraRollRad = 0
): void {
  if (!rb) return;

  if (worldDelta && gain > 0.0001) {
    if (gain >= 0.999) {
      _qScaled.copy(worldDelta);
    } else {
      _qScaled.copy(IDENTITY_QUAT).slerp(worldDelta, gain).normalize();
    }
  } else {
    _qScaled.identity();
  }

  _qFinalWorld.copy(_qScaled);

  if (Math.abs(extraPitchRad) > 1e-5) {
    _qExtraPitch.setFromAxisAngle(WORLD_X, extraPitchRad);
    _qFinalWorld.premultiply(_qExtraPitch);
  }
  if (Math.abs(extraYawRad) > 1e-5) {
    _qExtraYaw.setFromAxisAngle(WORLD_Y, extraYawRad);
    _qFinalWorld.premultiply(_qExtraYaw);
  }
  if (Math.abs(extraRollRad) > 1e-5) {
    _qExtraRoll.setFromAxisAngle(WORLD_Z, extraRollRad);
    _qFinalWorld.premultiply(_qExtraRoll);
  }

  // Exact basis conjugation from standardized dog space to target bone local space:
  // q_local = q_bindLocal * (Q_restWorld^-1 * dQ_world * Q_restWorld)
  _qLocalDelta
    .copy(rb.invRestWorldQuat)
    .multiply(_qFinalWorld)
    .multiply(rb.restWorldQuat);
  rb.bone.quaternion.copy(rb.bindLocalQuat).multiply(_qLocalDelta).normalize();
}

/**
 * Applies a pure world-space Euler pose (pitch around +X, yaw around +Y, roll around +Z)
 * blended smoothly from the current bone quaternion by `blend01` (used for the Sad Sitting pose).
 */
export function blendBoneToWorldEulerPose(
  rb: RetargetRigBone | null,
  blend01: number,
  pitchRad: number,
  yawRad = 0,
  rollRad = 0
): void {
  if (!rb || blend01 <= 0.0001) return;

  _qFinalWorld.identity();
  if (Math.abs(pitchRad) > 1e-5) {
    _qExtraPitch.setFromAxisAngle(WORLD_X, pitchRad);
    _qFinalWorld.multiply(_qExtraPitch);
  }
  if (Math.abs(yawRad) > 1e-5) {
    _qExtraYaw.setFromAxisAngle(WORLD_Y, yawRad);
    _qFinalWorld.multiply(_qExtraYaw);
  }
  if (Math.abs(rollRad) > 1e-5) {
    _qExtraRoll.setFromAxisAngle(WORLD_Z, rollRad);
    _qFinalWorld.multiply(_qExtraRoll);
  }

  _qLocalDelta
    .copy(rb.invRestWorldQuat)
    .multiply(_qFinalWorld)
    .multiply(rb.restWorldQuat);
  _qA.copy(rb.bindLocalQuat).multiply(_qLocalDelta).normalize();

  if (blend01 >= 0.999) {
    rb.bone.quaternion.copy(_qA);
  } else {
    rb.bone.quaternion.slerp(_qA, blend01).normalize();
  }
}

/**
 * Applies the expressive "sitting on the ground looking sad" pose when the Motoboy escapes.
 * Works consistently across all 4 Caramelo skeleton families (GLB, Mixamo & Tripo FBX).
 */
export function applySadSittingPose(
  rig: CarameloRigMap,
  sadFactor01: number,
  idleClock: number
): { rootYDropNorm: number; torsoRollRad: number } {
  const s = THREE.MathUtils.clamp(sadFactor01, 0, 1);
  // Smooth ease-in-out for natural sitting-down motion
  const ease = s * s * (3 - 2 * s);
  const sighBreath = Math.sin(idleClock * 1.95) * 0.032 * ease;
  const headSwayYaw = Math.sin(idleClock * 0.92) * 0.11 * ease;
  const headSadTiltRoll = (0.09 + Math.sin(idleClock * 0.72 + 0.6) * 0.05) * ease;
  const defeatedTailTwitch = Math.sin(idleClock * 1.65) * 0.045 * ease;

  const isSuper = rig.family === 'super_mixamo';

  // 1. Pelvis & Spine: sit back firmly onto haunches (positive +X tilts front up and rear down)
  if (rig.hipsAtFloor) {
    // novo1: tripoRoot is at floor, so pitch tripoSpine_0 upright and curve chest forward
    blendBoneToWorldEulerPose(rig.spine, ease, 0.46, 0, 0);
    blendBoneToWorldEulerPose(rig.chest, ease, -0.22 + sighBreath, 0, 0);
  } else {
    blendBoneToWorldEulerPose(rig.hips, ease, isSuper ? 0.62 : 0.74, 0, 0);
    blendBoneToWorldEulerPose(rig.spine, ease, -0.15 + sighBreath * 0.6, 0, 0);
    blendBoneToWorldEulerPose(rig.spineMid, ease, -0.10 + sighBreath * 0.5, 0, 0);
    blendBoneToWorldEulerPose(rig.chest, ease, -0.12 + sighBreath, 0, 0);
  }

  // 2. Neck & Head: head drops low and slightly tilted with a gentle sad sigh
  if (rig.neck && rig.head) {
    blendBoneToWorldEulerPose(rig.neck, ease, -0.44 - sighBreath * 0.7, headSwayYaw * 0.45, headSadTiltRoll * 0.45);
    blendBoneToWorldEulerPose(rig.head, ease, -0.38 - sighBreath * 0.5, headSwayYaw * 0.65, headSadTiltRoll * 0.75);
  } else if (rig.head) {
    // Merged neck+head bone (novo1 bone_3)
    blendBoneToWorldEulerPose(rig.head, ease, -0.66 - sighBreath, headSwayYaw, headSadTiltRoll);
  }

  // 3. Hind Legs: folded forward cleanly on the asphalt under the seated haunches
  const thighSitPitch = rig.hipsAtFloor ? 1.12 : isSuper ? 0.92 : 0.58;
  const shinSitPitch = isSuper ? -1.48 : -1.54;
  const footSitPitch = isSuper ? 0.52 : 0.80;
  blendBoneToWorldEulerPose(rig.hlUpLeg, ease, thighSitPitch, 0.16, 0.10);
  blendBoneToWorldEulerPose(rig.hlLeg, ease, shinSitPitch, 0, 0);
  blendBoneToWorldEulerPose(rig.hlFoot, ease, footSitPitch, 0, 0);
  blendBoneToWorldEulerPose(rig.hrUpLeg, ease, thighSitPitch, -0.16, -0.10);
  blendBoneToWorldEulerPose(rig.hrLeg, ease, shinSitPitch, 0, 0);
  blendBoneToWorldEulerPose(rig.hrFoot, ease, footSitPitch, 0, 0);

  // 4. Front Legs: straight & braced down onto the asphalt supporting the upright chest
  blendBoneToWorldEulerPose(rig.flShoulder, ease, -0.18, 0, 0.03);
  blendBoneToWorldEulerPose(rig.flArm, ease, isSuper ? -0.26 : -0.32, 0, 0.04);
  blendBoneToWorldEulerPose(rig.flForeArm, ease, 0.08, 0, 0);
  blendBoneToWorldEulerPose(rig.flHand, ease, isSuper ? 0.12 : 0.22, 0, 0);

  blendBoneToWorldEulerPose(rig.frShoulder, ease, -0.18, 0, -0.03);
  blendBoneToWorldEulerPose(rig.frArm, ease, isSuper ? -0.26 : -0.32, 0, -0.04);
  blendBoneToWorldEulerPose(rig.frForeArm, ease, 0.08, 0, 0);
  blendBoneToWorldEulerPose(rig.frHand, ease, isSuper ? 0.12 : 0.22, 0, 0);

  // 5. Tail: drooped low behind on the ground with a tiny slow defeated twitch
  blendBoneToWorldEulerPose(rig.tail0, ease, -0.34, defeatedTailTwitch, 0);
  blendBoneToWorldEulerPose(rig.tail1, ease, -0.20, defeatedTailTwitch * 1.15, 0);

  return {
    rootYDropNorm: (isSuper ? -0.18 : rig.hipsAtFloor ? -0.18 : -0.24) * ease,
    torsoRollRad: 0,
  };
}
