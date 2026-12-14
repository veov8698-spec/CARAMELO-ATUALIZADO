import * as THREE from 'three';

export interface IntroCullCheckInput {
  camForwardZ: number;
  camPosZ: number;
  objZ: number;
  objRadiusZ?: number;
}

export interface FrustumSlotCheckInput {
  frustum: THREE.Frustum;
  sphere: THREE.Sphere;
  worldX: number;
  worldY: number;
  worldZ: number;
  radius: number;
  camPosZ: number;
  behindMargin?: number;
  maxDistanceAhead?: number;
  camForwardZ?: number;
  isIntroCutscene?: boolean;
}

/**
 * Threshold above which camera world forward vector is considered pointing backward
 * toward Caramelo / Motoboy (+Z) rather than straight down the road (-Z).
 */
export const INTRO_FACING_BACKWARD_Z_THRESHOLD = 0.05;

export function isIntroCameraFacingBackward(camForwardZ: number): boolean {
  return camForwardZ > INTRO_FACING_BACKWARD_Z_THRESHOLD;
}

/**
 * During the intro cutscene, while the camera looks backward at Caramelo or Motoboy (+Z),
 * anything strictly down the forward road (-Z) is invisible behind the lens and should be skipped
 * until the camera turns straight ahead (-Z).
 */
export function shouldCullAheadDuringIntro({
  camForwardZ,
  camPosZ,
  objZ,
  objRadiusZ = 8.0,
}: IntroCullCheckInput): boolean {
  if (!isIntroCameraFacingBackward(camForwardZ)) {
    return false;
  }
  const cutoffZ = Math.min(-4.5, camPosZ - 1.5);
  return objZ + objRadiusZ < cutoffZ;
}

/**
 * Tests whether a pooled roadside slot or vehicle at (worldX, worldY, worldZ) with bounding radius
 * intersects the active camera frustum and passes intro-direction & distance bounds (Zero GC).
 */
export function isWorldSphereVisibleInCamera({
  frustum,
  sphere,
  worldX,
  worldY,
  worldZ,
  radius,
  camPosZ,
  behindMargin = 10.0,
  maxDistanceAhead = 165.0,
  camForwardZ = -1,
  isIntroCutscene = false,
}: FrustumSlotCheckInput): boolean {
  if (
    isIntroCutscene &&
    shouldCullAheadDuringIntro({
      camForwardZ,
      camPosZ,
      objZ: worldZ,
      objRadiusZ: radius,
    })
  ) {
    return false;
  }

  // Strictly behind camera when camera looks forward (-Z)
  if (camForwardZ <= 0.05) {
    if (worldZ - radius > camPosZ + behindMargin) {
      return false;
    }
    const distAhead = Math.max(0, camPosZ - worldZ);
    if (distAhead - radius > maxDistanceAhead) {
      return false;
    }
  } else {
    // Camera looks backward (+Z) during intro: cull objects beyond max visible rear span
    const distRear = Math.max(0, worldZ - camPosZ);
    if (distRear - radius > 92.0) {
      return false;
    }
  }

  sphere.center.set(worldX, worldY, worldZ);
  sphere.radius = radius;
  return frustum.intersectsSphere(sphere);
}

export const HOLD_WHEELIE_MIN_SECONDS = 0.09;

export interface HoldWheelieEvalResult {
  nextHoldElapsed: number;
  isWheelieActive: boolean;
  justActivated: boolean;
}

/**
 * Evaluates hold-to-wheelie ("segurar para dar grau") input so accidental short taps
 * never trigger or latch a wheelie, while sustained holding engages immediately after
 * minHoldSec and stops the instant the input is released.
 */
export function evaluateHoldWheelieState(
  canHoldNow: boolean,
  prevHoldElapsed: number,
  dt: number,
  minHoldSec: number = HOLD_WHEELIE_MIN_SECONDS,
): HoldWheelieEvalResult {
  if (!canHoldNow) {
    return {
      nextHoldElapsed: 0,
      isWheelieActive: false,
      justActivated: false,
    };
  }
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  const wasActive = prevHoldElapsed >= minHoldSec;
  const nextHoldElapsed = prevHoldElapsed + safeDt;
  const isWheelieActive = nextHoldElapsed >= minHoldSec;
  return {
    nextHoldElapsed,
    isWheelieActive,
    justActivated: !wasActive && isWheelieActive,
  };
}

/**
 * Approximates whether an Object3D's cached world bounding sphere intersects the active frustum.
 * Cache is stored once per static object in userData to avoid per-frame Box3 allocations.
 */
export function computeStaticObjectWorldSphere(
  obj: THREE.Object3D,
  outBox: THREE.Box3,
  outSphere: THREE.Sphere,
): THREE.Sphere | null {
  const ud = obj.userData as {
    _cachedCullSphere?: { cx: number; cy: number; cz: number; r: number } | null;
  };
  if (!ud._cachedCullSphere) {
    obj.updateMatrixWorld(true);
    outBox.setFromObject(obj);
    if (outBox.isEmpty()) {
      ud._cachedCullSphere = null;
      return null;
    }
    outBox.getBoundingSphere(outSphere);
    ud._cachedCullSphere = {
      cx: outSphere.center.x,
      cy: outSphere.center.y,
      cz: outSphere.center.z,
      r: outSphere.radius,
    };
  }
  const c = ud._cachedCullSphere;
  if (!c) return null;
  outSphere.center.set(c.cx, c.cy, c.cz);
  outSphere.radius = c.r;
  return outSphere;
}
