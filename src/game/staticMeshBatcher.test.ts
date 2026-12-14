import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  freezeStaticSubtreeMatrices,
  mergeStaticMeshesInGroup,
  stripHiddenCorridorFacesFromGeometry,
  stripHiddenCorridorFacesFromGroup,
} from './staticMeshBatcher.ts';

test('mergeStaticMeshesInGroup merges static meshes and line outlines by material + LOD while keeping animated pivots separate', () => {
  const root = new THREE.Group();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const edges = new THREE.EdgesGeometry(unitBox);

  const wallMatA = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const wallMatB = new THREE.MeshStandardMaterial({ color: 0xff0000 }); // Identical untextured mat
  const lineMat = new THREE.LineBasicMaterial({ color: 0x000000 });

  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(unitBox, i % 2 === 0 ? wallMatA : wallMatB);
    m.position.set(i * 2, 1, 0);
    m.scale.set(2, 2, 2); // approxVol = 8 => lod2
    root.add(m);

    const l = new THREE.LineSegments(edges, lineMat);
    m.add(l);
  }

  // Dynamic pivot must NOT be merged
  const palmPivot = new THREE.Group();
  palmPivot.userData.isPalmCrown = true;
  const leaf1 = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: 0x00ff00 }));
  const leaf2 = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ color: 0x00ff00 }));
  palmPivot.add(leaf1, leaf2);
  root.add(palmPivot);

  const res = mergeStaticMeshesInGroup(root, { preserveLodBuckets: true });
  assert.equal(res.beforeCount, 12);
  assert.equal(res.afterCount, 2); // 1 merged wall mesh + 1 merged lineSegments!
  assert.equal(palmPivot.children.length, 2);
});

test('mergeStaticMeshesInGroup bakes multi-color untextured solids into vertexColors while isolating emissives', () => {
  const root = new THREE.Group();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const nonIndexedBox = box.clone().toNonIndexed();

  const redToon = new THREE.MeshToonMaterial({ color: 0xff0000 });
  const blueToon = new THREE.MeshToonMaterial({ color: 0x0000ff });
  const glowToon = new THREE.MeshToonMaterial({ color: 0xffff00, emissive: 0xffaa00 });

  const m1 = new THREE.Mesh(box, redToon);
  const m2 = new THREE.Mesh(nonIndexedBox, blueToon);
  const mGlow = new THREE.Mesh(box, glowToon);
  const l1 = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x111111 }));
  const l2 = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x111111 }));

  root.add(m1, m2, mGlow, l1, l2);

  const res = mergeStaticMeshesInGroup(root, { preserveLodBuckets: false });
  assert.equal(res.beforeCount, 5);
  assert.equal(res.afterCount, 3); // 1 vertex-colored toon mesh + 1 emissive mesh + 1 merged lineSegments!

  const mergedVcMesh = root.children.find(
    (c): c is THREE.Mesh => c instanceof THREE.Mesh && (c.material as THREE.MeshToonMaterial).vertexColors === true
  );
  assert.ok(mergedVcMesh);
  assert.ok(mergedVcMesh.geometry.attributes.color);
  assert.equal((mergedVcMesh.material as THREE.MeshToonMaterial).color.getHex(), 0xffffff);
});

test('mergeStaticMeshesInGroup never detaches root when rootGroup itself is a THREE.Mesh', () => {
  const parent = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
  const box = new THREE.BoxGeometry(1, 1, 1);

  const rootMesh = new THREE.Mesh(box, mat);
  const childA = new THREE.Mesh(box, mat);
  const childB = new THREE.Mesh(box, mat);
  rootMesh.add(childA, childB);
  parent.add(rootMesh);

  mergeStaticMeshesInGroup(rootMesh, { preserveLodBuckets: false });
  assert.equal(rootMesh.parent, parent);
  assert.ok(rootMesh.children.length >= 1);
});

test('freezeStaticSubtreeMatrices freezes static descendants while preserving dynamic subtrees', () => {
  const root = new THREE.Group();
  const staticMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  const tailPivot = new THREE.Group();
  tailPivot.userData.noStaticMerge = true;
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  tailPivot.add(tailMesh);
  root.add(staticMesh, tailPivot);

  freezeStaticSubtreeMatrices(root, true, (obj) => obj === tailPivot);

  assert.equal(root.matrixAutoUpdate, true);
  assert.equal(staticMesh.matrixAutoUpdate, false);
  assert.equal(tailPivot.matrixAutoUpdate, true);
  assert.equal(tailMesh.matrixAutoUpdate, true);
});

test('stripHiddenCorridorFaces removes back and bottom faces while keeping front faces', () => {
  const root = new THREE.Group();
  const boxA = new THREE.BoxGeometry(2, 2, 2); // 12 triangles (2 per face)
  const boxB = new THREE.BoxGeometry(1.5, 1.5, 1.5); // 12 triangles
  const mat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
  const frontHouse = new THREE.Mesh(boxA, mat);
  const sideAnnex = new THREE.Mesh(boxB, mat);
  sideAnnex.position.set(3, 0, 0);
  root.add(frontHouse, sideAnnex);

  mergeStaticMeshesInGroup(root, { preserveLodBuckets: false });

  const stats = stripHiddenCorridorFacesFromGroup(root, [
    [0, 0, -1],
    [0, -1, 0],
  ]);

  assert.equal(stats.removedTriangles, 8); // (2 back + 2 bottom) x 2 merged boxes
  assert.equal(stats.keptTriangles, 16); // remaining 4 faces x 2 boxes

  // Verify single indexed and non-indexed geometries trim cleanly via direct helper
  const singleIndexed = new THREE.BoxGeometry(1, 1, 1);
  const idxStats = stripHiddenCorridorFacesFromGeometry(singleIndexed, [
    [0, 0, -1],
    [0, -1, 0],
  ]);
  assert.equal(idxStats.removedTriangles, 4);
  assert.equal(idxStats.keptTriangles, 8);

  const nonIndexedGeo = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const niStats = stripHiddenCorridorFacesFromGeometry(nonIndexedGeo, [[0, 0, -1]]);
  assert.equal(niStats.removedTriangles, 2);
  assert.equal(niStats.keptTriangles, 10);
  assert.equal(nonIndexedGeo.getIndex()?.count, 30);
});
