import * as THREE from 'three';
import {
  type CashDenomination,
  getSharedBoneInstancingAssets,
  getSharedCoinInstancingAssets,
  getSharedStreetMotionInstancingAssets,
} from './builders';

export interface StreetMotionInstanceSlot {
  z: number;
  visible: boolean;
}

export interface WhiteBoneInstanceSlot {
  inUse: boolean;
  attracting: boolean;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  spinY: number;
  spinYOffset: number;
}

export interface CashStackInstanceSlot {
  denomination: CashDenomination;
  inUse: boolean;
  attracting: boolean;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  spinY: number;
  holderY: number;
}

const DENOMINATIONS: readonly CashDenomination[] = [10, 50, 100, 200];
const DENOM_CAPACITIES: Record<CashDenomination, number> = {
  10: 14,
  50: 14,
  100: 8,
  200: 6,
};
const COIN_200_OUTLINE_SCALE = 0.39 / 0.36;

function createDynamicInstancedMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  maxCount: number,
  name: string,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
  mesh.name = name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}

function flushInstancedMeshCount(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (count > 0) {
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface StreetMotionInstancer {
  sync(slots: readonly StreetMotionInstanceSlot[]): void;
  setShaderWarmup(active: boolean): void;
  dispose(): void;
}

export function createStreetMotionInstancer(
  scene: THREE.Scene,
  maxRows: number,
): StreetMotionInstancer {
  const assets = getSharedStreetMotionInstancingAssets();
  const baseMesh = createDynamicInstancedMesh(
    assets.baseGeo,
    assets.baseMat,
    maxRows,
    'InstancedStreetStudBase',
  );
  const glowMesh = createDynamicInstancedMesh(
    assets.glowGeo,
    assets.glowMat,
    maxRows,
    'InstancedStreetStudGlow',
  );
  scene.add(baseMesh, glowMesh);

  const dummy = new THREE.Object3D();
  const hideOffscreenMatrix = () => {
    dummy.position.set(0, -50, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.0001);
    dummy.updateMatrix();
  };

  return {
    sync(slots: readonly StreetMotionInstanceSlot[]): void {
      let count = 0;
      const limit = Math.min(slots.length, maxRows);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      for (let i = 0; i < limit; i++) {
        const slot = slots[i];
        if (!slot.visible) continue;
        dummy.position.set(0, 0, slot.z);
        dummy.updateMatrix();
        baseMesh.setMatrixAt(count, dummy.matrix);
        glowMesh.setMatrixAt(count, dummy.matrix);
        count++;
      }
      flushInstancedMeshCount(baseMesh, count);
      flushInstancedMeshCount(glowMesh, count);
    },
    setShaderWarmup(active: boolean): void {
      if (active) {
        hideOffscreenMatrix();
        baseMesh.setMatrixAt(0, dummy.matrix);
        glowMesh.setMatrixAt(0, dummy.matrix);
        flushInstancedMeshCount(baseMesh, 1);
        flushInstancedMeshCount(glowMesh, 1);
      } else {
        flushInstancedMeshCount(baseMesh, 0);
        flushInstancedMeshCount(glowMesh, 0);
      }
    },
    dispose(): void {
      scene.remove(baseMesh, glowMesh);
      baseMesh.dispose();
      glowMesh.dispose();
    },
  };
}

export interface WhiteBoneInstancer {
  sync(slots: readonly WhiteBoneInstanceSlot[]): void;
  setShaderWarmup(active: boolean): void;
  dispose(): void;
}

export function createWhiteBoneInstancer(
  scene: THREE.Scene,
  maxBones: number,
): WhiteBoneInstancer {
  const assets = getSharedBoneInstancingAssets();
  const whiteMesh = createDynamicInstancedMesh(
    assets.whiteGeo,
    assets.whiteMat,
    maxBones,
    'InstancedWhiteBone',
  );
  const outlineMesh = createDynamicInstancedMesh(
    assets.outlineGeo,
    assets.outlineMat,
    maxBones,
    'InstancedWhiteBoneOutline',
  );
  const haloMesh = createDynamicInstancedMesh(
    assets.haloGeo,
    assets.haloMat,
    maxBones,
    'InstancedWhiteBoneHalo',
  );
  scene.add(haloMesh, whiteMesh, outlineMesh);

  const dummy = new THREE.Object3D();

  return {
    sync(slots: readonly WhiteBoneInstanceSlot[]): void {
      let count = 0;
      const limit = Math.min(slots.length, maxBones);
      dummy.scale.setScalar(1);
      for (let i = 0; i < limit; i++) {
        const b = slots[i];
        if (!b.inUse || !b.visible) continue;
        const rY = b.attracting ? b.y : 0;

        dummy.position.set(b.x, rY + 0.04, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        haloMesh.setMatrixAt(count, dummy.matrix);

        dummy.position.set(b.x, rY + b.spinYOffset, b.z);
        dummy.rotation.set(0, b.spinY, 0.22);
        dummy.updateMatrix();
        whiteMesh.setMatrixAt(count, dummy.matrix);
        outlineMesh.setMatrixAt(count, dummy.matrix);
        count++;
      }
      flushInstancedMeshCount(haloMesh, count);
      flushInstancedMeshCount(whiteMesh, count);
      flushInstancedMeshCount(outlineMesh, count);
    },
    setShaderWarmup(active: boolean): void {
      if (active) {
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        haloMesh.setMatrixAt(0, dummy.matrix);
        whiteMesh.setMatrixAt(0, dummy.matrix);
        outlineMesh.setMatrixAt(0, dummy.matrix);
        flushInstancedMeshCount(haloMesh, 1);
        flushInstancedMeshCount(whiteMesh, 1);
        flushInstancedMeshCount(outlineMesh, 1);
      } else {
        flushInstancedMeshCount(haloMesh, 0);
        flushInstancedMeshCount(whiteMesh, 0);
        flushInstancedMeshCount(outlineMesh, 0);
      }
    },
    dispose(): void {
      scene.remove(haloMesh, whiteMesh, outlineMesh);
      haloMesh.dispose();
      whiteMesh.dispose();
      outlineMesh.dispose();
    },
  };
}

export interface CashCoinInstancer {
  sync(slots: readonly CashStackInstanceSlot[]): void;
  setShaderWarmup(active: boolean): void;
  dispose(): void;
}

export function createCashCoinInstancer(
  scene: THREE.Scene,
  maxCoins: number,
): CashCoinInstancer {
  const assets = getSharedCoinInstancingAssets();
  const shadowMesh = createDynamicInstancedMesh(
    assets.shadowGeo,
    assets.shadowMat,
    maxCoins,
    'InstancedCashShadow',
  );
  const outlineMesh = createDynamicInstancedMesh(
    assets.outlineGeo,
    assets.outlineMat,
    maxCoins,
    'InstancedCashOutline',
  );
  scene.add(shadowMesh, outlineMesh);

  const perDenom = {} as Record<
    CashDenomination,
    {
      face: THREE.InstancedMesh;
      rim: THREE.InstancedMesh;
      glow: THREE.InstancedMesh;
      capacity: number;
    }
  >;
  const counts: Record<CashDenomination, number> = { 10: 0, 50: 0, 100: 0, 200: 0 };

  for (const denom of DENOMINATIONS) {
    const dAssets = assets.byDenom[denom];
    const cap = Math.min(maxCoins, DENOM_CAPACITIES[denom]);
    const face = createDynamicInstancedMesh(
      dAssets.faceGeo,
      dAssets.faceMat,
      cap,
      `InstancedCashFace_${denom}`,
    );
    const rim = createDynamicInstancedMesh(
      dAssets.rimGeo,
      dAssets.rimMat,
      cap,
      `InstancedCashRim_${denom}`,
    );
    const glow = createDynamicInstancedMesh(
      assets.glowRingGeo,
      dAssets.glowRingMat,
      cap,
      `InstancedCashGlow_${denom}`,
    );
    scene.add(glow, rim, face);
    perDenom[denom] = { face, rim, glow, capacity: cap };
  }

  const dummy = new THREE.Object3D();

  return {
    sync(slots: readonly CashStackInstanceSlot[]): void {
      let totalCount = 0;
      counts[10] = 0;
      counts[50] = 0;
      counts[100] = 0;
      counts[200] = 0;

      const limit = Math.min(slots.length, maxCoins);
      for (let i = 0; i < limit; i++) {
        const s = slots[i];
        if (!s.inUse || !s.visible) continue;
        const denomBucket = perDenom[s.denomination];
        const dIdx = counts[s.denomination];
        if (dIdx >= denomBucket.capacity) continue;

        const rY = s.attracting ? s.y : 0;

        dummy.position.set(s.x, rY + 0.018, s.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(0.64, 0.64, 1);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(totalCount, dummy.matrix);

        dummy.position.set(s.x, rY + 0.026, s.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        denomBucket.glow.setMatrixAt(dIdx, dummy.matrix);

        dummy.position.set(s.x, rY + s.holderY, s.z);
        dummy.rotation.set(0, s.spinY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        denomBucket.rim.setMatrixAt(dIdx, dummy.matrix);
        denomBucket.face.setMatrixAt(dIdx, dummy.matrix);

        if (s.denomination === 200) {
          dummy.scale.setScalar(COIN_200_OUTLINE_SCALE);
          dummy.updateMatrix();
        }
        outlineMesh.setMatrixAt(totalCount, dummy.matrix);

        counts[s.denomination] = dIdx + 1;
        totalCount++;
      }

      flushInstancedMeshCount(shadowMesh, totalCount);
      flushInstancedMeshCount(outlineMesh, totalCount);
      for (const denom of DENOMINATIONS) {
        const b = perDenom[denom];
        const c = counts[denom];
        flushInstancedMeshCount(b.glow, c);
        flushInstancedMeshCount(b.rim, c);
        flushInstancedMeshCount(b.face, c);
      }
    },
    setShaderWarmup(active: boolean): void {
      if (active) {
        dummy.position.set(0, -50, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(0, dummy.matrix);
        outlineMesh.setMatrixAt(0, dummy.matrix);
        flushInstancedMeshCount(shadowMesh, 1);
        flushInstancedMeshCount(outlineMesh, 1);
        for (const denom of DENOMINATIONS) {
          const b = perDenom[denom];
          b.glow.setMatrixAt(0, dummy.matrix);
          b.rim.setMatrixAt(0, dummy.matrix);
          b.face.setMatrixAt(0, dummy.matrix);
          flushInstancedMeshCount(b.glow, 1);
          flushInstancedMeshCount(b.rim, 1);
          flushInstancedMeshCount(b.face, 1);
        }
      } else {
        flushInstancedMeshCount(shadowMesh, 0);
        flushInstancedMeshCount(outlineMesh, 0);
        for (const denom of DENOMINATIONS) {
          const b = perDenom[denom];
          flushInstancedMeshCount(b.glow, 0);
          flushInstancedMeshCount(b.rim, 0);
          flushInstancedMeshCount(b.face, 0);
        }
      }
    },
    dispose(): void {
      scene.remove(shadowMesh, outlineMesh);
      shadowMesh.dispose();
      outlineMesh.dispose();
      for (const denom of DENOMINATIONS) {
        const b = perDenom[denom];
        scene.remove(b.glow, b.rim, b.face);
        b.glow.dispose();
        b.rim.dispose();
        b.face.dispose();
      }
    },
  };
}
