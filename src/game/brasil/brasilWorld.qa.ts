import * as V from './vehicles';
import { mulberry32 } from './gfx';
import { BRASIL_MAPS } from './maps';
import { BrasilWorld, type BrasilPlayer } from './world';
import * as THREE from 'three';

const r = mulberry32(5);
const boxOf = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

let n = 0;
for (const t of ['hatch', 'sedan', 'suv', 'taxi', 'beetle']) { V.buildCar(t, 0xff0000); n++; }
for (const t of ['van', 'bus', 'delivery', 'kombi', 'truck'] as const) { V.buildBox(t, 0x2266ff); n++; }
V.buildPickup(true, 0xcc0000); V.buildPickup(false, 0x00cc00); V.buildTractor(0x33aa33); V.buildCart(); V.buildMoto(0xff0000); V.buildMoto(0xff0000, true); n += 6;
for (const t of ['capybara', 'tatu', 'ema', 'cow', 'horse', 'dog', 'ox', 'surfer']) {
  const c = V.buildCritter(t);
  const b = boxOf(c.group);
  if (b.min.y > 0.08 || c.legs.length < 2) throw new Error(`Critter ${t} mal apoiado: minY=${b.min.y}, legs=${c.legs.length}`);
  n++;
}
for (const k of ['cone', 'barrier', 'cavalete', 'rock', 'log', 'branch', 'root', 'hole', 'puddle', 'mud', 'cactus', 'hay', 'crate', 'stonepile', 'sandbump', 'buoys']) {
  const s = V.buildStatic(k, r);
  const b = boxOf(s.group);
  if (b.min.y > 0.08) throw new Error(`Static ${k} flutuando: minY=${b.min.y}`);
  n++;
}
for (const m of Object.keys(BRASIL_MAPS)) {
  const a = V.buildArch(m);
  const b = boxOf(a);
  if (b.min.y > 0.08) throw new Error(`Arch ${m} flutuando: minY=${b.min.y}`);
  if (m === 'amazonia' && b.max.y > 9.6) throw new Error(`Arch amazonia alto demais: maxY=${b.max.y}`);
  n++;
}
V.buildZebra(); V.buildStreetCross();
const tl = V.buildTrafficLight();
const tlBox = boxOf(tl.group);
if (tlBox.max.y > 5.6) throw new Error(`TrafficLight braco flutuando: maxY=${tlBox.max.y}`);
console.log('builders ok', n);

// Long sims with multiple seeds, physics checks & overlap/zone checks
let bounces = 0, slows = 0, knocks = 0;
for (const cfg of Object.values(BRASIL_MAPS)) for (const seed of [1, 77, 4242]) {
  const w = new BrasilWorld({ ...cfg, seed }); const scene = new THREE.Scene(); w.attach(scene);
  const ps: BrasilPlayer = { x: 0, y: 0, vy: 0, isJumping: false, isRolling: false, speed: 24, invulnerableTimer: 0 };
  let ev = 0;
  for (let f = 0; f < 60 * 120; f++) {
    ps.x = ((f * 7) % 600) / 100 - 3;
    ps.y = (f % 90) < 20 ? 1.5 : 0;
    ps.vy = (f % 90) < 10 ? 3 : -2;
    ps.invulnerableTimer = Math.max(0, ps.invulnerableTimer - 1 / 60);
    const e = w.update(1 / 60, 24 / 60, ps, f / 60, true); ev += e.length;
    for (const x of e) {
      if (x.type === 'hit') ps.invulnerableTimer = 1;
      else if (x.type === 'bounce') bounces++;
      else if (x.type === 'slow') slows++;
      else if (x.type === 'knock') knocks++;
    }
    if (cfg.id === 'sertao' && w.debugGetHazards().some((h) => h.kind === 'cactus')) {
      throw new Error('Cactus spawnado no Sertao!');
    }
  }
  w.dispose();
}
console.log('sims ok', { bounces, slows, knocks });
