import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { attachBrasilCartoonHull, Batch, getBrasilMats, getBrasilToonGradientMap, shade, type Rng } from './gfx';
import { applyWorldCurvatureToMaterial } from '../builders';

/** AGENTE 3 — Veículos, animais e obstáculos cartoon (geometria detalhada, rodas independentes). */
export interface Built { group: THREE.Group; wheels: THREE.Object3D[]; legs: THREE.Object3D[]; parts: Record<string, THREE.Object3D>; }

const RB = new RoundedBoxGeometry(1, 1, 1, 4, 0.22);
const RB_SMALL = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
let wheelGeo: THREE.BufferGeometry | null = null;
let hubGeo: THREE.BufferGeometry | null = null;
let tireMat: THREE.Material | null = null;
let hubMat: THREE.Material | null = null;
function wheelMeshes() {
  if (!wheelGeo) {
    wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 20); wheelGeo.rotateZ(Math.PI / 2);
    hubGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.04, 12); hubGeo.rotateZ(Math.PI / 2);
    const grad = getBrasilToonGradientMap();
    tireMat = new THREE.MeshToonMaterial({ color: 0x202026, gradientMap: grad });
    hubMat = new THREE.MeshToonMaterial({ color: 0xe2e4ec, gradientMap: grad });
    applyWorldCurvatureToMaterial(tireMat); applyWorldCurvatureToMaterial(hubMat);
  }
  return { wheelGeo: wheelGeo!, hubGeo: hubGeo!, tireMat: tireMat!, hubMat: hubMat! };
}
function addWheel(g: THREE.Group, out: THREE.Object3D[], x: number, y: number, z: number, rad: number, wide = 0.26) {
  const m = wheelMeshes();
  const w = new THREE.Group();
  const tire = new THREE.Mesh(m.wheelGeo, m.tireMat); tire.scale.set(wide, rad, rad);
  attachBrasilCartoonHull(tire, true, 'prop');
  const hub = new THREE.Mesh(m.hubGeo, m.hubMat); hub.scale.set(wide, rad, rad);
  // raios para ver o giro
  const spoke = new THREE.Mesh(RB_SMALL, m.hubMat); spoke.scale.set(wide * 1.1, rad * 1.2, rad * 0.12);
  w.add(tire, hub, spoke);
  w.position.set(x, y, z);
  g.add(w); out.push(w);
}
const light = (b: Batch, c: number, x: number, y: number, z: number, w = 0.3, h = 0.16) => b.box('glow', c, x, y, z, w, h, 0.06);

interface CarSpec { len: number; wid: number; bodyH: number; cabH: number; cabLen: number; cabZ: number; wr: number; lift?: number; }
const CAR: Record<string, CarSpec> = {
  hatch: { len: 3.7, wid: 1.7, bodyH: 0.78, cabH: 0.62, cabLen: 0.58, cabZ: 0.12, wr: 0.32 },
  sedan: { len: 4.4, wid: 1.78, bodyH: 0.74, cabH: 0.6, cabLen: 0.5, cabZ: 0.05, wr: 0.34 },
  suv: { len: 4.5, wid: 1.92, bodyH: 1.0, cabH: 0.72, cabLen: 0.7, cabZ: 0.18, wr: 0.42, lift: 0.1 },
  taxi: { len: 4.4, wid: 1.78, bodyH: 0.74, cabH: 0.6, cabLen: 0.5, cabZ: 0.05, wr: 0.34 },
  beetle: { len: 4.0, wid: 1.6, bodyH: 0.8, cabH: 0.62, cabLen: 0.5, cabZ: 0.1, wr: 0.3 },
};
export function buildCar(type: string, color: number): Built {
  const sp = CAR[type] ?? CAR.hatch;
  const b = new Batch();
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const y0 = sp.wr * 0.8 + (sp.lift ?? 0);
  b.add('solid', RB, color, { x: 0, y: y0 + sp.bodyH / 2, z: 0, sx: sp.wid, sy: sp.bodyH, sz: sp.len });
  const cabL = sp.len * sp.cabLen;
  b.add('solid', RB, shade(color, 1.06), { x: 0, y: y0 + sp.bodyH + sp.cabH / 2 - 0.05, z: sp.len * sp.cabZ, sx: sp.wid * 0.9, sy: sp.cabH, sz: cabL });
  // vidros (parabrisa, traseiro, laterais)
  const gy = y0 + sp.bodyH + sp.cabH * 0.5 - 0.03;
  const cz = sp.len * sp.cabZ;
  b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: gy, z: cz - cabL / 2 + 0.02, sx: sp.wid * 0.74, sy: sp.cabH * 0.70, sz: 0.08, rx: -0.42 });
  b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: gy, z: cz + cabL / 2 - 0.02, sx: sp.wid * 0.70, sy: sp.cabH * 0.66, sz: 0.08, rx: 0.42 });
  for (const s of [-1, 1]) b.add('glass', RB_SMALL, 0x2a4660, { x: s * (sp.wid * 0.45 + 0.01), y: gy, z: cz, sx: 0.06, sy: sp.cabH * 0.64, sz: cabL * 0.80 });
  // faixa lateral, maçanetas, retrovisores conectados à porta, faróis/lanternas
  for (const s of [-1, 1]) {
    b.box('solid', shade(color, 0.7), s * (sp.wid / 2 + 0.005), y0 + 0.08, 0, 0.03, 0.16, sp.len * 0.9);
    b.box('solid', 0xe8e8ee, s * (sp.wid / 2 + 0.025), y0 + sp.bodyH * 0.72, sp.len * 0.1, 0.05, 0.05, 0.22);
    b.box('solid', 0x2a2a30, s * (sp.wid * 0.46), y0 + sp.bodyH + 0.06, cz - cabL / 2 + 0.14, 0.14, 0.06, 0.08);
    b.add('solid', RB_SMALL, color, { x: s * (sp.wid * 0.48 + 0.08), y: y0 + sp.bodyH + 0.11, z: cz - cabL / 2 + 0.14, sx: 0.12, sy: 0.11, sz: 0.18 });
    light(b, 0xfff2c0, s * sp.wid * 0.34, y0 + sp.bodyH * 0.60, -sp.len / 2 - 0.005, 0.36, 0.20);
    light(b, 0xff2a2a, s * sp.wid * 0.36, y0 + sp.bodyH * 0.64, sp.len / 2 + 0.005, 0.36, 0.14);
  }
  b.box('solid', 0x2a2a30, 0, y0 - 0.02, -sp.len / 2 - 0.03, sp.wid * 0.96, 0.22, 0.14);
  b.box('solid', 0x2a2a30, 0, y0 - 0.02, sp.len / 2 + 0.03, sp.wid * 0.96, 0.22, 0.14);
  b.box('solid', 0x1a1a1e, 0, y0 + 0.26, -sp.len / 2 - 0.02, sp.wid * 0.4, 0.2, 0.05);
  b.box('solid', 0xf5f5f0, 0, y0 + 0.10, sp.len / 2 + 0.08, 0.5, 0.18, 0.03);
  if (type === 'taxi') {
    b.box('solid', 0x1a1a1a, 0, y0 + sp.bodyH + sp.cabH - 0.08, cz, 0.72, 0.22, 0.28);
    b.box('glow', 0xfff6c0, 0, y0 + sp.bodyH + sp.cabH - 0.02, cz, 0.56, 0.11, 0.30);
    b.box('solid', 0x1a1a1a, 0, y0 + sp.bodyH * 0.55, 0, sp.wid + 0.02, 0.1, 0.9); // faixa xadrez simplificada
  }
  if (type === 'beetle') {
    b.sph('solid', color, 0, y0 + sp.bodyH + 0.12, cz, sp.wid * 0.5, sp.cabH * 0.9, cabL * 0.55);
    for (const s of [-1, 1]) b.sph('solid', shade(color, 1.05), s * sp.wid * 0.42, y0 + 0.4, -sp.len * 0.33, 0.3, 0.38, 0.55);
  }
  g.add(b.build(true));
  const wx = sp.wid / 2 + 0.02;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(g, wheels, sx * wx, sp.wr, sz * sp.len * 0.32, sp.wr, 0.26);
  return { group: g, wheels, legs: [], parts: {} };
}

export function buildBox(type: 'van' | 'bus' | 'delivery' | 'kombi' | 'truck', color: number): Built {
  const b = new Batch(); const g = new THREE.Group(); const wheels: THREE.Object3D[] = [];
  let len = 4.9, wid = 1.95, h = 1.7, wr = 0.36;
  if (type === 'bus') { len = 10.4; wid = 2.55; h = 2.7; wr = 0.5; }
  if (type === 'delivery') { len = 6.2; wid = 2.1; h = 2.3; wr = 0.4; }
  if (type === 'truck') { len = 8.2; wid = 2.4; h = 2.6; wr = 0.5; }
  const y0 = wr * 0.8;
  if (type === 'truck') {
    b.add('solid', RB, color, { x: 0, y: y0 + 1.05, z: -len * 0.34, sx: wid * 0.96, sy: 1.9, sz: 2.35 });
    b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: y0 + 1.48, z: -len * 0.34 - 1.15, sx: wid * 0.8, sy: 0.78, sz: 0.06 });
    b.add('solid', RB, 0xe8e0d0, { x: 0, y: y0 + 1.56, z: len * 0.17, sx: wid, sy: 2.38, sz: len * 0.62 });
    for (let i = 0; i < 6; i++) b.box('solid', shade(0xe8e0d0, 0.85), 0, y0 + 0.48, len * 0.17 + (i - 2.5) * 1.0, wid + 0.03, 2.15, 0.05);
    b.box('solid', 0x3a3a40, 0, y0 - 0.02, 0, wid * 0.84, 0.46, len * 0.94);
    for (const s of [-1, 1]) {
      light(b, 0xfff2c0, s * 0.8, y0 + 0.68, -len * 0.34 - 1.17, 0.4, 0.22);
      light(b, 0xff2a2a, s * 0.88, y0 + 0.56, len * 0.48 + 0.01, 0.32, 0.20);
    }
  } else {
    b.add('solid', RB, color, { x: 0, y: y0 + h / 2, z: 0, sx: wid, sy: h, sz: len });
    const two = type === 'kombi' ? 0xf5f0e0 : type === 'bus' ? 0xf5f5f5 : null;
    if (two) b.add('solid', RB, two, { x: 0, y: y0 + h * 0.72, z: 0, sx: wid + 0.02, sy: h * 0.5, sz: len * 0.96 });
    if (type === 'bus') {
      b.box('solid', 0x2a8ae8, 0, y0 + 0.55, 0, wid + 0.03, 0.35, len * 0.98);
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.add('glass', RB_SMALL, 0x2a4660, { x: s * (wid / 2 + 0.015), y: y0 + h * 0.7, z: -len / 2 + 1.4 + i * 1.3, sx: 0.06, sy: 0.9, sz: 1.0 });
      b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: y0 + h * 0.66, z: -len / 2 - 0.01, sx: wid * 0.88, sy: 1.2, sz: 0.06 });
      b.box('glow', 0xffc82a, 0, y0 + h * 0.88, -len / 2 - 0.03, 1.2, 0.28, 0.05);
      b.box('solid', 0x1a1a1a, 0, y0 + h - 0.04, 0, wid * 0.6, 0.22, 1.4);
    } else {
      b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: y0 + h * 0.62, z: -len / 2 + 0.01, sx: wid * 0.84, sy: h * 0.38, sz: 0.06, rx: -0.18 });
      for (const s of [-1, 1]) b.add('glass', RB_SMALL, 0x2a4660, { x: s * (wid / 2 + 0.015), y: y0 + h * 0.64, z: -len * 0.2, sx: 0.06, sy: h * 0.3, sz: len * 0.28 });
    }
    for (const s of [-1, 1]) { light(b, 0xfff2c0, s * wid * 0.34, y0 + h * 0.22, -len / 2 - 0.02, 0.34, 0.2); light(b, 0xff2a2a, s * wid * 0.36, y0 + h * 0.25, len / 2 + 0.02, 0.3, 0.2); }
    b.box('solid', 0x2a2a30, 0, y0 - 0.02, -len / 2 - 0.04, wid * 0.96, 0.22, 0.14);
  }
  g.add(b.build(true));
  const n = type === 'bus' ? [-0.32, 0.28] : type === 'truck' ? [-0.34, 0.2, 0.36] : [-0.3, 0.3];
  for (const sx of [-1, 1]) for (const zz of n) addWheel(g, wheels, sx * (wid / 2 + 0.02), wr, zz * len, wr, 0.3);
  return { group: g, wheels, legs: [], parts: {} };
}

export function buildPickup(wood: boolean, color: number): Built {
  const b = new Batch(); const g = new THREE.Group(); const wheels: THREE.Object3D[] = [];
  const wr = 0.42, y0 = wr * 0.8 + 0.12, wid = 1.9, len = 5.0;
  b.add('solid', RB, color, { x: 0, y: y0 + 0.45, z: -len * 0.12, sx: wid, sy: 0.9, sz: len * 0.7 });
  b.add('solid', RB, shade(color, 1.05), { x: 0, y: y0 + 1.15, z: -len * 0.18, sx: wid * 0.88, sy: 0.7, sz: 1.7 });
  b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: y0 + 1.18, z: -len * 0.18 - 0.87, sx: wid * 0.74, sy: 0.5, sz: 0.06, rx: -0.45 });
  for (const s of [-1, 1]) b.add('glass', RB_SMALL, 0x2a4660, { x: s * (wid * 0.44 + 0.02), y: y0 + 1.18, z: -len * 0.18, sx: 0.06, sy: 0.48, sz: 1.25 });
  // caçamba (madeira se wood)
  const bedCol = wood ? 0x9a6a38 : shade(color, 0.85);
  b.box('solid', shade(bedCol, 0.6), 0, y0 + 0.05, len * 0.27, wid * 0.9, 0.12, len * 0.42);
  for (const s of [-1, 1]) {
    b.box('solid', bedCol, s * wid * 0.46, y0 + 0.1, len * 0.27, 0.1, 0.8, len * 0.42);
    if (wood) for (let i = 0; i < 5; i++) b.box('solid', 0x6a4a28, s * (wid * 0.46 + 0.06), y0 + 0.12, len * 0.27 - 0.8 + i * 0.4, 0.03, 0.74, 0.04);
  }
  b.box('solid', bedCol, 0, y0 + 0.1, len * 0.48, wid * 0.9, 0.8, 0.1);
  b.box('solid', bedCol, 0, y0 + 0.1, len * 0.06, wid * 0.9, 0.8, 0.1);
  if (wood) { b.box('solid', 0xe8c84a, -0.3, y0 + 0.17, len * 0.3, 0.5, 0.5, 0.5); b.box('solid', 0x4a8a4a, 0.35, y0 + 0.17, len * 0.35, 0.6, 0.4, 0.5); } // carga: caixotes
  for (const s of [-1, 1]) { light(b, 0xfff2c0, s * 0.7, y0 + 0.55, -len * 0.47, 0.34, 0.3); light(b, 0xff2a2a, s * 0.8, y0 + 0.55, len * 0.485, 0.26, 0.2); }
  b.box('solid', 0xcfcfd4, 0, y0 + 0.15, -len * 0.48, wid * 0.98, 0.18, 0.16); // para-choque cromado
  b.box('solid', 0x1a1a1e, 0, y0 + 0.5, -len * 0.475, 0.9, 0.35, 0.05);
  g.add(b.build(true));
  for (const sx of [-1, 1]) for (const zz of [-0.3, 0.32]) addWheel(g, wheels, sx * (wid / 2 + 0.02), wr, zz * len, wr, 0.3);
  return { group: g, wheels, legs: [], parts: {} };
}

export function buildTractor(color: number): Built {
  const b = new Batch(); const g = new THREE.Group(); const wheels: THREE.Object3D[] = [];
  // chassi conectando eixo dianteiro ao traseiro
  b.box('solid', 0x2a2a30, 0, 0.52, -0.35, 1.0, 0.34, 2.85);
  // bloco do motor + capô cilíndrico perfeitamente encaixado em y = 1.25
  b.add('solid', RB, color, { x: 0, y: 1.15, z: -0.95, sx: 1.16, sy: 0.92, sz: 1.85 });
  b.cyl('solid', shade(color, 0.84), 0, 1.25, -1.85, 0.42, 0.46, 0.85, 12, Math.PI / 2, 0);
  b.box('solid', 0x2a2a30, 0, 0.88, -2.26, 0.82, 0.74, 0.12);
  // escapamento saindo diretamente do capô
  b.cyl('solid', 0x2a2a30, 0.38, 1.45, -1.35, 0.065, 0.075, 0.95, 8);
  // cabine e teto apoiados sem fresta
  b.add('solid', RB, 0xe8e8ee, { x: 0, y: 1.82, z: 0.38, sx: 1.36, sy: 1.56, sz: 1.48 });
  b.add('glass', RB_SMALL, 0x2a4660, { x: 0, y: 1.96, z: 0.38, sx: 1.40, sy: 0.88, sz: 1.28 });
  b.box('solid', color, 0, 2.58, 0.38, 1.52, 0.14, 1.68);
  b.box('glow', 0xfff2c0, 0.44, 1.08, -2.33, 0.24, 0.20, 0.05);
  b.box('glow', 0xfff2c0, -0.44, 1.08, -2.33, 0.24, 0.20, 0.05);
  g.add(b.build(true));
  for (const sx of [-1, 1]) { addWheel(g, wheels, sx * 0.95, 0.95, 0.5, 0.95, 0.5); addWheel(g, wheels, sx * 0.8, 0.5, -1.7, 0.5, 0.3); }
  return { group: g, wheels, legs: [], parts: {} };
}

export function buildCart(): Built {
  const b = new Batch(); const g = new THREE.Group(); const wheels: THREE.Object3D[] = []; const legs: THREE.Object3D[] = [];
  // carroça assentada sobre eixo das rodas (rad = 0.62)
  b.box('solid', 0x9a6a38, 0, 0.66, 1.1, 1.7, 0.14, 2.5);
  for (const s of [-1, 1]) b.box('solid', 0x7a4a24, s * 0.84, 0.78, 1.1, 0.08, 0.76, 2.5);
  b.box('solid', 0x7a4a24, 0, 0.78, 2.34, 1.7, 0.76, 0.08);
  b.box('solid', 0xe8c84a, -0.35, 0.80, 1.25, 0.7, 0.58, 0.7);
  b.box('solid', 0x4a9a4a, 0.38, 0.80, 1.65, 0.62, 0.50, 0.62);
  // travessa e varais horizontais centrados em y = 0.85 ligando carroça ao arreio do burro
  b.box('solid', 0x6a4a28, 0, 0.78, -0.18, 1.0, 0.12, 0.10);
  for (const s of [-1, 1]) {
    b.cyl('solid', 0x6a4a28, s * 0.42, 0.85, -1.25, 0.045, 0.045, 2.35, 6, Math.PI / 2, 0);
  }
  // burro com arreio, pescoço, cabeça e cauda conectados
  const fur = 0x8a7a68;
  b.box('solid', 0x4a2e18, 0, 0.78, -2.32, 0.88, 0.16, 0.14);
  b.add('solid', RB, fur, { x: 0, y: 1.04, z: -2.30, sx: 0.72, sy: 0.68, sz: 1.42 });
  b.add('solid', RB, fur, { x: 0, y: 1.32, z: -2.92, sx: 0.34, sy: 0.48, sz: 0.36, rx: 0.38 });
  b.add('solid', RB, fur, { x: 0, y: 1.54, z: -3.22, sx: 0.36, sy: 0.38, sz: 0.58, rx: 0.35 });
  b.add('solid', RB_SMALL, 0xf0e6d6, { x: 0, y: 1.46, z: -3.50, sx: 0.28, sy: 0.24, sz: 0.22, rx: 0.35 });
  for (const s of [-1, 1]) b.cone('solid', fur, s * 0.12, 1.66, -3.10, 0.07, 0.42, 6);
  b.cyl('solid', shade(fur, 0.72), 0, 0.72, -1.52, 0.03, 0.04, 0.44, 5, -0.35, 0);
  g.add(b.build(true));
  for (const sx of [-1, 1]) addWheel(g, wheels, sx * 0.95, 0.62, 1.15, 0.62, 0.1);
  const donkeyLegMat = new THREE.MeshToonMaterial({ color: fur, gradientMap: getBrasilToonGradientMap() });
  applyWorldCurvatureToMaterial(donkeyLegMat);
  const donkeyLegGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.84, 6);
  for (const [dx, dz] of [[-0.22, -1.82], [0.22, -1.82], [-0.22, -2.78], [0.22, -2.78]]) {
    const l = new THREE.Group(); l.position.set(dx, 0.80, dz);
    const lm = new THREE.Mesh(donkeyLegGeo, donkeyLegMat);
    attachBrasilCartoonHull(lm, true, 'prop');
    lm.position.y = -0.38; l.add(lm); g.add(l); legs.push(l);
  }
  return { group: g, wheels, legs, parts: {} };
}

export function buildMoto(color: number, bike = false): Built {
  const b = new Batch(); const g = new THREE.Group(); const wheels: THREE.Object3D[] = [];
  if (bike) {
    // quadro completo conectando cubos (y = 0.36) ao selim e guidão
    b.cyl('solid', color, 0, 0.36, 0.48, 0.038, 0.038, 0.70, 6, -0.45, 0);
    b.cyl('solid', color, 0, 0.36, -0.55, 0.038, 0.038, 0.72, 6, 0.28, 0);
    b.cyl('solid', color, 0, 0.88, -0.05, 0.038, 0.038, 0.88, 6, Math.PI / 2, 0);
    b.cyl('solid', color, 0, 0.38, -0.22, 0.038, 0.038, 0.74, 6, -0.82, 0);
    b.box('solid', 0x2a2a30, 0, 0.96, 0.36, 0.16, 0.07, 0.36);
    b.box('solid', 0x2a2a30, 0, 1.02, -0.48, 0.62, 0.05, 0.05);
    // ciclista conectado ao selim e pedais
    b.cyl('solid', 0x2a6ac8, 0, 0.98, 0.26, 0.16, 0.20, 0.58, 8, -0.25, 0);
    b.sph('solid', 0xf0c090, 0, 1.68, 0.15, 0.17);
    b.sph('solid', 0xffd02a, 0, 1.75, 0.14, 0.19, 0.12, 0.19);
    for (const s of [-1, 1]) b.cyl('solid', 0x2a2a30, s * 0.12, 0.42, 0.20, 0.065, 0.07, 0.58, 6, 0.35, 0);
    g.add(b.build(true));
    for (const z of [-0.65, 0.65]) addWheel(g, wheels, 0, 0.36, z, 0.36, 0.05);
    return { group: g, wheels, legs: [], parts: {} };
  }
  b.add('solid', RB, color, { x: 0, y: 0.76, z: -0.14, sx: 0.42, sy: 0.42, sz: 0.96 });
  b.add('solid', RB, shade(color, 0.72), { x: 0, y: 0.52, z: 0.12, sx: 0.36, sy: 0.34, sz: 0.58 });
  b.box('solid', 0x1a1a1e, 0, 0.88, 0.42, 0.36, 0.12, 0.84);
  // garfo dianteiro ligando cubo dianteiro ao guidão
  b.cyl('solid', 0xcfcfd4, 0, 0.36, -0.68, 0.045, 0.045, 0.80, 6, 0.26, 0);
  b.box('solid', 0x1a1a1e, 0, 1.10, -0.58, 0.72, 0.06, 0.06);
  b.box('glow', 0xfff2c0, 0, 0.90, -0.72, 0.22, 0.20, 0.08);
  b.box('solid', 0xcfcfd4, 0.20, 0.36, 0.55, 0.11, 0.11, 0.65);
  // piloto conectado ao banco e mochila encostada nas costas
  b.cyl('solid', 0x1a8a3a, 0, 0.96, 0.32, 0.18, 0.22, 0.62, 8, -0.18, 0);
  b.sph('solid', 0xf0c090, 0, 1.72, 0.24, 0.17);
  b.sph('solid', 0xe8442e, 0, 1.77, 0.24, 0.22, 0.17, 0.22);
  b.box('solid', 0xffc82a, 0, 1.00, 0.72, 0.42, 0.44, 0.38);
  g.add(b.build(true));
  for (const z of [-0.78, 0.80]) addWheel(g, wheels, 0, 0.36, z, 0.36, 0.12);
  return { group: g, wheels, legs: [], parts: {} };
}

/* ---------------------------- ANIMAIS (patas animadas) ---------------------------- */
interface CritterSpec { body: [number, number, number]; col: number; belly?: number; head: number; legLen: number; legs: number; neck?: number; ears?: number; snout?: number; spots?: number; horns?: boolean; scale?: number; }
const CRIT: Record<string, CritterSpec> = {
  capybara: { body: [0.55, 0.5, 1.1], col: 0x8a5a32, head: 0.3, legLen: 0.32, legs: 4, snout: 0.25, ears: 0.06 },
  tatu: { body: [0.38, 0.3, 0.8], col: 0x8a8a90, head: 0.16, legLen: 0.2, legs: 4, snout: 0.2, ears: 0.06, spots: 0x6a6a72 },
  ema: { body: [0.5, 0.6, 0.9], col: 0x8a8070, head: 0.16, legLen: 1.0, legs: 2, neck: 0.88 },
  cow: { body: [0.7, 0.8, 1.5], col: 0xf2eee6, head: 0.3, legLen: 0.6, legs: 4, snout: 0.25, spots: 0x2a2a2a, horns: true, ears: 0.1 },
  horse: { body: [0.6, 0.8, 1.7], col: 0x7a4a2a, head: 0.28, legLen: 1.0, legs: 4, neck: 0.72, snout: 0.35, ears: 0.07 },
  dog: { body: [0.3, 0.3, 0.7], col: 0xd9923a, head: 0.2, legLen: 0.3, legs: 4, snout: 0.15, ears: 0.1 },
  ox: { body: [0.8, 0.9, 1.7], col: 0xe6dccb, head: 0.32, legLen: 0.7, legs: 4, snout: 0.28, horns: true, ears: 0.12 },
  surfer: { body: [0.3, 0.68, 0.3], col: 0x2a8ae8, head: 0.2, legLen: 0.78, legs: 2 },
};
export function buildCritter(type: string): Built {
  const sp = CRIT[type] ?? CRIT.dog;
  const b = new Batch(); const g = new THREE.Group(); const legs: THREE.Object3D[] = [];
  const [bw, bh, bl] = sp.body;
  const by = sp.legLen + bh / 2;
  if (type === 'surfer') {
    // surfista com bermuda, torso, cabeça, prancha debaixo do braço e pernas encostando em y = 0
    b.add('solid', RB, 0x2a8ae8, { x: 0, y: 0.84, z: 0, sx: 0.46, sy: 0.28, sz: 0.30 });
    b.add('solid', RB, 0xe84a8a, { x: 0, y: 1.20, z: 0, sx: 0.48, sy: 0.56, sz: 0.28 });
    b.sph('solid', 0xf0c090, 0, 1.66, 0, 0.20);
    b.sph('solid', 0x2a2a2a, 0, 1.73, 0, 0.21, 0.14, 0.21);
    b.add('solid', RB, 0xffc82a, { x: 0.38, y: 1.12, z: 0, sx: 0.12, sy: 1.65, sz: 0.46 }); // prancha acima do chão (0.30..1.94)
    b.cone('solid', 0xffc82a, 0.38, 1.92, 0, 0.22, 0.36, 8);
    g.add(b.build(true));
    const skinMat = new THREE.MeshToonMaterial({ color: 0xf0c090, gradientMap: getBrasilToonGradientMap() });
    applyWorldCurvatureToMaterial(skinMat);
    const legGeo = new THREE.CylinderGeometry(0.085, 0.07, sp.legLen + 0.06, 8);
    for (const sx of [-1, 1]) {
      const lg = new THREE.Group();
      lg.position.set(sx * 0.14, sp.legLen, 0);
      const m = new THREE.Mesh(legGeo, skinMat);
      m.position.y = -sp.legLen / 2 + 0.03; // pé exatamente em y = 0
      attachBrasilCartoonHull(m, true, 'prop');
      lg.add(m); g.add(lg); legs.push(lg);
    }
  } else {
    b.add('solid', RB, sp.col, { x: 0, y: by, z: 0, sx: bw * 2, sy: bh, sz: bl });
    if (sp.spots) for (let i = 0; i < 3; i++) b.sph('solid', sp.spots, (i - 1) * bw * 0.55, by + bh * 0.22, (i - 1) * bl * 0.24, bw * 0.52, bh * 0.34, bl * 0.12);
    const neckH = sp.neck ?? 0;
    let hy: number;
    let hz: number;
    if (neckH > 0) {
      const neckRx = -0.30;
      const neckBaseY = by + bh * 0.15;
      const neckBaseZ = -bl * 0.42;
      const neckCenterZ = neckBaseZ + (neckH * 0.5) * Math.sin(neckRx);
      const neckTopY = neckBaseY + neckH * Math.cos(neckRx);
      const neckTopZ = neckBaseZ + neckH * Math.sin(neckRx);
      b.cyl('solid', sp.col, 0, neckBaseY, neckCenterZ, 0.10, 0.17, neckH, 8, neckRx, 0);
      hy = neckTopY + sp.head * 0.22;
      hz = neckTopZ - sp.head * 0.42;
    } else {
      hy = by + bh * 0.18;
      hz = -bl * 0.5 - sp.head * 0.46;
    }
    b.add('solid', RB, shade(sp.col, 1.05), { x: 0, y: hy, z: hz, sx: sp.head * 1.5, sy: sp.head * 1.4, sz: sp.head * 1.9 });
    if (sp.snout) {
      b.add('solid', RB, shade(sp.col, 0.85), {
        x: 0, y: hy - sp.head * 0.14, z: hz - sp.head * 0.85 - sp.snout * 0.35,
        sx: sp.head, sy: sp.head * 0.78, sz: sp.snout * 1.35,
      });
    }
    for (const s of [-1, 1]) {
      b.sph('glow', 0x101010, s * sp.head * 0.62, hy + sp.head * 0.18, hz - sp.head * 0.45, sp.head * 0.13);
      if (sp.ears) b.cone('solid', shade(sp.col, 0.8), s * sp.head * 0.55, hy + sp.head * 0.55, hz + sp.head * 0.1, sp.ears, sp.ears * 2.4, 6);
      if (sp.horns) b.cone('solid', 0xf2e6c0, s * sp.head * 0.66, hy + sp.head * 0.52, hz + sp.head * 0.05, 0.06, 0.38, 6);
    }
    // cauda ancorada diretamente na garupa sem fresta
    if (type === 'ema') {
      b.sph('solid', shade(sp.col, 0.82), 0, by + 0.04, bl * 0.50, 0.26, 0.22, 0.28);
    } else {
      const tailH = Math.min(0.46, bh * 0.72);
      const tailRx = -0.58;
      const tailTopY = by + bh * 0.16;
      const tailBaseY = Math.max(0.06, tailTopY - tailH * Math.cos(tailRx));
      const tailCenterZ = bl * 0.48 + (tailH * 0.5) * Math.sin(-tailRx);
      b.cyl('solid', shade(sp.col, 0.78), 0, tailBaseY, tailCenterZ, 0.038, 0.025, tailH, 5, tailRx, 0);
    }
    g.add(b.build(true));
    const lm = new THREE.MeshToonMaterial({ color: shade(sp.col, 0.78), gradientMap: getBrasilToonGradientMap() }); applyWorldCurvatureToMaterial(lm);
    const legGeo = new THREE.CylinderGeometry(0.072, 0.054, sp.legLen + 0.08, 6);
    const n = sp.legs;
    for (let i = 0; i < n; i++) {
      const lg = new THREE.Group();
      const x = n === 2 ? (i ? 0.18 : -0.18) : (i % 2 ? bw * 0.72 : -bw * 0.72);
      const z = n === 2 ? 0 : (i < 2 ? -bl * 0.32 : bl * 0.32);
      lg.position.set(x, sp.legLen, z);
      const m = new THREE.Mesh(legGeo, lm);
      m.position.y = -sp.legLen / 2 + 0.04; // pés exatamente em y = 0, topo conectado ao tronco
      attachBrasilCartoonHull(m, true, 'prop');
      lg.add(m); g.add(lg); legs.push(lg);
    }
  }
  return { group: g, wheels: [], legs, parts: {} };
}

/* ---------------------------- OBSTÁCULOS ESTÁTICOS ---------------------------- */
export function buildStatic(kind: string, r: Rng): { group: THREE.Group; hw: number; hd: number; h: number } {
  const b = new Batch();
  let hw = 0.8, hd = 0.8, h = 0.8;
  switch (kind) {
    case 'cone':
      b.box('solid', 0x2a2a30, 0, 0, 0, 0.72, 0.08, 0.72);
      b.cone('solid', 0xff6a1a, 0, 0.07, 0, 0.30, 0.75, 14);
      b.cyl('solid', 0xffffff, 0, 0.34, 0, 0.14, 0.20, 0.16, 14);
      hw = 0.40; hd = 0.40; h = 0.82; break;
    case 'barrier':
      b.box('solid', 0xb8b8c0, 0, 0, 0, 1.32, 0.22, 2.94);
      b.add('solid', RB, 0xd4d4d8, { x: 0, y: 0.55, z: 0, sx: 1.15, sy: 1.10, sz: 2.90 });
      b.box('solid', 0xe8442e, 0, 0.68, 0, 1.18, 0.18, 2.86);
      b.box('solid', 0xffffff, 0, 0.86, 0, 1.18, 0.18, 2.86);
      hw = 0.68; hd = 1.48; h = 1.10; break;
    case 'cavalete':
      // A-frame com 4 pernas encostando exatamente em y = 0 e encontrando no topo em y = 0.93
      for (const s of [-1, 1]) {
        b.cyl('solid', 0x2a2a30, s * 0.82, 0, -0.12, 0.04, 0.045, 0.96, 6, 0.26, 0);
        b.cyl('solid', 0x2a2a30, s * 0.82, 0, 0.12, 0.04, 0.045, 0.96, 6, -0.26, 0);
      }
      b.box('solid', 0xffffff, 0, 0.62, 0, 2.0, 0.26, 0.08);
      b.box('solid', 0xe8442e, 0, 0.62, 0, 0.38, 0.26, 0.095);
      b.box('solid', 0xe8442e, 0.72, 0.62, 0, 0.38, 0.26, 0.095);
      b.box('solid', 0xe8442e, -0.72, 0.62, 0, 0.38, 0.26, 0.095);
      b.box('solid', 0xffffff, 0, 0.28, 0, 1.96, 0.20, 0.08);
      hw = 1.05; hd = 0.35; h = 0.94; break;
    case 'rock':
      b.blob('solid', 0x8a8a84, 0, 0.42, 0, 0.88, 0.68, Math.floor(r() * 9));
      b.blob('solid', 0x9a9a92, 0.48, 0.26, 0.26, 0.50, 0.65, 3);
      b.sph('leaf', 0x4a9a3a, -0.18, 0.84, 0, 0.34, 0.11, 0.28);
      hw = 0.92; hd = 0.82; h = 0.95; break;
    case 'log':
      // tronco caído perfeitamente colado no chão (base em y = 0, centro em y = 0.44)
      b.cyl('solid', 0x6a4a2e, 0, 0.44, 0, 0.43, 0.45, 3.8, 12, 0, Math.PI / 2);
      b.cyl('solid', 0xc8a070, -1.91, 0.44, 0, 0.39, 0.39, 0.04, 12, 0, Math.PI / 2);
      b.cyl('solid', 0xc8a070, 1.91, 0.44, 0, 0.41, 0.41, 0.04, 12, 0, Math.PI / 2);
      b.cyl('solid', 0x9a7248, -1.93, 0.44, 0, 0.16, 0.16, 0.02, 10, 0, Math.PI / 2);
      b.cyl('solid', 0x9a7248, 1.93, 0.44, 0, 0.16, 0.16, 0.02, 10, 0, Math.PI / 2);
      // musgo/folhinhas encostadas diretamente no topo do tronco (sem galhos voando)
      b.blob('leaf', 0x3f9a45, -0.95, 0.84, 0.04, 0.36, 0.36, 1);
      b.blob('leaf', 0x4aaa4a, 0.85, 0.84, -0.04, 0.34, 0.35, 2);
      hw = 1.95; hd = 0.55; h = 0.90; break;
    case 'branch':
      // galho caído descansando no chão em y = 0.22 com folhagem colada
      b.cyl('solid', 0x5a3e28, 0, 0.20, 0, 0.14, 0.20, 3.2, 8, 0, Math.PI / 2);
      b.add('solid', RB_SMALL, 0x5a3e28, { x: 0.72, y: 0.22, z: 0.20, sx: 1.05, sy: 0.18, sz: 0.18, ry: -0.45 });
      b.add('solid', RB_SMALL, 0x5a3e28, { x: -0.72, y: 0.20, z: -0.18, sx: 0.92, sy: 0.15, sz: 0.15, ry: 0.42 });
      b.blob('leaf', 0x3fa04a, -1.12, 0.36, -0.06, 0.42, 0.52, 4);
      b.blob('leaf', 0x4aaa52, 0.92, 0.38, 0.18, 0.40, 0.52, 5);
      b.blob('leaf', 0x358c3e, 0.05, 0.34, -0.04, 0.34, 0.46, 2);
      hw = 1.65; hd = 0.45; h = 0.65; break;
    case 'root':
      // 3 raízes grossas arqueadas saindo e mergulhando na terra (pontas enterradas, zero partes flutuando)
      for (let i = -1; i <= 1; i++) {
        const cx = i * 0.85;
        const cz = i === 0 ? 0.08 : -0.08;
        b.add('solid', RB, 0x6a4a30, { x: cx - 0.38, y: 0.14, z: cz, sx: 0.84, sy: 0.24, sz: 0.26, rz: 0.28, ry: i * 0.12 });
        b.add('solid', RB, 0x6a4a30, { x: cx + 0.38, y: 0.14, z: cz, sx: 0.84, sy: 0.22, sz: 0.24, rz: -0.28, ry: i * 0.12 });
        b.sph('solid', 0x5c3e26, cx, 0.24, cz, 0.21, 0.17, 0.21);
        b.disc('solid', 0x4a321e, cx, 0.015, cz, 0.52, 0.45, 12);
      }
      hw = 1.60; hd = 0.55; h = 0.52; break;
    case 'hole':
      b.disc('solid', 0x8a6a48, 0, 0.010, 0, 1.38, 0.72, 20);
      b.disc('solid', 0x2a1a10, 0, 0.018, 0, 1.12, 0.70, 20);
      b.disc('solid', 0x120a05, 0, 0.024, 0, 0.86, 0.66, 20);
      hw = 0.95; hd = 0.70; h = 0.15; break;
    case 'puddle':
      b.disc('glass', 0x6aa0c4, 0, 0.025, 0, 1.65, 0.72, 24);
      b.disc('glass', 0xb8e0f6, -0.28, 0.032, -0.18, 0.78, 0.52, 20);
      hw = 1.50; hd = 1.05; h = 0.05; break;
    case 'mud':
      b.disc('solid', 0x4a2e18, 0, 0.024, 0, 1.95, 0.72, 24);
      b.disc('glass', 0x6a4424, 0.18, 0.032, 0.08, 1.25, 0.60, 20);
      hw = 1.70; hd = 1.20; h = 0.05; break;
    case 'cactus':
      // cacto com tronco, braços horizontais, cotovelos esféricos e verticais 100% conectados
      b.cyl('solid', 0x3f8a4a, 0, 0, 0, 0.28, 0.34, 2.70, 10);
      b.sph('solid', 0x3f8a4a, 0, 2.70, 0, 0.28);
      // braço direito conectado ao tronco e ao cotovelo
      b.cyl('solid', 0x3f8a4a, 0.50, 1.35, 0, 0.19, 0.19, 0.74, 8, 0, Math.PI / 2);
      b.sph('solid', 0x3f8a4a, 0.85, 1.35, 0, 0.20);
      b.cyl('solid', 0x3f8a4a, 0.85, 1.35, 0, 0.18, 0.20, 0.95, 8);
      b.sph('solid', 0x3f8a4a, 0.85, 2.30, 0, 0.18);
      // braço esquerdo conectado ao tronco e ao cotovelo
      b.cyl('solid', 0x3f8a4a, -0.46, 1.65, 0, 0.18, 0.18, 0.68, 8, 0, -Math.PI / 2);
      b.sph('solid', 0x3f8a4a, -0.78, 1.65, 0, 0.185);
      b.cyl('solid', 0x3f8a4a, -0.78, 1.65, 0, 0.17, 0.18, 0.80, 8);
      b.sph('solid', 0x3f8a4a, -0.78, 2.45, 0, 0.17);
      b.sph('glow', 0xff5a8a, 0, 3.00, 0, 0.12);
      hw = 0.55; hd = 0.55; h = 3.10; break;
    case 'hay':
      // fardo cilíndrico horizontal com raio 0.78 perfeitamente assentado em y = 0 (centro em y = 0.78)
      b.cyl('solid', 0xe0c050, 0, 0.78, 0, 0.78, 0.78, 1.16, 18, Math.PI / 2, 0);
      b.cyl('solid', 0xc8a63a, 0, 0.78, 0, 0.58, 0.58, 1.18, 18, Math.PI / 2, 0);
      b.cyl('solid', 0xb08e2c, 0, 0.78, 0, 0.34, 0.34, 1.19, 14, Math.PI / 2, 0);
      b.cyl('solid', 0x8a5e2a, 0, 0.78, -0.34, 0.795, 0.795, 0.06, 18, Math.PI / 2, 0);
      b.cyl('solid', 0x8a5e2a, 0, 0.78, 0.34, 0.795, 0.795, 0.06, 18, Math.PI / 2, 0);
      hw = 0.82; hd = 0.62; h = 1.56; break;
    case 'crate':
      b.box('solid', 0xb8864a, 0, 0, 0, 1.12, 1.05, 1.12);
      b.box('solid', 0x8a5a2a, 0, 0, 0, 1.16, 0.12, 1.16);
      b.box('solid', 0x8a5a2a, 0, 0.47, 0, 1.16, 0.11, 1.16);
      b.box('solid', 0x8a5a2a, 0, 0.93, 0, 1.16, 0.12, 1.16);
      hw = 0.62; hd = 0.62; h = 1.05; break;
    case 'stonepile':
      b.blob('solid', 0x9a9486, 0, 0.36, 0, 0.85, 0.56, 2);
      b.blob('solid', 0xb0a896, 0.38, 0.62, 0.16, 0.44, 0.58, 5);
      b.blob('solid', 0x868074, -0.42, 0.24, -0.18, 0.46, 0.55, 1);
      hw = 0.92; hd = 0.78; h = 0.90; break;
    case 'sandbump':
      b.blob('solid', 0xf6eed6, 0, 0.10, 0, 1.75, 0.28, 1);
      b.blob('solid', 0xe8d9b5, 0.25, 0.06, 0.15, 1.35, 0.24, 3);
      hw = 1.45; hd = 1.15; h = 0.55; break;
    case 'buoys':
      b.cyl('solid', 0x2a2a30, 0, 0, 0, 0.30, 0.34, 0.10, 14);
      b.sph('solid', 0xff5a1a, 0, 0.38, 0, 0.36);
      b.cyl('solid', 0xffffff, 0, 0.33, 0, 0.37, 0.37, 0.10, 14);
      b.cyl('solid', 0xff5a1a, 0, 0.70, 0, 0.08, 0.10, 0.10, 8);
      hw = 0.42; hd = 0.42; h = 0.76; break;
    case 'bush_trail':
      // Arbusto/mato rasteiro de selva atravessável na estrada da Amazônia (suja tela de folhas + lagarto na câmera!)
      b.blob('leaf', 0x1e7d32, 0, 0.64, 0, 1.02, 0.62, 2);
      b.blob('leaf', 0x329c42, -0.72, 0.54, 0.22, 0.72, 0.58, 5);
      b.blob('leaf', 0x48b64a, 0.74, 0.56, -0.18, 0.75, 0.58, 7);
      b.blob('leaf', 0x278c38, 0.12, 0.84, 0.06, 0.62, 0.56, 3);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.quad('leaf', i % 2 ? 0x3ea844 : 0x248234, Math.cos(a) * 0.78, 0.62, Math.sin(a) * 0.62, 0.56, 0.84, -a + Math.PI / 2, -0.50);
      }
      b.sph('glow', 0xffd02a, -0.32, 0.84, 0.28, 0.10);
      b.sph('glow', 0xff4a6a, 0.42, 0.78, -0.22, 0.10);
      hw = 1.25; hd = 0.95; h = 0.95; break;
    default:
      b.box('solid', 0x888888, 0, 0, 0, 1, 1, 1);
  }
  return { group: b.build(true), hw, hd, h };
}

/* ---------------------------- DECORAÇÃO NA PISTA (sem colisão) ---------------------------- */
export function buildArch(mapId: string): THREE.Group {
  const b = new Batch();
  const W = 6.4;
  const colors: Record<string, [number, number]> = {
    amazonia: [0x5a3e28, 0x3f9a45], sertao: [0x8a6a3e, 0xc8a070], saopaulo: [0x7a7a84, 0xe8442e], pantanal: [0x7a5a38, 0x9a7a4a],
    lencois: [0xd8c8a0, 0x6a9ad0], cerrado: [0xb8764a, 0x6a8a3a], minas: [0xcfc6b0, 0xa04a2e], floripa: [0xf2ead8, 0x2a9ad8], pampa: [0x8a5a2e, 0xc8a063],
  };
  const [post, beam] = colors[mapId] ?? [0x888888, 0x666666];
  if (mapId === 'saopaulo') {
    // passarela de pedestres sólida com pilares, capitéis, piso, guarda-corpos e placa azul presa à frente
    for (const s of [-1, 1]) {
      b.box('solid', post, s * W, 0, 0, 0.75, 5.9, 0.9);
      b.box('solid', 0x2a2a32, s * W, 5.35, 0, 1.0, 0.22, 2.8);
    }
    b.box('solid', 0xcfd3da, 0, 5.50, 0, W * 2 + 1.0, 0.36, 2.5);
    b.box('solid', beam, 0, 5.84, -1.18, W * 2 + 0.8, 1.0, 0.12);
    b.box('solid', beam, 0, 5.84, 1.18, W * 2 + 0.8, 1.0, 0.12);
    b.box('solid', 0x2a8ae8, 0, 5.95, 1.26, W * 1.15, 0.85, 0.10);
    b.box('glow', 0xffffff, 0, 6.12, 1.32, W * 1.0, 0.48, 0.02);
  } else if (mapId === 'minas') {
    // arco de pedra colonial contínuo apoiado exatamente sobre os dois pilares em y = 5.5
    for (const s of [-1, 1]) {
      b.box('solid', post, s * W, 0, 0, 1.1, 5.5, 1.7);
      b.box('solid', shade(post, 0.88), s * W, 5.25, 0, 1.32, 0.35, 1.88);
    }
    const archH = 2.0;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      const px = -Math.cos(a) * W;
      const py = 5.5 + Math.sin(a) * archH;
      const theta = Math.atan2(archH * Math.cos(a), W * Math.sin(a));
      b.add('solid', RB_SMALL, shade(post, 0.90 + (i % 2) * 0.10), {
        x: px, y: py, z: 0, sx: 1.08, sy: 0.82, sz: 1.72, rz: theta,
      });
    }
    // pedra-chave e detalhe de telhado colonial assentados diretamente no topo do arco
    b.add('solid', RB_SMALL, shade(post, 0.84), { x: 0, y: 5.5 + archH + 0.05, z: 0, sx: 1.26, sy: 1.04, sz: 1.88 });
    b.box('solid', beam, 0, 5.5 + archH + 0.42, 0, 3.0, 0.42, 1.94);
  } else if (mapId === 'amazonia') {
    // troncos grossos nas margens (0..8.5), viga horizontal centrada em y = 7.6, copas contínuas sobre a viga e cipós
    for (const s of [-1, 1]) {
      b.cyl('solid', post, s * W, 0, 0, 0.56, 0.92, 8.5, 10);
      b.cone('solid', shade(post, 0.84), s * (W - 0.55), 0, 0, 0.44, 2.1, 6);
      b.cone('solid', shade(post, 0.84), s * (W + 0.55), 0, 0, 0.44, 2.1, 6);
    }
    b.cyl('solid', post, 0, 7.6, 0, 0.42, 0.46, W * 2 + 0.4, 10, 0, Math.PI / 2);
    // copas volumosas contínuas apoiadas diretamente sobre a viga e os troncos (sem cogumelos soltos)
    const canopy: Array<[number, number, number, number, number]> = [
      [-6.4, 8.25, 1.75, 0.58, 0x2f8f3e],
      [-4.6, 8.10, 1.65, 0.56, 0x3a9f45],
      [-2.7, 8.15, 1.68, 0.56, 0x2f9a45],
      [-0.9, 8.20, 1.70, 0.56, 0x42ad4a],
      [0.9, 8.18, 1.70, 0.56, 0x359642],
      [2.8, 8.12, 1.66, 0.56, 0x3fb04a],
      [4.7, 8.10, 1.65, 0.56, 0x359642],
      [6.4, 8.25, 1.75, 0.58, 0x2f8f3e],
    ];
    canopy.forEach(([cx, cy, cr, csy, ccol], idx) => {
      b.blob('leaf', ccol, cx, cy, (idx % 2 ? 0.18 : -0.18), cr, csy, idx);
    });
    // cipós pendurados saindo da face inferior da viga (topo exato em y = 7.6, ponta >= 4.6)
    for (let i = 0; i < 6; i++) {
      const vx = -4.5 + i * 1.8;
      const vh = i % 2 === 0 ? 3.0 : 2.6;
      const vy = 7.6 - vh;
      b.cyl('leaf', 0x3a8a3a, vx, vy, 0, 0.045, 0.055, vh, 5);
      b.sph('leaf', 0x4aaa48, vx + 0.08, vy + 0.7, 0.04, 0.16, 0.10, 0.14);
      b.sph('leaf', 0x3f9a42, vx - 0.08, vy + 1.6, -0.04, 0.16, 0.10, 0.14);
    }
  } else if (mapId === 'floripa' || mapId === 'pantanal') {
    // ponte assentada rente à pista (y = 0.01..0.06 sem degrau abrupto) + guarda-corpos laterais
    for (let i = 0; i < 8; i++) {
      const pz = -6.0 + i * (12.0 / 7);
      for (const s of [-1, 1]) b.box('solid', post, s * 5.75, 0, pz, 0.18, 1.15, 0.18);
    }
    for (const s of [-1, 1]) {
      b.box('solid', beam, s * 5.75, 1.02, 0, 0.16, 0.14, 13.6);
      b.box('solid', beam, s * 5.75, 0.54, 0, 0.12, 0.10, 13.6);
    }
    b.box('solid', mapId === 'pantanal' ? 0x8a6a40 : 0x9a9a9e, 0, 0.01, 0, 11.4, 0.035, 13.8);
    if (mapId === 'pantanal') {
      for (let i = 0; i < 12; i++) {
        b.box('solid', shade(0x8a6a40, 0.82 + (i % 3) * 0.09), 0, 0.045, -6.2 + i * 1.13, 11.2, 0.015, 1.02);
      }
    }
  } else {
    // porteira / portal rústico (sertão, cerrado, pampa, lençóis): postes 0..5.4, travessa em y = 5.0, placa presa à travessa
    for (const s of [-1, 1]) b.cyl('solid', post, s * W, 0, 0, 0.28, 0.34, 5.4, 10);
    b.cyl('solid', post, 0, 5.0, 0, 0.24, 0.24, W * 2 + 0.8, 10, 0, Math.PI / 2);
    for (const s of [-1, 1]) b.box('solid', shade(post, 0.78), s * 3.1, 4.78, 0, 0.16, 0.36, 0.22);
    b.box('solid', beam, 0, 4.20, 0, W * 1.3, 0.72, 0.16);
    b.box('glow', 0xfff0b0, 0, 4.35, 0.09, W * 1.1, 0.42, 0.03);
    if (mapId === 'pampa') {
      b.sph('solid', 0xe8442e, -W * 0.4, 4.56, 0.14, 0.20);
      b.sph('solid', 0x2a8a4a, 0, 4.56, 0.14, 0.20);
      b.sph('solid', 0xffc82a, W * 0.4, 4.56, 0.14, 0.20);
    }
  }
  return b.build(true);
}

export function buildZebra(): THREE.Group {
  const b = new Batch();
  for (let i = 0; i < 11; i++) b.flat('solid', 0xf5f5f0, -5.0 + i * 1.0, 0.045, 0, 0.55, 3.4);
  b.flat('solid', 0xf5f5f0, 0, 0.044, 2.2, 11.2, 0.3);
  return b.build(false, true, false);
}
export function buildStreetCross(): THREE.Group {
  const b = new Batch();
  b.flat('solid', 0x3a3a42, 0, 0.04, 0, 11.6, 12);
  b.flat('solid', 0x3a3a42, -13, 0.04, 0, 15, 12); b.flat('solid', 0x3a3a42, 13, 0.04, 0, 15, 12);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.flat('solid', 0xf5f0d0, s * (8 + i * 2.2), 0.05, 0, 1.2, 0.22);
  b.flat('solid', 0xf5f5f0, 0, 0.05, 7, 11.2, 0.3); b.flat('solid', 0xf5f5f0, 0, 0.05, -7, 11.2, 0.3);
  return b.build(false, true, false);
}
export function buildTrafficLight(): { group: THREE.Group; lamps: THREE.MeshBasicMaterial[] } {
  const b = new Batch();
  // poste 0..5.2 com base, braço horizontal conectado exatamente em y = 5.0 e caixa presa ao braço
  b.cyl('solid', 0x383840, 0, 0, 0, 0.20, 0.24, 0.22, 8);
  b.cyl('solid', 0x4a4a52, 0, 0, 0, 0.10, 0.13, 5.2, 8);
  b.cyl('solid', 0x4a4a52, -1.22, 5.0, 0, 0.075, 0.075, 2.56, 8, 0, Math.PI / 2);
  b.add('solid', RB_SMALL, 0x1a1a1e, { x: -2.30, y: 4.60, z: 0, sx: 0.56, sy: 1.48, sz: 0.46 });
  b.add('solid', RB_SMALL, 0x1a1a1e, { x: 0, y: 4.15, z: 0, sx: 0.38, sy: 1.02, sz: 0.38 });
  const group = b.build(true);
  const lamps: THREE.MeshBasicMaterial[] = [];
  const cols = [0xff2a2a, 0xffc82a, 0x2aff6a];
  const mk = (x: number, y: number, z: number, i: number) => {
    const m = new THREE.MeshBasicMaterial({ color: cols[i] }); applyWorldCurvatureToMaterial(m); lamps.push(m);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), m); l.position.set(x, y, z); group.add(l);
  };
  for (let i = 0; i < 3; i++) mk(-2.30, 5.04 - i * 0.44, 0.24, i);
  return { group, lamps };
}
