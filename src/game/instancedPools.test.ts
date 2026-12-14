import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  createCashCoinInstancer,
  createStreetMotionInstancer,
  createWhiteBoneInstancer,
} from './instancedPools.ts';

function ensureMinimalDomForTextures() {
  if (typeof globalThis.document === 'undefined') {
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => ({
        width: 128,
        height: 128,
        getContext: () => ({
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          font: '',
          textAlign: 'center',
          textBaseline: 'middle',
          save() {},
          restore() {},
          beginPath() {},
          closePath() {},
          arc() {},
          fillRect() {},
          strokeRect() {},
          fillText() {},
          strokeText() {},
          fill() {},
          stroke() {},
          moveTo() {},
          lineTo() {},
          translate() {},
          rotate() {},
          scale() {},
          quadraticCurveTo() {},
          roundRect() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
        }),
      }),
      createElementNS: () => ({
        addEventListener() {},
        removeEventListener() {},
        setAttribute() {},
        style: {},
        src: '',
      }),
    };
  }
}

test('createStreetMotionInstancer batches rows into 2 InstancedMeshes with accurate visible counts', () => {
  ensureMinimalDomForTextures();
  const scene = new THREE.Scene();
  const instancer = createStreetMotionInstancer(scene, 6);
  const meshes = scene.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
  assert.equal(meshes.length, 2);

  instancer.sync([
    { z: -5, visible: true },
    { z: -15, visible: false },
    { z: -25, visible: true },
  ]);
  assert.equal(meshes[0].count, 2);
  assert.equal(meshes[0].visible, true);

  instancer.sync([{ z: -10, visible: false }]);
  assert.equal(meshes[0].count, 0);
  assert.equal(meshes[0].visible, false);

  instancer.dispose();
  assert.equal(scene.children.length, 0);
});

test('createWhiteBoneInstancer batches active visible bones into 3 InstancedMeshes', () => {
  ensureMinimalDomForTextures();
  const scene = new THREE.Scene();
  const instancer = createWhiteBoneInstancer(scene, 8);
  const meshes = scene.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
  assert.equal(meshes.length, 3);

  instancer.sync([
    { inUse: true, attracting: false, visible: true, x: -2.4, y: 0, z: -18, spinY: 0.5, spinYOffset: 0.56 },
    { inUse: false, attracting: false, visible: true, x: 0, y: 0, z: -22, spinY: 0, spinYOffset: 0.56 },
    { inUse: true, attracting: true, visible: true, x: 2.4, y: 0.4, z: -4, spinY: 1.2, spinYOffset: 0.12 },
  ]);
  for (const m of meshes) {
    assert.equal(m.count, 2);
    assert.equal(m.visible, true);
  }
  instancer.dispose();
  assert.equal(scene.children.length, 0);
});

test('createCashCoinInstancer routes active coins per denomination without leaking unused batches', () => {
  ensureMinimalDomForTextures();
  const scene = new THREE.Scene();
  const instancer = createCashCoinInstancer(scene, 10);

  instancer.sync([
    { denomination: 10, inUse: true, attracting: false, visible: true, x: 0, y: 0, z: -12, spinY: 0.3, holderY: 0.5 },
    { denomination: 200, inUse: true, attracting: false, visible: true, x: 2.4, y: 0, z: -24, spinY: 0.8, holderY: 0.52 },
    { denomination: 50, inUse: true, attracting: false, visible: false, x: -2.4, y: 0, z: -30, spinY: 0, holderY: 0.5 },
  ]);

  const shadow = scene.getObjectByName('InstancedCashShadow') as THREE.InstancedMesh;
  const face10 = scene.getObjectByName('InstancedCashFace_10') as THREE.InstancedMesh;
  const face50 = scene.getObjectByName('InstancedCashFace_50') as THREE.InstancedMesh;
  const face200 = scene.getObjectByName('InstancedCashFace_200') as THREE.InstancedMesh;
  assert.equal(shadow.count, 2);
  assert.equal(face10.count, 1);
  assert.equal(face50.count, 0);
  assert.equal(face50.visible, false);
  assert.equal(face200.count, 1);

  instancer.dispose();
  assert.equal(scene.children.length, 0);
});
