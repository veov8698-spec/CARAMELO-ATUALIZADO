import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  initMeshSimplifier,
  isMeshSimplifierReady,
  simplifyIndexedAttributesInPlace,
  simplifyStaticGeometry,
} from './meshSimplifier.ts';

test('MeshoptSimplifier initializes and reduces high-poly static geometry', async () => {
  const ready = await initMeshSimplifier();
  assert.equal(ready, true);
  assert.equal(isMeshSimplifierReady(), true);

  // High-poly torus (~7,200 triangles) converted to non-indexed to test auto-welding + compaction.
  const torus = new THREE.TorusGeometry(1.2, 0.4, 30, 60).toNonIndexed();
  const origTris = Math.floor(torus.getAttribute('position').count / 3);
  assert.ok(origTris > 3000);

  const simplified = simplifyStaticGeometry(torus, {
    targetRatio: 0.35,
    minTriangles: 400,
    maxError: 0.02,
    lockBorder: true,
  });

  const newIdx = simplified.getIndex();
  assert.ok(newIdx, 'simplified geometry should be indexed and compacted');
  const newTris = Math.floor(newIdx.count / 3);
  assert.ok(newTris < origTris * 0.6, `expected <= 60% triangles, got ${newTris}/${origTris}`);
  assert.ok(simplified.getAttribute('normal'), 'should preserve/recompute vertex normals');
  assert.ok(
    simplified.getAttribute('position').count < torus.getAttribute('position').count,
    'compacted vertex buffer should be smaller than unindexed source'
  );

  torus.dispose();
  simplified.dispose();
});

test('simplifyIndexedAttributesInPlace preserves skinning and custom attributes', async () => {
  await initMeshSimplifier();

  const sphere = new THREE.SphereGeometry(1, 32, 24);
  const vertCount = sphere.getAttribute('position').count;
  const origTris = Math.floor((sphere.getIndex()?.count ?? 0) / 3);
  assert.ok(origTris > 1000);

  const skinIndex = new Uint16Array(vertCount * 4);
  const skinWeight = new Float32Array(vertCount * 4);
  const outlineNormal = new Float32Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    skinIndex[i * 4] = 1;
    skinWeight[i * 4] = 1.0;
    outlineNormal[i * 3 + 1] = 1.0;
  }
  sphere.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  sphere.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  sphere.setAttribute('aOutlineNormal', new THREE.BufferAttribute(outlineNormal, 3));

  const changed = simplifyIndexedAttributesInPlace(sphere, {
    targetRatio: 0.4,
    minTriangles: 300,
    maxError: 0.03,
  });
  assert.equal(changed, true);

  const newTris = Math.floor((sphere.getIndex()?.count ?? 0) / 3);
  assert.ok(newTris < origTris * 0.65, `expected simplified tris < 65%, got ${newTris}/${origTris}`);
  assert.equal(sphere.getAttribute('position').count, vertCount);
  assert.equal(sphere.getAttribute('skinIndex').count, vertCount);
  assert.equal(sphere.getAttribute('skinWeight').count, vertCount);
  assert.equal(sphere.getAttribute('aOutlineNormal').count, vertCount);

  sphere.dispose();
});
