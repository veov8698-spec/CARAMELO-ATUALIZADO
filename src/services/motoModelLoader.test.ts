import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { MOTORCYCLES_CATALOG } from '../game/motosCatalog';
import {
  getPerMotoGlbUrl,
  computeForkStemAxis,
  computeSteeredPivotQuaternion,
} from './motoModelLoader';

test('all 20 motorcycles map to lightweight per-moto GLB files on disk', () => {
  assert.equal(MOTORCYCLES_CATALOG.length, 20);
  const publicDir = path.resolve(process.cwd(), 'public');
  const seenUrls = new Set<string>();

  for (const spec of MOTORCYCLES_CATALOG) {
    const url = getPerMotoGlbUrl(spec.id);
    assert.equal(url, `/assets/motos/per_moto/${spec.id}.glb`);
    assert.equal(seenUrls.has(url), false, `duplicate url for ${spec.id}`);
    seenUrls.add(url);

    const diskPath = path.join(publicDir, url.replace(/^\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `missing file on disk: ${diskPath}`);
    const stat = fs.statSync(diskPath);
    assert.ok(stat.size > 100_000, `unexpected tiny GLB ${diskPath}: ${stat.size}B`);
    assert.ok(stat.size < 2_000_000, `GLB ${diskPath} exceeds 2MB cap: ${stat.size}B`);
  }
});

test('unknown motorcycle id falls back to default valid per-moto GLB url', () => {
  const fallbackUrl = getPerMotoGlbUrl('moto_inexistente_xyz');
  assert.equal(fallbackUrl, `/assets/motos/per_moto/${MOTORCYCLES_CATALOG[0].id}.glb`);
});

test('computeForkStemAxis calculates rake vector and falls back cleanly', () => {
  const raked = computeForkStemAxis({ x: 0.25, y: -0.5, z: 0 });
  assert.ok(Math.abs(raked.length() - 1) < 1e-6);
  assert.ok(raked.x < 0 && raked.y > 0 && Math.abs(raked.z) < 1e-6);

  const fallback = computeForkStemAxis({ x: 0.1, y: 0.02, z: 0 });
  assert.deepEqual({ x: fallback.x, y: fallback.y, z: fallback.z }, { x: 0, y: 1, z: 0 });
});

test('computeSteeredPivotQuaternion preserves chassis base rotation and steers symmetrically', () => {
  const baseQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const stemAxis = computeForkStemAxis({ x: 0.2, y: -0.55, z: 0 });

  const straightQuat = computeSteeredPivotQuaternion(baseQuat, stemAxis, 0);
  assert.ok(straightQuat.angleTo(baseQuat) < 1e-6);

  const leftFwd = new THREE.Vector3(1, 0, 0).applyQuaternion(
    computeSteeredPivotQuaternion(baseQuat, stemAxis, 0.28)
  );
  const rightFwd = new THREE.Vector3(1, 0, 0).applyQuaternion(
    computeSteeredPivotQuaternion(baseQuat, stemAxis, -0.28)
  );

  // Bike forward (-Z world when straight); left steer points -X, right steer points +X
  assert.ok(leftFwd.z < -0.8, `expected forward z < -0.8, got ${leftFwd.z}`);
  assert.ok(rightFwd.z < -0.8, `expected forward z < -0.8, got ${rightFwd.z}`);
  assert.ok(leftFwd.x < -0.15, `expected left steer x < -0.15, got ${leftFwd.x}`);
  assert.ok(rightFwd.x > 0.15, `expected right steer x > 0.15, got ${rightFwd.x}`);
  assert.ok(Math.abs(leftFwd.x + rightFwd.x) < 1e-5);
});
