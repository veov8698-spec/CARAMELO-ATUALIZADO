import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BRASIL_MAPS, MENU_ORDER, isBrasilMapUnlocked } from './maps';
import { getBrasilMats, mulberry32 } from './gfx';
import { BRASIL_MAP_SPAWNS, BrasilWorld, type BrasilPlayer } from './world';
import * as V from './vehicles';

function measureBounds(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj);
}

test('Brasil World usa MeshToonMaterial cartoon e contornos pretos em todos os 9 mapas', () => {
  const mats = getBrasilMats(true);
  assert.ok(mats.solid instanceof THREE.MeshToonMaterial, 'solid deve ser MeshToonMaterial');
  assert.ok(mats.leaf instanceof THREE.MeshToonMaterial, 'leaf deve ser MeshToonMaterial');
  assert.ok(mats.glass instanceof THREE.MeshToonMaterial, 'glass deve ser MeshToonMaterial');

  for (const cfg of Object.values(BRASIL_MAPS)) {
    const world = new BrasilWorld(cfg, cfg.seed);
    const slot = world.buildSlot(0, 'left');
    let toonMeshes = 0;
    let outlineHulls = 0;
    let outlineLines = 0;
    slot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData.isOutlineMesh) outlineHulls++;
        else if (obj.material instanceof THREE.MeshToonMaterial) toonMeshes++;
      } else if (obj instanceof THREE.LineSegments && obj.userData.isOutlineMesh) {
        outlineLines++;
      }
    });
    assert.ok(toonMeshes >= 1, `${cfg.id}: esperado ao menos 1 MeshToonMaterial`);
    assert.ok(outlineHulls >= 1, `${cfg.id}: esperado contorno preto BackSide`);
    assert.ok(outlineLines >= 1, `${cfg.id}: esperado arestas pretas cartoon`);
    world.dispose();
  }
});

test('Veiculos, animais e obstaculos Brasil tem contorno preto cartoon sem outline em faixas planas', () => {
  const car = V.buildCar('taxi', 0xffc82a);
  let carOutlines = 0;
  car.group.traverse((o) => {
    if (o.userData.isOutlineMesh) carOutlines++;
  });
  assert.ok(carOutlines >= 2, 'carro deve ter contorno preto na carroceria e rodas');

  const capy = V.buildCritter('capybara');
  let capyOutlines = 0;
  capy.group.traverse((o) => {
    if (o.userData.isOutlineMesh) capyOutlines++;
  });
  assert.ok(capyOutlines >= 2, 'animal deve ter contorno preto no corpo e patas');

  const zebra = V.buildZebra();
  let zebraOutlines = 0;
  zebra.traverse((o) => {
    if (o.userData.isOutlineMesh) zebraOutlines++;
  });
  assert.equal(zebraOutlines, 0, 'faixa de pedestre plana nao deve receber hull/outline');

  const r = mulberry32(42);
  const cone = V.buildStatic('cone', r);
  let coneOutlines = 0;
  cone.group.traverse((o) => {
    if (o.userData.isOutlineMesh) coneOutlines++;
  });
  assert.ok(coneOutlines >= 1, 'obstaculo 3D deve ter contorno preto');
});

test('Geometria de obstaculos estaticos, arcos, veiculos, animais e semaforo sem pecas flutuando', () => {
  const r = mulberry32(123);
  const statics = ['cone', 'barrier', 'cavalete', 'rock', 'log', 'branch', 'root', 'hole', 'puddle', 'mud', 'cactus', 'hay', 'crate', 'stonepile', 'sandbump', 'buoys'];
  for (const kind of statics) {
    const built = V.buildStatic(kind, r);
    const box = measureBounds(built.group);
    assert.ok(box.min.y <= 0.08, `${kind}: min.y (${box.min.y.toFixed(2)}) nao deve flutuar acima do chao`);
    assert.ok(box.min.y >= -0.55, `${kind}: min.y (${box.min.y.toFixed(2)}) nao deve estar excessivamente enterrado`);
  }

  // Tronco caído assentado no chão e pulável
  const log = V.buildStatic('log', r);
  const logBox = measureBounds(log.group);
  assert.ok(logBox.min.y >= -0.06 && logBox.min.y <= 0.06, `log deve descansar em y=0, obtido min.y=${logBox.min.y.toFixed(2)}`);
  assert.ok(logBox.max.y <= 1.2, `log nao deve ter pecas flutuando (max.y=${logBox.max.y.toFixed(2)})`);
  assert.equal(log.h, 0.90);

  // Fardo de feno assentado em y = 0 (não metade enterrado!)
  const hay = V.buildStatic('hay', r);
  const hayBox = measureBounds(hay.group);
  assert.ok(hayBox.min.y >= -0.06 && hayBox.min.y <= 0.06, `hay deve descansar em y=0, obtido min.y=${hayBox.min.y.toFixed(2)}`);
  assert.ok(hayBox.max.y >= 1.45 && hayBox.max.y <= 1.70, `hay topo esperado ~1.56, obtido ${hayBox.max.y.toFixed(2)}`);

  // Todos os 9 arcos sem travessas/copas voando
  for (const mapId of Object.keys(BRASIL_MAPS)) {
    const arch = V.buildArch(mapId);
    const box = measureBounds(arch);
    assert.ok(box.min.y <= 0.05 && box.min.y >= -0.2, `arch(${mapId}) deve apoiar no chao (min.y=${box.min.y.toFixed(2)})`);
    if (mapId === 'amazonia') {
      assert.ok(box.max.y <= 9.6, `arch(amazonia) travessa/copas devem ficar conectadas em y<=9.5 (max.y=${box.max.y.toFixed(2)})`);
    } else if (mapId === 'minas') {
      assert.ok(box.max.y <= 8.8, `arch(minas) sem blocos voando (max.y=${box.max.y.toFixed(2)})`);
    } else if (mapId === 'floripa' || mapId === 'pantanal') {
      assert.ok(box.max.y <= 1.4, `ponte(${mapId}) rente a pista (max.y=${box.max.y.toFixed(2)})`);
    } else if (mapId === 'saopaulo') {
      assert.ok(box.max.y <= 7.2, `passarela(saopaulo) solida (max.y=${box.max.y.toFixed(2)})`);
    } else {
      assert.ok(box.max.y <= 5.6, `porteira(${mapId}) conectada (max.y=${box.max.y.toFixed(2)})`);
    }
  }

  // Semáforo com braço conectado em y = 5.0 (nunca voando acima do poste de 5.2)
  const tl = V.buildTrafficLight();
  const tlBox = measureBounds(tl.group);
  assert.ok(tlBox.min.y <= 0.05 && tlBox.min.y >= -0.05, `semaforo apoiado em y=0 (min.y=${tlBox.min.y.toFixed(2)})`);
  assert.ok(tlBox.max.y <= 5.55, `braco do semaforo nao deve flutuar acima do poste (max.y=${tlBox.max.y.toFixed(2)})`);
  assert.equal(tl.lamps.length, 3);

  // Veículos e carroça/trator assentados em y = 0
  const cartBox = measureBounds(V.buildCart().group);
  assert.ok(cartBox.min.y >= -0.06 && cartBox.min.y <= 0.06, `cart apoiado no chao (min.y=${cartBox.min.y.toFixed(2)})`);
  assert.ok(cartBox.max.y <= 2.25, `cart varais/burro alinhados (max.y=${cartBox.max.y.toFixed(2)})`);

  const tractorBox = measureBounds(V.buildTractor(0x3f9a4a).group);
  assert.ok(tractorBox.min.y >= -0.06 && tractorBox.min.y <= 0.06, `tractor rodas em y=0 (min.y=${tractorBox.min.y.toFixed(2)})`);
  assert.ok(tractorBox.max.y <= 2.9, `tractor cabine/escapamento conectados (max.y=${tractorBox.max.y.toFixed(2)})`);

  // Todos os critters (incluindo surfer) com patas encostando em y = 0
  for (const kind of ['capybara', 'tatu', 'ema', 'cow', 'horse', 'dog', 'ox', 'surfer']) {
    const crit = V.buildCritter(kind);
    assert.ok(crit.legs.length >= 2, `${kind} deve ter pernas animadas`);
    const cBox = measureBounds(crit.group);
    assert.ok(cBox.min.y >= -0.10 && cBox.min.y <= 0.06, `${kind} patas devem tocar y=0 (min.y=${cBox.min.y.toFixed(2)})`);
  }
});

test('Sertao nao spawna cactos na pista e Amazonia nao spawna arvores/galhos verticais na pista', () => {
  const sertaoStatics = BRASIL_MAP_SPAWNS.sertao.statics.map((s) => s[0]);
  assert.equal(sertaoStatics.includes('cactus'), false, 'sertao nao deve spawnar cactus na pista');

  const amazoniaStatics = BRASIL_MAP_SPAWNS.amazonia.statics.map((s) => s[0]);
  assert.deepEqual(
    [...amazoniaStatics].sort(),
    ['bush_trail', 'hole', 'log', 'mud', 'puddle', 'rock', 'root'],
    'amazonia deve conter apenas obstaculos naturais de chao e mato atravessavel de selva',
  );

  // Confirma em simulação longa que Sertão nunca gera cactus e gera abutres pousados/na rua
  const wSertao = new BrasilWorld(BRASIL_MAPS.sertao, 2202);
  wSertao.attach(new THREE.Scene());
  const ps: BrasilPlayer = { x: 0, y: 0, vy: 0, isJumping: false, speed: 24, invulnerableTimer: 0 };
  let sawBuzzardActor = false;
  for (let i = 0; i < 600; i++) {
    wSertao.update(1 / 60, 24 / 60, ps, i / 60, false);
    const haz = wSertao.debugGetHazards();
    const hasCactus = haz.some((h) => h.kind === 'cactus');
    assert.equal(hasCactus, false, 'nenhum cactus deve existir na pista do Sertao');
    if (haz.some((h) => h.kind === 'buzzard_actor')) sawBuzzardActor = true;
  }
  assert.ok(sawBuzzardActor, 'Sertao deve spawnar abutres pousados/na rua');
  wSertao.dispose();

  // Confirma bush_trail assentado no chão e disparando leaf_ambush na Amazônia
  const bush = V.buildStatic('bush_trail', mulberry32(11));
  const bushBox = measureBounds(bush.group);
  assert.ok(bushBox.min.y >= -0.05 && bushBox.min.y <= 0.15, `bush_trail apoiado em y=0 (min.y=${bushBox.min.y.toFixed(2)})`);
});

test('Fisica de knock-back parabolico com quique e suspensao realista em veiculos pesados', () => {
  const world = new BrasilWorld(BRASIL_MAPS.saopaulo, 9001);
  world.attach(new THREE.Scene());
  const ps: BrasilPlayer = { x: 0, y: 0, vy: 0, isJumping: false, speed: 20, invulnerableTimer: 0 };

  // 1) Obstáculo leve: cone deve ganhar arco parabólico, subir e quicar sem afundar abaixo de 0
  const cone = world.debugSpawnStatic('cone', 0.2, 0);
  const ev1 = world.update(1 / 60, 0.2, ps, 0.016, true);
  assert.ok(ev1.some((e) => e.type === 'hit' && e.kind === 'cone'), 'colisao com cone deve gerar hit');
  assert.ok(ev1.some((e) => e.type === 'knock'), 'colisao com cone deve gerar evento knock');

  let maxY = 0;
  let bounced = false;
  let prevVy = 0;
  for (let f = 0; f < 95; f++) {
    world.update(1 / 60, 0.05, ps, (f + 2) / 60, false);
    const snap = world.debugGetHazards().find((h) => h.id === cone.id);
    if (!snap) break;
    assert.ok(snap.kbY >= 0, `knock-back nao pode enterrar objeto abaixo de y=0 (kbY=${snap.kbY})`);
    if (snap.kbY > maxY) maxY = snap.kbY;
    if (prevVy < -1 && snap.kbVy > 0.5) bounced = true;
    prevVy = snap.kbVy;
  }
  assert.ok(maxY > 0.8, `cone deve subir em arco parabolico (maxY=${maxY.toFixed(2)})`);
  assert.ok(bounced, 'cone deve quicar ao tocar o chao');

  // 2) Veículo pesado: ônibus NÃO voa; ativa suspShake e permanece rente ao chão
  world.reset();
  const bus = world.debugSpawnVehicle('bus', 0.2, 0, 0);
  const ev2 = world.update(1 / 60, 0.2, ps, 0.016, true);
  assert.ok(ev2.some((e) => e.type === 'hit' && e.kind === 'bus'), 'colisao com onibus deve gerar hit');
  assert.ok(ev2.some((e) => e.type === 'trauma' && e.amount >= 0.8), 'colisao com onibus deve gerar trauma forte');
  world.update(1 / 60, 0.1, ps, 0.032, false);
  const busSnap = world.debugGetHazards().find((h) => h.id === bus.id)!;
  assert.equal(busSnap.kbActive, false, 'onibus pesado nao deve voar');
  assert.ok(busSnap.suspShake > 0.5, 'onibus pesado deve ativar balanco de suspensao');
  assert.ok(busSnap.groupY >= 0 && busSnap.groupY < 0.15, `onibus deve permanecer no chao (y=${busSnap.groupY})`);
  world.dispose();
});

test('Fisica de rampa sandbump (bounce), lama mud (slow), teto de carro (onRoof) e anti-sobreposicao', () => {
  // 1) sandbump -> bounce + bonus sem hit
  const wLencois = new BrasilWorld(BRASIL_MAPS.lencois, 5050);
  wLencois.attach(new THREE.Scene());
  wLencois.debugSpawnStatic('sandbump', 0.2, 0);
  const psBounce: BrasilPlayer = { x: 0, y: 0.1, vy: 0, isJumping: false, speed: 22, invulnerableTimer: 0 };
  const evBounce = wLencois.update(1 / 60, 0.2, psBounce, 0.016, true);
  assert.equal(evBounce.some((e) => e.type === 'hit'), false, 'sandbump nao deve dar dano');
  assert.ok(evBounce.some((e) => e.type === 'bounce' && e.vy >= 7.5), 'sandbump deve emitir bounce');
  assert.ok(evBounce.some((e) => e.type === 'bonus' && e.score === 60), 'sandbump deve dar bonus +60');
  assert.ok(psBounce.vy >= 7.5 && psBounce.isJumping === true, 'sandbump deve impulsionar jogador');
  wLencois.dispose();

  // 2) mud -> splash + slow sem hit
  const wAmazon = new BrasilWorld(BRASIL_MAPS.amazonia, 6060);
  wAmazon.attach(new THREE.Scene());
  wAmazon.debugSpawnStatic('mud', 0.2, 0);
  const psMud: BrasilPlayer = { x: 0, y: 0, vy: 0, isJumping: false, speed: 22, invulnerableTimer: 0 };
  const evMud = wAmazon.update(1 / 60, 0.2, psMud, 0.016, true);
  assert.equal(evMud.some((e) => e.type === 'hit'), false, 'lama nao deve tirar vida');
  assert.ok(evMud.some((e) => e.type === 'splash'), 'lama deve emitir splash');
  assert.ok(evMud.some((e) => e.type === 'slow' && e.factor < 0.8 && e.duration >= 0.5), 'lama deve emitir slow');
  wAmazon.dispose();

  // 3) onRoof -> aterrissa no teto, permite pular de novo, e ao sair reativa gravidade (isJumping = true)
  const wSp = new BrasilWorld(BRASIL_MAPS.saopaulo, 7070);
  wSp.attach(new THREE.Scene());
  const car = wSp.debugSpawnVehicle('hatch', 0.2, 0, 0);
  const psRoof: BrasilPlayer = { x: 0, y: car.h - 0.1, vy: -1.0, isJumping: true, speed: 20, invulnerableTimer: 0 };
  const evRoof1 = wSp.update(1 / 60, 0.2, psRoof, 0.016, true);
  assert.equal(evRoof1.some((e) => e.type === 'hit'), false, 'aterrissar no teto nao deve dar hit');
  assert.ok(evRoof1.some((e) => e.type === 'bonus' && e.score === 120), 'deve dar bonus de corrida no teto');
  assert.equal(psRoof.y, car.h, 'jogador deve ficar exatamente na altura do teto');
  assert.equal(psRoof.isJumping, false, 'jogador no teto deve poder pular novamente');
  // Sai do teto (move para a pista do lado)
  psRoof.x = 3.15;
  wSp.update(1 / 60, 0.2, psRoof, 0.032, true);
  assert.equal(psRoof.isJumping, true, 'ao sair do teto acima do chao, isJumping deve voltar a true para gravidade agir');

  // 4) Anti-sobreposição de veículos na mesma faixa
  wSp.reset();
  const frontCar = wSp.debugSpawnVehicle('sedan', 36, 0, 4);
  const backCar = wSp.debugSpawnVehicle('hatch', 26, 0, 14);
  const psIdle: BrasilPlayer = { x: 3.15, y: 0, vy: 0, isJumping: false, speed: 0, invulnerableTimer: 0 };
  for (let f = 0; f < 120; f++) {
    wSp.update(1 / 60, 0, psIdle, f / 60, false);
    const list = wSp.debugGetHazards();
    const fc = list.find((h) => h.id === frontCar.id)!;
    const bc = list.find((h) => h.id === backCar.id)!;
    const minSafe = fc.hd + bc.hd + 2.45;
    assert.ok(fc.dist - bc.dist >= minSafe, `veiculos na mesma faixa nao podem se sobrepor (gap=${(fc.dist - bc.dist).toFixed(2)}, min=${minSafe.toFixed(2)})`);
  }
  const finalBack = wSp.debugGetHazards().find((h) => h.id === backCar.id)!;
  assert.ok(finalBack.vd <= 4.1, `carro de tras deve reduzir velocidade para acompanhar o da frente (vd=${finalBack.vd.toFixed(2)})`);
  wSp.dispose();
});

test('Simulacao BrasilWorld e regras de desbloqueio de mapas funcionam sem erros', () => {
  assert.equal(MENU_ORDER.length, 10);
  assert.equal(isBrasilMapUnlocked('amazonia', 0, false), true);
  assert.equal(isBrasilMapUnlocked('praia', 0, false), true);
  assert.equal(isBrasilMapUnlocked('pampa', 0, false), false);
  assert.equal(isBrasilMapUnlocked('pampa', 0, true), true);
  assert.equal(isBrasilMapUnlocked('pampa', 31000, false), true);

  const world = new BrasilWorld(BRASIL_MAPS.amazonia, 1001);
  const scene = new THREE.Scene();
  world.attach(scene);
  const ps: BrasilPlayer = { x: 0, y: 0, vy: 0, isJumping: false, speed: 24, invulnerableTimer: 0 };
  for (let i = 0; i < 600; i++) {
    world.update(1 / 60, 24 / 60, ps, i / 60, true);
  }
  assert.ok(world.distance > 200);
  world.dispose();
});
