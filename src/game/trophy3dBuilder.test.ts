import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TROPHIES_CATALOG } from './trophiesCatalog';
import { buildCartoon3DTrophy, type Trophy3DModelId } from './trophy3dBuilder';

test('todos os 20 troféus do catálogo e generic_gray constroem modelos 3D cartoon válidos com BoundingBox finita', () => {
  const ids: Trophy3DModelId[] = [
    ...TROPHIES_CATALOG.map((t) => t.id),
    'generic_gray',
  ];

  for (const id of ids) {
    for (const unlocked of [true, false]) {
      const built = buildCartoon3DTrophy(id, unlocked);
      let meshCount = 0;
      built.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshCount += 1;
        }
      });
      assert.ok(meshCount >= 12, `${id} (unlocked=${unlocked}) deve ter estrutura 3D rica, obteve ${meshCount} meshes`);

      built.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(built.root);
      const size = new THREE.Vector3();
      box.getSize(size);
      assert.ok(Number.isFinite(size.y) && size.y > 1.6 && size.y < 2.6, `${id} altura esperada ~2.0, obtida=${size.y.toFixed(3)}`);

      // Simula um frame de rotação/animação sem erros
      built.update(0.016, 1.25, true);
      built.dispose();
    }
  }
});

test('todos os 10 troféus do Caramelo possuem Osso 3D em cima do troféu (tanto liberados quanto bloqueados)', () => {
  const carameloIds = TROPHIES_CATALOG.filter((t) => t.category === 'caramelo').map((t) => t.id);
  assert.equal(carameloIds.length, 10);

  for (const id of carameloIds) {
    for (const unlocked of [true, false]) {
      const built = buildCartoon3DTrophy(id, unlocked);
      built.root.updateMatrixWorld(true);

      const boneGroup = built.root.getObjectByName('caramelo-bone-topper');
      const cupGroup = built.root.getObjectByName('trophy-cup');
      assert.ok(boneGroup, `${id} (unlocked=${unlocked}) deve conter caramelo-bone-topper`);
      assert.ok(cupGroup, `${id} deve conter trophy-cup`);

      const boneBox = new THREE.Box3().setFromObject(boneGroup);
      const cupBox = new THREE.Box3().setFromObject(cupGroup);
      const boneCenter = new THREE.Vector3();
      const cupCenter = new THREE.Vector3();
      boneBox.getCenter(boneCenter);
      cupBox.getCenter(cupCenter);

      assert.ok(
        boneCenter.y > cupCenter.y && boneBox.max.y > cupBox.max.y,
        `O osso de ${id} deve ficar em cima da taça (boneMaxY=${boneBox.max.y.toFixed(2)}, cupMaxY=${cupBox.max.y.toFixed(2)})`,
      );
      built.dispose();
    }
  }
});

test('troféu Melhor do Hardcore possui Coroa Real no topo e troféus bloqueados exibem cadeado 3D', () => {
  const champ = buildCartoon3DTrophy('hardcore_best_player', true);
  assert.ok(champ.root.getObjectByName('champion-crown-topper'), 'Campeão Hardcore deve exibir coroa 3D');
  assert.equal(champ.root.getObjectByName('locked-padlock'), undefined);
  champ.dispose();

  const locked = buildCartoon3DTrophy('moto_hard_winner', false);
  assert.ok(locked.root.getObjectByName('locked-padlock'), 'Troféu bloqueado deve exibir cadeado 3D');
  locked.dispose();
});
