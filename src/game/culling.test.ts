import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeStaticObjectWorldSphere,
  evaluateHoldWheelieState,
  HOLD_WHEELIE_MIN_SECONDS,
  isIntroCameraFacingBackward,
  isWorldSphereVisibleInCamera,
  shouldCullAheadDuringIntro,
} from './culling.ts';

function buildTestCameraFrustum(
  pos: [number, number, number],
  lookAt: [number, number, number],
  fov = 72,
): { frustum: THREE.Frustum; forwardZ: number; camPosZ: number } {
  const cam = new THREE.PerspectiveCamera(fov, 16 / 9, 0.25, 420);
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();

  const projScreen = new THREE.Matrix4().multiplyMatrices(
    cam.projectionMatrix,
    cam.matrixWorldInverse,
  );
  const frustum = new THREE.Frustum().setFromProjectionMatrix(projScreen);
  const fwd = new THREE.Vector3();
  cam.getWorldDirection(fwd);
  return { frustum, forwardZ: fwd.z, camPosZ: cam.position.z };
}

test('intro cutscene culls forward road (-Z) while camera points back at Caramelo/Motoboy and reveals once camera turns straight', () => {
  // Phase 1: front camera at z=-0.9 looking toward dog at z=+2.0 (+Z)
  assert.equal(isIntroCameraFacingBackward(0.95), true);
  assert.equal(
    shouldCullAheadDuringIntro({ camForwardZ: 0.95, camPosZ: -0.9, objZ: -28.0, objRadiusZ: 7.5 }),
    true,
  );
  assert.equal(
    shouldCullAheadDuringIntro({ camForwardZ: 0.95, camPosZ: -0.9, objZ: 12.0, objRadiusZ: 7.5 }),
    false,
  );

  // Phase 3 pivot: camera now faces down the road (-Z)
  assert.equal(isIntroCameraFacingBackward(-0.85), false);
  assert.equal(
    shouldCullAheadDuringIntro({ camForwardZ: -0.85, camPosZ: 4.5, objZ: -28.0, objRadiusZ: 7.5 }),
    false,
  );
});

test('menu frustum visibility keeps on-screen objects visible and culls behind-camera & far-side objects across zooms', () => {
  const sphere = new THREE.Sphere();

  // Menu zoomed up toward Cristo Redentor from z=-22.5, y=9.4 looking up at (-14, 46, -182)
  const { frustum, forwardZ, camPosZ } = buildTestCameraFrustum(
    [-3.5, 9.4, -22.5],
    [-14.0, 46.5, -182.0],
    40,
  );

  // House behind zoomed menu camera at z = +4 must NOT render
  assert.equal(
    isWorldSphereVisibleInCamera({
      frustum,
      sphere,
      worldX: -10.5,
      worldY: 2.5,
      worldZ: 4.0,
      radius: 8.5,
      camPosZ,
      camForwardZ: forwardZ,
      behindMargin: 4.0,
    }),
    false,
  );

  // Low foreground street stud directly underneath high tilted camera at z = -26 must NOT render
  assert.equal(
    isWorldSphereVisibleInCamera({
      frustum,
      sphere,
      worldX: 0,
      worldY: 0,
      worldZ: -26.0,
      radius: 1.5,
      camPosZ,
      camForwardZ: forwardZ,
      behindMargin: 4.0,
    }),
    false,
  );

  // Cristo Redentor peak inside the camera target MUST stay visible
  assert.equal(
    isWorldSphereVisibleInCamera({
      frustum,
      sphere,
      worldX: -14.0,
      worldY: 46.5,
      worldZ: -182.0,
      radius: 36.0,
      camPosZ,
      camForwardZ: forwardZ,
      maxDistanceAhead: 260,
    }),
    true,
  );
});

test('computeStaticObjectWorldSphere caches world bounds accurately', () => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshBasicMaterial());
  mesh.position.set(10, 5, -30);
  const box = new THREE.Box3();
  const sphere = new THREE.Sphere();
  const s1 = computeStaticObjectWorldSphere(mesh, box, sphere);
  assert.ok(s1);
  assert.equal(Math.round(s1.center.x), 10);
  assert.equal(Math.round(s1.center.z), -30);
  assert.ok(s1.radius > 3.0);

  // Second call uses cache cleanly
  const s2 = computeStaticObjectWorldSphere(mesh, box, sphere);
  assert.ok(s2);
  assert.equal(s2.center.z, -30);
});

test('hold-to-wheelie rejects quick taps and activates only while continuously held', () => {
  // Quick 40ms tap does not trigger wheelie
  const tap1 = evaluateHoldWheelieState(true, 0, 0.04, HOLD_WHEELIE_MIN_SECONDS);
  assert.equal(tap1.isWheelieActive, false);
  assert.equal(tap1.justActivated, false);

  // Release after quick tap resets timer cleanly
  const releaseTap = evaluateHoldWheelieState(false, tap1.nextHoldElapsed, 0.016);
  assert.equal(releaseTap.nextHoldElapsed, 0);
  assert.equal(releaseTap.isWheelieActive, false);

  // Continuous hold crosses threshold and activates once
  let elapsed = 0;
  let activations = 0;
  for (let i = 0; i < 4; i++) {
    const step = evaluateHoldWheelieState(true, elapsed, 0.032, HOLD_WHEELIE_MIN_SECONDS);
    elapsed = step.nextHoldElapsed;
    if (step.justActivated) activations++;
  }
  const heldNow = evaluateHoldWheelieState(true, elapsed, 0.016, HOLD_WHEELIE_MIN_SECONDS);
  assert.equal(activations, 1);
  assert.equal(heldNow.isWheelieActive, true);
  assert.equal(heldNow.justActivated, false);

  // Releasing immediately cancels wheelie
  const released = evaluateHoldWheelieState(false, heldNow.nextHoldElapsed, 0.016);
  assert.equal(released.isWheelieActive, false);
  assert.equal(released.nextHoldElapsed, 0);
});
