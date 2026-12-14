import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CARAMELO_RETARGET_CLIPS,
  CARAMELO_RETARGET_JOINT_COUNT,
} from './carameloRetargetClips';
import {
  JOINT_CHEST,
  JOINT_FL_FOREARM,
  JOINT_HEAD,
  JOINT_HIPS,
  JOINT_HL_LEG,
  JOINT_NECK,
  applySadSittingPose,
  applyWorldDeltaToRetargetBone,
  captureRetargetBone,
  createCarameloRetargetScratch,
  evaluateBlendedLocomotionPose,
  resolveCarameloRigMap,
  sampleRetargetClip,
} from './carameloRigRetargeter';

test('baked FBX retarget clips are valid normalized cyclic unit quaternions', () => {
  const clipKeys = Object.keys(CARAMELO_RETARGET_CLIPS) as Array<keyof typeof CARAMELO_RETARGET_CLIPS>;
  assert.deepEqual(clipKeys.sort(), [
    'idleBreathing',
    'runLeanLeft',
    'runLeanRight',
    'runLoop',
    'walkLoop',
  ]);

  for (const key of clipKeys) {
    const clip = CARAMELO_RETARGET_CLIPS[key];
    assert.ok(clip.duration > 0, `${key} duration > 0`);
    assert.ok(clip.frameCount >= 12, `${key} frameCount >= 12`);
    assert.equal(clip.quats.length, clip.frameCount * CARAMELO_RETARGET_JOINT_COUNT * 4);
    assert.equal(clip.rootYOffsetNorm.length, clip.frameCount);

    for (let i = 0; i < clip.quats.length; i += 4) {
      const len = Math.hypot(
        clip.quats[i],
        clip.quats[i + 1],
        clip.quats[i + 2],
        clip.quats[i + 3]
      );
      assert.ok(Math.abs(len - 1) < 1e-3, `${key} quaternion at ${i} is unit length (got ${len})`);
    }
  }
});

test('sampleRetargetClip wraps cyclically and runLoop has real gallop flexion', () => {
  const scratch = createCarameloRetargetScratch();
  sampleRetargetClip(CARAMELO_RETARGET_CLIPS.runLoop, 0, scratch.quats);
  const startHips = scratch.quats[JOINT_HIPS].clone();

  sampleRetargetClip(CARAMELO_RETARGET_CLIPS.runLoop, 1.0, scratch.quats);
  assert.ok(Math.abs(startHips.dot(scratch.quats[JOINT_HIPS])) > 0.999);

  // Mid-cycle should exhibit significant gallop flexion in hips, foreleg and hindleg
  sampleRetargetClip(CARAMELO_RETARGET_CLIPS.runLoop, 0.5, scratch.quats);
  const foreArmAngle = 2 * Math.acos(Math.min(1, Math.abs(scratch.quats[JOINT_FL_FOREARM].w)));
  const hindLegAngle = 2 * Math.acos(Math.min(1, Math.abs(scratch.quats[JOINT_HL_LEG].w)));
  assert.ok(foreArmAngle > 0.6, `expected strong foreleg gallop bend, got ${foreArmAngle}`);
  assert.ok(hindLegAngle > 0.6, `expected strong hindleg gallop bend, got ${hindLegAngle}`);
});

test('applyWorldDeltaToRetargetBone produces exact world rotation regardless of Z-up exporter axes', () => {
  const visualHolder = new THREE.Group();
  const orientationPivot = new THREE.Group();
  orientationPivot.rotation.order = 'YXZ';
  orientationPivot.rotation.x = -Math.PI / 2;
  orientationPivot.rotation.y = Math.PI;
  visualHolder.add(orientationPivot);

  const bone = new THREE.Bone();
  bone.name = 'Head';
  bone.quaternion.setFromEuler(new THREE.Euler(0.35, -0.7, 0.42));
  orientationPivot.add(bone);
  visualHolder.updateMatrixWorld(true);

  const rb = captureRetargetBone(orientationPivot, visualHolder, 'Head');
  assert.ok(rb);

  const restWorld = new THREE.Quaternion();
  bone.getWorldQuaternion(restWorld);

  // Rotate +40 degrees around standardized dog +X axis
  const targetWorldDelta = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(1, 0, 0),
    THREE.MathUtils.degToRad(40)
  );
  applyWorldDeltaToRetargetBone(rb, targetWorldDelta, 1.0);
  visualHolder.updateMatrixWorld(true);

  const actualWorld = new THREE.Quaternion();
  bone.getWorldQuaternion(actualWorld);
  const expectedWorld = targetWorldDelta.clone().multiply(restWorld).normalize();
  assert.ok(
    Math.abs(actualWorld.dot(expectedWorld)) > 0.9999,
    'retargeted bone world quaternion must match targetWorldDelta * restWorld'
  );
});

test('resolveCarameloRigMap auto-resolves swapped Left/Right std_glb bones by world X side', () => {
  const visualHolder = new THREE.Group();
  const orientationPivot = new THREE.Group();
  orientationPivot.rotation.order = 'YXZ';
  orientationPivot.rotation.x = -Math.PI / 2;
  orientationPivot.rotation.y = Math.PI;
  visualHolder.add(orientationPivot);

  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  const lSh = new THREE.Bone();
  lSh.name = 'LeftShoulder';
  lSh.position.set(-0.1, -0.2, 0.3); // After Y=PI -> world X = +0.1 (Anatomical RIGHT)
  const rSh = new THREE.Bone();
  rSh.name = 'RightShoulder';
  rSh.position.set(0.1, -0.2, 0.3); // After Y=PI -> world X = -0.1 (Anatomical LEFT)
  hips.add(lSh, rSh);
  root.add(hips);
  orientationPivot.add(root);

  const rig = resolveCarameloRigMap(root, visualHolder, 'caramelo_default');
  assert.equal(rig.family, 'std_glb');
  assert.equal(rig.flShoulder?.bone.name, 'RightShoulder');
  assert.equal(rig.frShoulder?.bone.name, 'LeftShoulder');
});

test('evaluateBlendedLocomotionPose blends steer lean cleanly and applySadSittingPose sits upright with drooped head', () => {
  const scratch = createCarameloRetargetScratch();
  evaluateBlendedLocomotionPose(scratch, 0.1, 0.2, 0.25, 0, 1, -0.8);
  const leftRoll = new THREE.Euler().setFromQuaternion(scratch.quats[JOINT_HIPS], 'XYZ').z;

  evaluateBlendedLocomotionPose(scratch, 0.1, 0.2, 0.25, 0, 1, 0.8);
  const rightRoll = new THREE.Euler().setFromQuaternion(scratch.quats[JOINT_HIPS], 'XYZ').z;
  assert.ok(leftRoll * rightRoll < 0, 'Run Lean Left and Run Lean Right must bank in opposite roll directions');

  // Verify sad sitting pose tilts hips back (+X) and drops neck/head (-X) while lowering rootY
  const holder = new THREE.Group();
  const model = new THREE.Group();
  const hips = new THREE.Bone(); hips.name = 'Hips';
  const spine = new THREE.Bone(); spine.name = 'Spine';
  const spine1 = new THREE.Bone(); spine1.name = 'Spine1';
  const neck = new THREE.Bone(); neck.name = 'Neck';
  const head = new THREE.Bone(); head.name = 'Head';
  hips.add(spine); spine.add(spine1); spine1.add(neck); neck.add(head);
  model.add(hips);
  holder.add(model);

  const rig = resolveCarameloRigMap(model, holder, 'caramelo_default');
  const sit = applySadSittingPose(rig, 1.0, 0.5);
  assert.ok(sit.rootYDropNorm < -0.1, 'sitting pose must drop pelvis onto the ground');

  const hipsEuler = new THREE.Euler().setFromQuaternion(hips.quaternion, 'XYZ');
  const headEuler = new THREE.Euler().setFromQuaternion(head.quaternion, 'XYZ');
  assert.ok(hipsEuler.x > 0.3, `hips should tilt upright for sitting, got ${hipsEuler.x}`);
  assert.ok(headEuler.x < -0.2, `head should droop down sadly, got ${headEuler.x}`);
  assert.ok(JOINT_CHEST > 0 && JOINT_NECK > 0 && JOINT_HEAD > 0);
});
