import * as THREE from 'three';
import { Batch, mulberry32, shade, mixHex, type Rng } from './gfx';

/**
 * AGENTE 3 — Biblioteca regional de props (geometria cartoon detalhada, fundida em lotes).
 * Todas as funções constroem em coordenadas locais; y = base.
 */
const G = (rr: Rng, a: number, b: number) => a + (b - a) * rr();
export const GREENS = [0x2e8b3a, 0x3fa34a, 0x1f7a3a, 0x58b947, 0x2a9d5c, 0x6bc24a, 0x1c6b34];

/* ---------------------------- VEGETAÇÃO ---------------------------- */
const JUNGLE_DARK = [0x144e23, 0x1a5e2b, 0x124720];
const JUNGLE_MID = [0x1f7634, 0x2a893c, 0x237e3a, 0x339642];
const JUNGLE_TOP = [0x4ab546, 0x5ec24a, 0x3fa444];

export function giantRainTree(b: Batch, r: Rng, x: number, z: number, s = 1, tall = 1) {
  const trunk = pickC(r, [0x61432a, 0x6f5034, 0x533822, 0x7c5c3e]);
  const h = G(r, 13.5, 19.5) * s * tall;
  const rBot = 1.28 * s;
  const rMid = 0.74 * s;
  const rTop = 0.52 * s;
  // sapopemas (raízes tabulares largas, firmes no chão e abraçando o tronco)
  const nRoots = 6 + Math.floor(r() * 2);
  for (let i = 0; i < nRoots; i++) {
    const a = (i / nRoots) * Math.PI * 2 + r() * 0.35;
    const len = G(r, 1.9, 3.0) * s;
    const rad = rBot * 0.55 + len * 0.32;
    b.add('solid', ROOT, shade(trunk, 0.88), {
      x: x + Math.cos(a) * rad,
      y: len * 0.48,
      z: z + Math.sin(a) * rad,
      sx: 0.34 * s,
      sy: len * 1.05,
      sz: len * 0.65,
      ry: -a + Math.PI / 2,
    });
  }
  // tronco em dois estágios com leve sobreposição (zero fresta)
  b.cyl('solid', trunk, x, -0.1, z, rMid, rBot, h * 0.52 + 0.1, 12);
  b.cyl('solid', shade(trunk, 1.05), x, h * 0.48, z, rTop, rMid * 1.02, h * 0.54, 12);
  // anéis de casca acompanhando o raio exato do tronco
  for (let i = 0; i < 3; i++) {
    const t = 0.22 + i * 0.24;
    const rAt = (t < 0.5 ? rBot + (rMid - rBot) * (t * 2) : rMid + (rTop - rMid) * ((t - 0.5) * 2)) + 0.04 * s;
    b.cyl('solid', shade(trunk, 0.78), x, h * t, z, rAt, rAt, 0.14 * s, 12);
  }
  // galhos estruturais conectando o topo do tronco à copa gigante
  const nLimbs = s > 1.5 ? 4 : 5;
  for (let i = 0; i < nLimbs; i++) {
    const a = (i / nLimbs) * Math.PI * 2 + r() * 0.4;
    const y0 = h * G(r, 0.72, 0.86);
    const reach = G(r, 2.8, 4.6) * s;
    const y1 = h + G(r, 0.2, 1.4) * s;
    b.segment('solid', shade(trunk, 0.92), x, y0, z, x + Math.cos(a) * reach, y1, z + Math.sin(a) * reach, 0.16 * s, 0.34 * s, 7);
  }
  // copa gigante em 3 camadas ricas (sombra profunda embaixo, esmeralda no meio, verde vivo no topo)
  const nLow = s > 1.5 ? 3 : 4;
  for (let i = 0; i < nLow; i++) {
    const a = (i / nLow) * Math.PI * 2 + r() * 0.5;
    const d = G(r, 1.8, 4.4) * s;
    b.blob('leaf', pickC(r, JUNGLE_DARK), x + Math.cos(a) * d, h - G(r, 0.2, 1.3) * s, z + Math.sin(a) * d, G(r, 2.8, 4.1) * s, 0.58, i);
  }
  const nMid = s > 1.5 ? 4 : 5;
  for (let i = 0; i < nMid; i++) {
    const a = (i / nMid) * Math.PI * 2 + r() * 0.6;
    const d = G(r, 1.0, 4.0) * s;
    b.blob('leaf', pickC(r, JUNGLE_MID), x + Math.cos(a) * d, h + G(r, 0.8, 2.4) * s, z + Math.sin(a) * d, G(r, 2.8, 4.3) * s, 0.66, i + 2);
  }
  const nTop = s > 1.5 ? 2 : 3;
  for (let i = 0; i < nTop; i++) {
    const a = r() * Math.PI * 2;
    const d = G(r, 0, 2.6) * s;
    b.blob('leaf', pickC(r, JUNGLE_TOP), x + Math.cos(a) * d, h + G(r, 2.2, 3.8) * s, z + Math.sin(a) * d, G(r, 2.4, 3.6) * s, 0.65, i + 5);
  }
  // cipós ancorados dentro da copa descendo sem tocar o chão
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2, d = G(r, 1.4, 3.5) * s;
    const yTop = h - 0.3 * s;
    const len = h * G(r, 0.32, 0.54);
    b.cyl('leaf', 0x2c5a22, x + Math.cos(a) * d, Math.max(2.6 * s, yTop - len), z + Math.sin(a) * d, 0.04, 0.04, len, 5);
  }
  // bromélias/orquídeas coladas na casca exata do tronco
  const rB1 = (rBot + (rMid - rBot) * 0.85) + 0.05 * s;
  const rB2 = (rMid + (rTop - rMid) * 0.25) + 0.05 * s;
  b.blob('leaf', 0xe84a6a, x + rB1, h * 0.42, z + 0.08 * s, 0.32 * s, 0.6, 3);
  b.blob('leaf', 0xffc83a, x - rB2, h * 0.62, z - 0.1 * s, 0.28 * s, 0.6, 4);
}

/**
 * Árvore amazônica gigante de margem com galhos grossos conectados ao tronco arqueando-se
 * sobre a estrada para formar o túnel de dossel fechado. Retorna ponto exato de galho para fauna.
 */
export function canopyArch(
  b: Batch,
  r: Rng,
  xTrunk: number,
  zTrunk: number,
  side: 1 | -1,
  variant: number,
  s = 1.15,
): { perchX: number; perchY: number; perchZ: number } {
  const trunk = pickC(r, [0x593d26, 0x68482d, 0x4d3420]);
  const hTrunk = G(r, 15.0, 19.5) * s;
  const rBot = 1.25 * s;
  const rTop = 0.58 * s;

  // Sapopemas robustas na margem (bem fora da pista)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.3;
    const len = G(r, 1.8, 2.8) * s;
    // Encurta levemente raízes apontadas para a pista para nunca invadir o meio-fio
    const inward = Math.cos(a) * -side > 0.3 ? 0.68 : 1.0;
    const rad = (rBot * 0.52 + len * 0.28) * inward;
    b.add('solid', ROOT, shade(trunk, 0.86), {
      x: xTrunk + Math.cos(a) * rad,
      y: len * 0.46,
      z: zTrunk + Math.sin(a) * rad,
      sx: 0.32 * s,
      sy: len * 1.02,
      sz: len * 0.58 * inward,
      ry: -a + Math.PI / 2,
    });
  }

  // Tronco principal maciço
  b.cyl('solid', trunk, xTrunk, -0.1, zTrunk, rTop * 1.22, rBot, hTrunk * 0.52 + 0.1, 12);
  b.cyl('solid', shade(trunk, 1.04), xTrunk, hTrunk * 0.48, zTrunk, rTop, rTop * 1.24, hTrunk * 0.54, 12);

  // Copa massiva sobre o próprio tronco (fecha o teto lateral)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r() * 0.4;
    const d = G(r, 1.2, 3.6) * s;
    b.blob('leaf', pickC(r, JUNGLE_DARK), xTrunk + Math.cos(a) * d, hTrunk - 0.6 + G(r, -0.6, 0.8), zTrunk + Math.sin(a) * d, G(r, 3.0, 4.4), 0.62, variant + i);
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * Math.PI * 2;
    const d = G(r, 0.5, 3.2) * s;
    b.blob('leaf', pickC(r, JUNGLE_MID), xTrunk + Math.cos(a) * d, hTrunk + G(r, 1.2, 2.8), zTrunk + Math.sin(a) * d, G(r, 3.0, 4.2), 0.66, variant + i + 3);
  }

  // Dois galhos grossos conectados firmemente ao tronco arqueando-se sobre a pista (túnel de copa!)
  let perchX = xTrunk - side * 4.0;
  let perchY = 10.6;
  let perchZ = zTrunk;
  for (let gIdx = 0; gIdx < 2; gIdx++) {
    const y0 = G(r, 9.0, 11.4) + gIdx * 1.8;
    const zOff1 = (gIdx === 0 ? -1.4 : 1.6) + G(r, -0.9, 0.9);
    const zOff2 = zOff1 + G(r, -1.6, 1.6);
    const midX = xTrunk - side * G(r, 4.2, 5.6);
    const midY = y0 + G(r, 1.9, 2.9);
    const endX = side * G(r, -1.4, 3.8); // cruza até sobre o centro da pista!
    const endY = midY + G(r, 1.4, 2.4);

    // Segmento 1 (do tronco até o arco médio) e Segmento 2 (do arco até o teto sobre a pista)
    b.segment('solid', shade(trunk, 0.92), xTrunk, y0, zTrunk, midX, midY, zTrunk + zOff1, 0.30 * s, 0.48 * s, 8);
    b.segment('solid', shade(trunk, 0.96), midX, midY, zTrunk + zOff1, endX, endY, zTrunk + zOff2, 0.16 * s, 0.30 * s, 7);

    // Galho secundário ramificando em Z para preencher o corredor entre slots
    const subZ = zTrunk + zOff1 + (gIdx === 0 ? -3.4 : 3.4);
    b.segment('solid', shade(trunk, 0.9), midX, midY, zTrunk + zOff1, midX - side * 2.4, midY + 1.5, subZ, 0.12 * s, 0.22 * s, 6);

    if (gIdx === 0) {
      // Ponto exato no topo do segmento 1 para macaco ou arara empoleirado (zero flutuação!)
      const tP = 0.55;
      perchX = xTrunk + (midX - xTrunk) * tP;
      perchY = y0 + (midY - y0) * tP + 0.36 * s;
      perchZ = zTrunk + zOff1 * tP;
    }

    // Grandes massas de folhagem apoiadas nos galhos fechando o dossel sobre a estrada
    b.blob('leaf', pickC(r, JUNGLE_DARK), midX, midY + 1.0, zTrunk + zOff1, G(r, 3.0, 4.0), 0.52, variant + gIdx * 2);
    b.blob('leaf', pickC(r, JUNGLE_MID), (midX + endX) * 0.5, (midY + endY) * 0.5 + 1.5, zTrunk + (zOff1 + zOff2) * 0.5, G(r, 3.2, 4.4), 0.54, variant + gIdx * 2 + 1);
    b.blob('leaf', pickC(r, JUNGLE_DARK), endX, endY + 0.9, zTrunk + zOff2, G(r, 2.8, 3.9), 0.50, variant + gIdx * 3 + 2);
    b.blob('leaf', pickC(r, JUNGLE_TOP), endX + side * 1.4, endY + 2.4, zTrunk + zOff2 * 0.7, G(r, 2.6, 3.5), 0.52, variant + gIdx + 5);
    b.blob('leaf', pickC(r, JUNGLE_MID), midX - side * 2.2, midY + 1.8, subZ, G(r, 2.9, 3.8), 0.54, variant + gIdx + 7);
  }

  // Cipós pendendo da lateral da copa (sempre |x| >= 6.8 e terminando acima de y = 5.4 para não atrapalhar a pista)
  for (let i = 0; i < 2; i++) {
    const vx = side * G(r, 7.4, 11.2);
    const vz = zTrunk + G(r, -2.6, 2.6);
    const vTop = G(r, 11.4, 13.0);
    const vLen = G(r, 3.2, 5.2);
    b.cyl('leaf', 0x26541f, vx, Math.max(5.6, vTop - vLen), vz, 0.035, 0.035, vLen, 5);
  }

  return { perchX, perchY, perchZ };
}
const ROOT = new THREE.BoxGeometry(1, 1, 1);

export function fern(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const c = pickC(r, [0x3fb04a, 0x58c24a, 0x2f9a45]);
  // miolo enraizado para evitar qualquer folha solta
  b.blob('leaf', shade(c, 0.78), x, 0.18 * s, z, 0.28 * s, 0.7, 2);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r();
    b.add('leaf', LEAF, shade(c, 0.9 + r() * 0.3), {
      x: x + Math.cos(a) * 0.45 * s,
      y: 0.48 * s,
      z: z + Math.sin(a) * 0.45 * s,
      sx: 0.5 * s,
      sy: 1.45 * s,
      ry: -a + Math.PI / 2,
      rx: -0.92,
    });
  }
}
const LEAF = new THREE.PlaneGeometry(1, 1, 1, 1);

export function bush(b: Batch, r: Rng, x: number, z: number, s = 1, colors = GREENS, flower: number | null = null) {
  const c = pickC(r, colors);
  for (let i = 0; i < 4; i++) b.blob('leaf', shade(c, 0.85 + r() * 0.35), x + G(r, -0.55, 0.55) * s, 0.45 * s + G(r, 0, 0.3) * s, z + G(r, -0.55, 0.55) * s, G(r, 0.55, 0.95) * s, 0.8, i + 2);
  if (flower) for (let i = 0; i < 5; i++) b.sph('glow', flower, x + G(r, -0.45, 0.45) * s, 0.55 * s + G(r, 0, 0.38) * s, z + G(r, -0.45, 0.45) * s, 0.09 * s);
}

/** Planta tropical orelha-de-elefante / costela-de-adão (folhas largas e volumosas na Amazônia). */
export function elephantEar(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const baseC = pickC(r, [0x1f7e34, 0x2b923f, 0x16682a, 0x38a346]);
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5;
    const h = G(r, 1.1, 2.0) * s;
    const dx = Math.cos(a) * 0.55 * s;
    const dz = Math.sin(a) * 0.55 * s;
    b.segment('solid', 0x2a6624, x, 0.05, z, x + dx, h * 0.78, z + dz, 0.04 * s, 0.07 * s, 5);
    b.add('leaf', LEAF, shade(baseC, 0.88 + r() * 0.28), {
      x: x + dx * 1.45,
      y: h * 0.88,
      z: z + dz * 1.45,
      sx: G(r, 0.9, 1.35) * s,
      sy: G(r, 1.2, 1.75) * s,
      ry: -a + Math.PI / 2,
      rx: -0.78 - r() * 0.25,
    });
  }
}

/** Helicônia amazônica (hastes tropicais com flores vermelhas e amarelas vibrantes). */
export function heliconiaCluster(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const leafC = pickC(r, [0x248636, 0x339d42, 0x1a722d]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r() * 0.6;
    b.add('leaf', LEAF, shade(leafC, 0.9 + r() * 0.22), {
      x: x + Math.cos(a) * 0.35 * s,
      y: 0.78 * s,
      z: z + Math.sin(a) * 0.35 * s,
      sx: 0.55 * s,
      sy: 1.55 * s,
      ry: -a + Math.PI / 2,
      rx: -0.42,
    });
  }
  const nStalk = 2 + Math.floor(r() * 2);
  for (let i = 0; i < nStalk; i++) {
    const ox = x + G(r, -0.3, 0.3) * s;
    const oz = z + G(r, -0.3, 0.3) * s;
    const sh = G(r, 1.25, 1.85) * s;
    b.cyl('solid', 0x2c782a, ox, 0, oz, 0.035 * s, 0.05 * s, sh, 5);
    b.cone('solid', 0xee2f3b, ox, sh - 0.12 * s, oz, 0.16 * s, 0.44 * s, 6);
    b.sph('glow', 0xffd22a, ox, sh + 0.28 * s, oz, 0.09 * s);
  }
}

/** Bromélia estrelada rasteira com miolo colorido vibrante. */
export function bromelia(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const leafC = pickC(r, [0x45a840, 0x62b844, 0x2d8d3b]);
  const centerC = pickC(r, [0xff4b2b, 0xff2f7a, 0xffb824]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add('leaf', LEAF, shade(leafC, 0.9 + (i % 2) * 0.16), {
      x: x + Math.cos(a) * 0.32 * s,
      y: 0.24 * s,
      z: z + Math.sin(a) * 0.32 * s,
      sx: 0.28 * s,
      sy: 0.85 * s,
      ry: -a + Math.PI / 2,
      rx: -1.12,
    });
  }
  b.cone('solid', centerC, x, 0.12 * s, z, 0.18 * s, 0.42 * s, 7);
}

/** Grama densa e volumosa de selva (tufos altos e variados cobrindo as margens). */
export function jungleGrassCluster(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const cols = [0x267e30, 0x399c3e, 0x52b646, 0x1e6b28, 0x6bc44a];
  for (let i = 0; i < 7; i++) {
    const gx = x + G(r, -0.75, 0.75) * s;
    const gz = z + G(r, -0.75, 0.75) * s;
    const gh = G(r, 0.55, 1.35) * s;
    const a = r() * Math.PI * 2;
    b.add('leaf', LEAF, pickC(r, cols), {
      x: gx,
      y: gh * 0.48,
      z: gz,
      sx: G(r, 0.36, 0.52) * s,
      sy: gh,
      ry: a,
      rx: G(r, -0.32, 0.22),
    });
  }
}

export function palm(b: Batch, r: Rng, x: number, z: number, h = 7, s = 1, trunkCol = 0x9a7a52, frond = 0x3fa34a, lean = 0.12): { x: number; y: number; z: number } {
  const seg = 6;
  const dir = (r() - 0.5) * 2 * lean * 4.5;
  let px = x, py = -0.05;
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg;
    const t1 = (i + 1) / seg;
    const nx = x + dir * t1 * t1;
    const ny = h * t1;
    b.segment(
      'solid',
      i % 2 ? shade(trunkCol, 1.08) : trunkCol,
      px, py, z,
      nx, ny, z,
      (0.20 - t1 * 0.06) * s,
      (0.24 - t0 * 0.06) * s,
      9,
    );
    px = nx;
    py = ny;
  }
  b.sph('solid', shade(trunkCol, 0.72), px, py, z, 0.3 * s);
  const nF = 9;
  for (let i = 0; i < nF; i++) {
    const a = (i / nF) * Math.PI * 2 + r() * 0.3;
    const len = G(r, 2.1, 2.9) * s;
    const ca = Math.cos(a), sa = Math.sin(a);
    // fronde arqueada em 2 segmentos contínuos conectados à coroa
    const seg1Len = len * 0.62;
    const rx1 = -1.15;
    const r1 = len * 0.30;
    const y1 = py + 0.22 * s;
    b.add('leaf', LEAF, shade(frond, 0.85 + r() * 0.3), {
      x: px + ca * r1, y: y1, z: z + sa * r1,
      sx: 0.75 * s, sy: seg1Len, ry: -a + Math.PI / 2, rx: rx1,
    });
    // ponta externa do segmento 1
    const tipR = r1 + seg1Len * 0.48 * Math.sin(-rx1);
    const tipY = y1 - seg1Len * 0.48 * Math.cos(-rx1);
    const seg2Len = len * 0.52;
    const rx2 = -0.52;
    const r2 = tipR + seg2Len * 0.45 * Math.sin(-rx2);
    const y2 = tipY - seg2Len * 0.45 * Math.cos(-rx2);
    b.add('leaf', LEAF, shade(frond, 0.75 + r() * 0.3), {
      x: px + ca * r2, y: y2, z: z + sa * r2,
      sx: 0.55 * s, sy: seg2Len, ry: -a + Math.PI / 2, rx: rx2,
    });
  }
  b.sph('solid', 0x7a4a22, px + 0.16 * s, py - 0.18 * s, z + 0.12 * s, 0.17 * s);
  b.sph('solid', 0x7a4a22, px - 0.14 * s, py - 0.22 * s, z - 0.10 * s, 0.16 * s);
  return { x: px, y: py, z };
}

export function buriti(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const h = G(r, 11, 16) * s;
  const rBot = 0.4 * s, rTop = 0.3 * s;
  b.cyl('solid', 0x8a7a5a, x, -0.05, z, rTop, rBot, h + 0.05, 10);
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const rRing = (rBot + (rTop - rBot) * t) + 0.03 * s;
    b.cyl('solid', 0x6a5a3e, x, h * t, z, rRing, rRing, 0.08 * s, 10);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add('leaf', LEAF, shade(0x3f9a4a, 0.8 + r() * 0.4), {
      x: x + Math.cos(a) * 1.15 * s, y: h + 0.35 * s, z: z + Math.sin(a) * 1.15 * s,
      sx: 1.5 * s, sy: 3.0 * s, ry: -a + Math.PI / 2, rx: -1.02,
    });
  }
  b.sph('solid', 0xb06a2a, x, h - 0.35 * s, z, 0.38 * s);
}

export function acaciaTree(b: Batch, r: Rng, x: number, z: number, s = 1, col = 0x6a9a3a) {
  const h = G(r, 4.2, 7.0) * s;
  const fx = x + G(r, -0.6, 0.6) * s;
  const fy = h * 0.56;
  const fz = z + G(r, -0.4, 0.4) * s;
  b.segment('solid', 0x6a4a2e, x, -0.08, z, fx, fy, fz, 0.22 * s, 0.38 * s, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r() * 0.6;
    const reach = G(r, 1.1, 1.8) * s;
    const bx = fx + Math.cos(a) * reach;
    const by = h * G(r, 0.92, 1.04);
    const bz = fz + Math.sin(a) * reach;
    b.segment('solid', 0x6a4a2e, fx, fy - 0.08 * s, fz, bx, by, bz, 0.11 * s, 0.20 * s, 7);
    b.blob('leaf', shade(col, 0.85 + r() * 0.32), bx, by + 0.15 * s, bz, G(r, 1.4, 2.2) * s, 0.44, i + 1);
  }
  b.blob('leaf', shade(col, 1.08), fx, h + 0.25 * s, fz, G(r, 1.5, 2.1) * s, 0.42, 4);
}

export function twistedCerradoTree(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const h = G(r, 3.2, 5.2) * s;
  const bark = 0x5a4430;
  const k1x = x + G(r, -0.5, 0.5) * s, k1y = h * 0.34, k1z = z + G(r, -0.4, 0.4) * s;
  const fx = k1x + G(r, -0.6, 0.6) * s, fy = h * 0.62, fz = k1z + G(r, -0.5, 0.5) * s;
  b.segment('solid', bark, x, -0.08, z, k1x, k1y, k1z, 0.24 * s, 0.34 * s, 8);
  b.segment('solid', bark, k1x, k1y - 0.05 * s, k1z, fx, fy, fz, 0.18 * s, 0.24 * s, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r() * 0.7;
    const reach = G(r, 0.9, 1.5) * s;
    const bx = fx + Math.cos(a) * reach;
    const by = h * G(r, 0.88, 1.08);
    const bz = fz + Math.sin(a) * reach;
    b.segment('solid', bark, fx, fy - 0.06 * s, fz, bx, by, bz, 0.09 * s, 0.16 * s, 7);
    b.blob('leaf', shade(pickC(r, [0x8aa845, 0x6f9a3a, 0xa8b04a]), 0.9 + r() * 0.2), bx, by + 0.12 * s, bz, G(r, 0.95, 1.45) * s, 0.55, i + 3);
  }
}

export function mandacaru(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const g = pickC(r, [0x3f8a4a, 0x4a9a52, 0x2f7a46]);
  const h = G(r, 3.2, 5.2) * s;
  b.cyl('solid', g, x, -0.05, z, 0.26 * s, 0.3 * s, h + 0.05, 10);
  b.sph('solid', g, x, h, z, 0.26 * s, 0.22 * s);
  const arms = 2 + Math.floor(r() * 3);
  for (let i = 0; i < arms; i++) {
    const side = i % 2 ? 1 : -1;
    const y0 = h * G(r, 0.30, 0.56);
    const reach = G(r, 0.8, 1.35) * s;
    // braço horizontal centrado exatamente em y0 (após fix de Batch.cyl!)
    b.cyl('solid', g, x + side * reach * 0.5, y0, z, 0.19 * s, 0.21 * s, reach, 8, 0, (Math.PI / 2) * side);
    b.sph('solid', g, x + side * reach, y0, z, 0.20 * s);
    const upH = G(r, 1.2, 2.2) * s;
    b.cyl('solid', g, x + side * reach, y0, z, 0.19 * s, 0.20 * s, upH, 9);
    b.sph('solid', g, x + side * reach, y0 + upH, z, 0.19 * s);
  }
  // espinhos/costelas rentes à superfície do tronco
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sy = 0.4 * s + (i / 6) * h * 0.78;
    const rSurf = 0.27 * s;
    b.segment(
      'solid',
      shade(g, 0.68),
      x + Math.cos(a) * (rSurf - 0.02 * s), sy, z + Math.sin(a) * (rSurf - 0.02 * s),
      x + Math.cos(a) * (rSurf + 0.12 * s), sy + 0.06 * s, z + Math.sin(a) * (rSurf + 0.12 * s),
      0.01 * s, 0.028 * s, 4,
    );
  }
  if (r() < 0.5) b.sph('glow', 0xff5a8a, x, h + 0.22 * s, z, 0.12 * s);
}

export function xiqueXique(b: Batch, r: Rng, x: number, z: number, s = 1) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.25;
    const len = G(r, 0.65, 1.35) * s;
    const col = pickC(r, [0x4a8a52, 0x5a9a5a, 0x3f7a4a]);
    const bx = x + Math.cos(a) * 0.14 * s;
    const bz = z + Math.sin(a) * 0.14 * s;
    const tx = x + Math.cos(a) * (0.38 * s + len * 0.36);
    const ty = len * 0.88;
    const tz = z + Math.sin(a) * (0.38 * s + len * 0.36);
    b.segment('solid', col, bx, -0.04, bz, tx, ty, tz, 0.10 * s, 0.17 * s, 7);
    b.sph('solid', col, tx, ty, tz, 0.10 * s);
  }
}

export function dryShrub(b: Batch, r: Rng, x: number, z: number, s = 1, col = 0x8a6a3a) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.5;
    const len = G(r, 0.65, 1.3) * s;
    const spread = G(r, 0.35, 0.72) * len;
    b.segment(
      'solid',
      shade(col, 0.8 + r() * 0.4),
      x, -0.02, z,
      x + Math.cos(a) * spread, len * 0.82, z + Math.sin(a) * spread,
      0.012 * s, 0.032 * s, 4,
    );
  }
  b.blob('leaf', shade(col, 1.08), x, 0.55 * s, z, 0.42 * s, 0.7, 5);
}

export function rock(b: Batch, r: Rng, x: number, z: number, s = 1, col = 0x8a8a8a) {
  const rr = G(r, 0.5, 1.0) * s;
  b.blob('solid', shade(col, 0.9 + r() * 0.25), x, rr * 0.30, z, rr, 0.6, Math.floor(r() * 9));
  if (r() < 0.6) {
    const rr2 = 0.42 * s;
    b.blob('solid', shade(col, 1.1), x + G(r, -0.65, 0.65) * s, rr2 * 0.28, z + G(r, -0.65, 0.65) * s, rr2, 0.6, Math.floor(r() * 9));
  }
}

export function grassTufts(b: Batch, r: Rng, x: number, z: number, n: number, col: number, hgt = 0.7) {
  for (let i = 0; i < n; i++) {
    const px = x + G(r, -1.6, 1.6), pz = z + G(r, -1.6, 1.6);
    const c = shade(col, 0.8 + r() * 0.5);
    b.add('leaf', LEAF, c, { x: px, y: hgt * 0.46, z: pz, sx: 0.22, sy: hgt * (0.6 + r() * 0.8), ry: r() * 3, rx: (r() - 0.5) * 0.3 });
    b.add('leaf', LEAF, c, { x: px, y: hgt * 0.46, z: pz, sx: 0.22, sy: hgt * (0.6 + r() * 0.8), ry: r() * 3 + 1.6, rz: (r() - 0.5) * 0.3 });
  }
}

export function coqueiro(b: Batch, r: Rng, x: number, z: number, h = 8, s = 1) {
  const top = palm(b, r, x, z, h, s, 0xb09068, 0x3fb04a, 0.24);
  b.sph('solid', 0x4a7a2a, top.x + 0.16 * s, top.y - 0.24 * s, top.z, 0.19 * s);
}

export function araucaria(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const h = G(r, 9, 13) * s;
  b.cyl('solid', 0x5a4030, x, -0.05, z, 0.24 * s, 0.4 * s, h * 0.94 + 0.05, 9);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const y = h * (0.58 + t * 0.34);
    const rad = (1.1 + t * 1.1) * s;
    b.cyl('leaf', 0x2f6a3a, x, y, z, rad, 0.24 * s, 0.50 * s, 14);
    b.cyl('leaf', 0x3a7a45, x, y + 0.16 * s, z, rad * 0.72, 0.12 * s, 0.38 * s, 14);
  }
}

export function eucalipto(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const h = G(r, 7.5, 11.5) * s;
  const tx = x + G(r, -0.4, 0.4) * s;
  const tz = z + G(r, -0.4, 0.4) * s;
  b.segment('solid', 0xd9d2c0, x, -0.08, z, tx, h, tz, 0.15 * s, 0.26 * s, 9);
  for (let i = 0; i < 4; i++) {
    b.blob('leaf', pickC(r, [0x6f9a68, 0x7aaa72, 0x5f8a5c]), tx + G(r, -0.75, 0.75) * s, h * 0.78 + i * 0.55 * s, tz + G(r, -0.75, 0.75) * s, G(r, 0.95, 1.45) * s, 0.9, i);
  }
}

/* ---------------------------- ANIMAIS ESTÁTICOS NAS ÁRVORES ---------------------------- */
export function monkeyOnBranch(b: Batch, r: Rng, x: number, y: number, z: number, s = 1) {
  void r;
  const fur = 0x7a4a2a;
  b.blob('solid', fur, x, y + 0.28 * s, z, 0.30 * s, 1.1, 1);
  b.sph('solid', fur, x, y + 0.74 * s, z, 0.20 * s);
  b.sph('solid', 0xf0c8a0, x, y + 0.72 * s, z + 0.14 * s, 0.13 * s);
  b.sph('glow', 0x101010, x - 0.07 * s, y + 0.80 * s, z + 0.18 * s, 0.03 * s);
  b.sph('glow', 0x101010, x + 0.07 * s, y + 0.80 * s, z + 0.18 * s, 0.03 * s);
  // braços apoiados no galho em y
  b.segment('solid', fur, x - 0.22 * s, y + 0.42 * s, z, x - 0.20 * s, y - 0.04 * s, z + 0.14 * s, 0.05 * s, 0.06 * s, 5);
  b.segment('solid', fur, x + 0.22 * s, y + 0.42 * s, z, x + 0.20 * s, y - 0.04 * s, z + 0.14 * s, 0.05 * s, 0.06 * s, 5);
  // cauda ligada às costas curvando sobre o galho
  b.segment('solid', fur, x, y + 0.18 * s, z - 0.18 * s, x, y - 0.08 * s, z - 0.68 * s, 0.045 * s, 0.065 * s, 6);
}
export function macaw(b: Batch, x: number, y: number, z: number, s = 1, ry = 0, cols = [0xe0242a, 0x2a5cd8, 0xffc82a]) {
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const wx = (lx: number, lz: number) => x + lx * cs + lz * sn;
  const wz = (lx: number, lz: number) => z - lx * sn + lz * cs;
  // pés pousados em y, corpo apoiado logo acima
  const by = y + 0.24 * s;
  b.add('solid', SPH, cols[0], { x, y: by, z, sx: 0.16 * s, sy: 0.28 * s, sz: 0.16 * s, ry, rx: 0.25 });
  b.sph('solid', cols[0], wx(0, 0.06 * s), by + 0.28 * s, wz(0, 0.06 * s), 0.13 * s);
  // bico apontando para frente (no referencial ry)
  b.segment(
    'solid',
    0xf2e8d0,
    wx(0, 0.16 * s), by + 0.29 * s, wz(0, 0.16 * s),
    wx(0, 0.30 * s), by + 0.22 * s, wz(0, 0.30 * s),
    0.008 * s, 0.055 * s, 6,
  );
  // cauda longa descendo para trás (no referencial ry)
  b.segment(
    'solid',
    cols[1],
    wx(0, -0.10 * s), by - 0.14 * s, wz(0, -0.10 * s),
    wx(0, -0.34 * s), by - 0.62 * s, wz(0, -0.34 * s),
    0.025 * s, 0.06 * s, 6,
  );
  // asas nos flancos (rotacionadas por ry)
  b.add('solid', SPH, cols[2], { x: wx(0.14 * s, -0.02 * s), y: by, z: wz(0.14 * s, -0.02 * s), sx: 0.045 * s, sy: 0.22 * s, sz: 0.12 * s, ry });
  b.add('solid', SPH, cols[1], { x: wx(-0.14 * s, -0.02 * s), y: by, z: wz(-0.14 * s, -0.02 * s), sx: 0.045 * s, sy: 0.22 * s, sz: 0.12 * s, ry });
}
const SPH = new THREE.SphereGeometry(1, 10, 8);

/* ---------------------------- CONSTRUÇÕES ---------------------------- */
export function tileRoof(b: Batch, x: number, y: number, z: number, w: number, d: number, h: number, col: number, ry = 0) {
  // telhado de duas águas com fileiras de telhas de barro (sinal de rx correto: desce para fora!)
  const rows = 7;
  const half = d / 2 + 0.25;
  const slope = Math.atan2(h, half);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows;
      const zz = sgn * half * (1 - t);
      const yy = y + h * t;
      b.add('solid', BOX_G, shade(col, 0.88 + (i % 2) * 0.16), {
        x: x + zz * sn, y: yy, z: z + zz * cs,
        sx: w + 0.5, sy: 0.10, sz: (Math.hypot(half, h) / rows) * 1.18,
        ry, rx: sgn * slope,
      });
    }
  }
  // empenas (oitões fechados em camadas para não deixar o telhado oco visto de lado)
  const gableSteps = 4;
  for (let k = 0; k < gableSteps; k++) {
    const f = (k + 0.5) / gableSteps;
    const stepH = h / gableSteps;
    const spanD = Math.max(0.25, (d - 0.12) * (1 - f * 0.92));
    b.add('solid', BOX_G, shade(col, 0.72), {
      x, y: y + k * stepH + stepH * 0.5, z,
      sx: w - 0.06, sy: stepH + 0.03, sz: spanD, ry,
    });
  }
  // cumeeira
  b.add('solid', BOX_G, shade(col, 0.68), { x, y: y + h + 0.05, z, sx: w + 0.55, sy: 0.14, sz: 0.22, ry });
}
const BOX_G = new THREE.BoxGeometry(1, 1, 1);

export function taipaHouse(b: Batch, r: Rng, x: number, z: number, s = 1, ry = 0) {
  const wall = pickC(r, [0xc98a5a, 0xd9a070, 0xb87a4a, 0xe0b080]);
  const w = 5.2 * s, d = 4.4 * s, h = 2.7 * s;
  const cs = Math.cos(ry), sn = Math.sin(ry);
  b.box('solid', wall, x, 0, z, w, h, d, ry);
  b.box('solid', shade(wall, 0.7), x, 0, z, w + 0.1, 0.35 * s, d + 0.1, ry);
  // trama de madeira exposta (taipa) ligeiramente à frente da face sem z-fighting
  const faceZ = d / 2 + 0.025;
  for (let i = -2; i <= 2; i++) {
    const lx = i * w * 0.2;
    b.box('solid', 0x6a4a2a, x + cs * lx + sn * faceZ, 0.35 * s, z - sn * lx + cs * faceZ, 0.08 * s, h - 0.45 * s, 0.05 * s, ry);
  }
  b.box('solid', 0x6a4a2a, x + sn * faceZ, h * 0.55, z + cs * faceZ, w * 0.98, 0.07 * s, 0.05 * s, ry);
  tileRoof(b, x, h, z, w, d, 1.5 * s, 0xb4552e, ry);
  const fx = sn * (d / 2 + 0.045), fz = cs * (d / 2 + 0.045);
  b.quad('solid', 0x4a2e1a, x + fx - cs * 0.9 * s, 1.0 * s, z + fz + sn * 0.9 * s, 0.9 * s, 1.9 * s, ry);
  b.quad('glass', 0x2a3a4a, x + fx + cs * 1.25 * s, 1.45 * s, z + fz - sn * 1.25 * s, 0.75 * s, 0.7 * s, ry);
  b.box('solid', 0x4a2e1a, x + fx + cs * 1.25 * s, 1.05 * s, z + fz - sn * 1.25 * s, 0.95 * s, 0.07 * s, 0.12 * s, ry);
  // varanda de madeira com postes e cobertura inclinada conectados à casa (escalada por s)
  const deckD = 1.45 * s;
  const deckOff = d / 2 + deckD * 0.5;
  const postOff = d / 2 + deckD - 0.12 * s;
  const postH = h * 0.82;
  b.box('solid', 0x7a5a38, x + sn * deckOff, 0, z + cs * deckOff, w * 0.86, 0.22 * s, deckD, ry);
  b.cyl('solid', 0x7a5a38, x + sn * postOff + cs * w * 0.38, 0.18 * s, z + cs * postOff - sn * w * 0.38, 0.07 * s, 0.07 * s, postH, 6);
  b.cyl('solid', 0x7a5a38, x + sn * postOff - cs * w * 0.38, 0.18 * s, z + cs * postOff + sn * w * 0.38, 0.07 * s, 0.07 * s, postH, 6);
  // telhadinho da varanda apoiado do topo dos postes até a parede
  b.add('solid', BOX_G, 0xa84c28, {
    x: x + sn * (d / 2 + deckD * 0.54), y: postH + 0.28 * s, z: z + cs * (d / 2 + deckD * 0.54),
    sx: w * 0.90, sy: 0.10 * s, sz: deckD * 1.18, ry, rx: 0.22,
  });
}

export function waterTower(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const col = pickC(r, [0xe8e4d8, 0xcfe0e8, 0xf2d27a]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cyl('solid', 0x8a8a8a, x + dx * 0.8 * s, 0, z + dz * 0.8 * s, 0.1 * s, 0.12 * s, 4.8 * s, 6);
  // travessas estruturais ligando os pilares
  b.box('solid', 0x7a7a7e, x, 2.4 * s, z + 0.8 * s, 1.65 * s, 0.10 * s, 0.10 * s);
  b.box('solid', 0x7a7a7e, x, 2.4 * s, z - 0.8 * s, 1.65 * s, 0.10 * s, 0.10 * s);
  b.box('solid', 0x7a7a7e, x + 0.8 * s, 2.4 * s, z, 0.10 * s, 0.10 * s, 1.65 * s);
  b.box('solid', 0x7a7a7e, x - 0.8 * s, 2.4 * s, z, 0.10 * s, 0.10 * s, 1.65 * s);
  // plataforma exatamente encostada na base do reservatório
  b.box('solid', 0x4a6a8a, x, 4.62 * s, z, 2.1 * s, 0.20 * s, 2.1 * s);
  b.cyl('solid', col, x, 4.8 * s, z, 1.4 * s, 1.4 * s, 2.2 * s, 18);
  b.cone('solid', shade(col, 0.8), x, 7.0 * s, z, 1.5 * s, 0.7 * s, 18);
}

export function fenceRun(b: Batch, x: number, z0: number, z1: number, col = 0x8a6a3e, h = 1.2, rails = 2) {
  const step = 1.9;
  for (let zz = z0; zz <= z1 + 0.01; zz += step) b.cyl('solid', col, x, 0, zz, 0.07, 0.09, h, 6);
  for (let i = 0; i < rails; i++) b.box('solid', shade(col, 1.1), x, h * (0.28 + (0.58 * i) / Math.max(1, rails - 1)), (z0 + z1) / 2, 0.06, 0.07, z1 - z0 + 0.1);
}
export function wireFence(b: Batch, x: number, z0: number, z1: number) {
  const step = 3.9;
  for (let zz = z0; zz <= z1 + 0.01; zz += step) b.cyl('solid', 0x9a7a4a, x, 0, zz, 0.06, 0.08, 1.3, 6);
  for (let i = 0; i < 3; i++) b.box('solid', 0xcfcfcf, x, 0.45 + i * 0.35, (z0 + z1) / 2, 0.015, 0.015, z1 - z0);
}
export function utilityPole(b: Batch, x: number, z: number, h = 7.2, col = 0x6a4a30) {
  b.cyl('solid', col, x, 0, z, 0.11, 0.16, h, 8);
  b.box('solid', col, x, h - 0.62, z, 0.12, 0.12, 2.2);
  b.box('solid', col, x, h - 1.3, z, 0.12, 0.1, 1.6);
  for (const dz of [-0.9, 0, 0.9]) b.cyl('solid', 0xe8e8f0, x, h - 0.50, z + dz, 0.05, 0.05, 0.14, 6);
}

/* ------- cidade / prédios modulares (SP, Minas, litoral) ------- */
export function modernTower(b: Batch, r: Rng, x: number, z: number, w: number, d: number, floors: number, style = 0) {
  const fh = 3.2;
  const H = floors * fh;
  const palettes = [
    [0x8fa7bf, 0x2a4a6a], [0xe9dfc8, 0x4a5a6a], [0xcfd4da, 0x2f3a46], [0xd9c3a0, 0x3a4a5a],
    [0x7aa0b0, 0x1f3a52], [0xf2e6d0, 0x6a7a8a], [0xb9b0a0, 0x34404c], [0xdad0c4, 0x4a6a8a],
  ];
  const [wall, glass] = palettes[(style + Math.floor(r() * 8)) % palettes.length];
  b.box('solid', wall, x, 0, z, w, H, d);
  // base comercial vitrines
  b.box('solid', shade(wall, 0.8), x, 0, z, w + 0.2, 4.2, d + 0.2);
  const frontZ = d / 2 + 0.03;
  const baseFrontZ = d / 2 + 0.11;
  const cols = Math.max(3, Math.floor(w / 2.2));
  const shopCol = pickC(r, [0xe84a3a, 0xffc83a, 0x3a8ae8, 0x4ac86a, 0xf06aa8]);
  // vitrine frontal encostada exatamente na base comercial (zero flutuação!)
  b.quad('glass', 0x2a4a6a, x, 1.8, z + baseFrontZ + 0.015, w * 0.8, 2.4, 0);
  b.box('solid', shopCol, x, 3.35, z + baseFrontZ + 0.06, w * 0.85, 0.7, 0.14);
  b.box('solid', 0x3a3a44, x - w * 0.3, 0, z + baseFrontZ + 0.04, 1.4, 2.2, 0.08);
  // vitrine e letreiro na face lateral voltada para a avenida
  const roadDir = x > 0 ? -1 : 1;
  const baseSideX = roadDir * (w / 2 + 0.11);
  b.quad('glass', 0x2a4a6a, x + baseSideX + roadDir * 0.015, 1.8, z, d * 0.78, 2.4, roadDir * Math.PI / 2);
  b.box('solid', shopCol, x + baseSideX + roadDir * 0.06, 3.35, z, 0.14, 0.7, d * 0.84);
  for (let f = 1; f < floors; f++) {
    const y = f * fh + 0.9;
    if (y < 4.4) continue;
    for (let c = 0; c < cols; c++) {
      const px = x - w / 2 + (c + 0.5) * (w / cols);
      b.quad('glass', glass, px, y + 0.8, z + frontZ, (w / cols) * 0.72, 1.5, 0);
      b.box('solid', shade(wall, 0.72), px, y - 0.05, z + frontZ + 0.04, (w / cols) * 0.78, 0.1, 0.22);
    }
    // varandas / brises
    if (style % 3 === 1) b.box('solid', shade(wall, 0.6), x, f * fh, z + frontZ + 0.18, w, 0.1, 0.45);
  }
  // face lateral (virada para a avenida)
  const sideX = roadDir * (w / 2 + 0.03);
  const rows = Math.min(floors, 14);
  const sideCols = Math.max(2, Math.floor(d / 2.4));
  for (let f = 1; f < rows; f++) {
    if (f * fh + 0.9 < 4.4) continue;
    for (let c = 0; c < sideCols; c++) {
      const pz = z - d / 2 + (c + 0.5) * (d / sideCols);
      b.quad('glass', glass, x + sideX, f * fh + 1.6, pz, (d / sideCols) * 0.7, 1.5, roadDir * Math.PI / 2);
    }
  }
  b.box('solid', shade(wall, 0.65), x, H, z, w + 0.3, 0.45, d + 0.3);
  if (style % 2 === 0) {
    b.box('solid', 0x4a4a52, x + w * 0.2, H + 0.45, z, w * 0.3, 1.2, d * 0.3);
    b.cyl('solid', 0xd8d8e0, x - w * 0.2, H + 0.45, z, 0.1, 0.1, 4 + r() * 4, 6);
  }
}

export function coloredFacade(b: Batch, r: Rng, x: number, z: number, w: number, d: number, floors: number, ry = 0) {
  const wall = pickC(r, [0xf2d27a, 0xf29a8a, 0x8ac8e8, 0xa8d8a0, 0xf0b0d0, 0xf5efe0, 0xe8a64a, 0xb8a8e8]);
  const fh = 3.1, H = floors * fh;
  b.box('solid', wall, x, 0, z, w, H, d, ry);
  b.box('solid', shade(wall, 0.78), x, 0, z, w + 0.06, 0.8, d + 0.06, ry);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const fz = d / 2 + 0.04;
  const cols = Math.max(2, Math.floor(w / 2.1));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const lx = -w / 2 + (c + 0.5) * (w / cols);
      const px = x + lx * cs + fz * sn, pz = z - lx * sn + fz * cs;
      const isDoor = f === 0 && c === Math.floor(cols / 2);
      if (isDoor) {
        b.quad('solid', 0x5a3a22, px, 1.15, pz, 1.1, 2.3, ry);
        b.quad('solid', 0x2f6a8a, px, 2.55, pz, 1.3, 0.5, ry);
      } else {
        b.quad('solid', 0xfff6e8, px, f * fh + 1.9, pz, 1.25, 1.75, ry);
        // vidro levemente à frente da moldura (zero z-fighting!)
        b.quad('glass', 0x2a3f58, px + sn * 0.025, f * fh + 1.95, pz + cs * 0.025, 0.95, 1.45, ry);
        b.box('solid', 0x3a6a4a, px + sn * 0.14, f * fh + 1.0, pz + cs * 0.14, 1.2, 0.09, 0.26, ry);
        if (f > 0) {
          // sacada com laje + guarda-corpo apoiado diretamente sobre a laje (zero fresta!)
          const slabY = f * fh + 0.42;
          b.box('solid', shade(wall, 0.7), px + sn * 0.38, slabY, pz + cs * 0.38, 1.5, 0.12, 0.80, ry);
          b.box('solid', 0x2a2a32, px + sn * 0.75, slabY + 0.12, pz + cs * 0.75, 1.44, 0.76, 0.06, ry);
          for (const sideS of [-0.69, 0.69]) {
            b.box('solid', 0x2a2a32, px + cs * sideS + sn * 0.38, slabY + 0.12, pz - sn * sideS + cs * 0.38, 0.06, 0.76, 0.78, ry);
          }
        }
      }
    }
  }
  tileRoof(b, x, H, z, w, d, 1.7, 0xc2582e, ry);
  b.box('solid', 0xffffff, x + sn * (d / 2 + 0.05), H - 0.3, z + cs * (d / 2 + 0.05), w + 0.25, 0.25, 0.2, ry);
}

export function baroqueChurch(b: Batch, r: Rng, x: number, z: number, s = 1) {
  void r;
  const white = 0xf6f0e2, trim = 0xd8a62a, stone = 0x7a7468;
  const w = 12 * s, d = 11 * s, h = 9 * s;
  b.box('solid', white, x, 0, z, w, h, d);
  b.box('solid', stone, x, 0, z + d / 2 + 0.22 * s, w + 0.4 * s, 0.72 * s, 0.48 * s);
  // escadaria contínua sem frestas
  for (let i = 0; i < 4; i++) b.box('solid', 0x9a9488, x, 0, z + d / 2 + (0.68 + i * 0.46) * s, (5.2 - i * 0.22) * s, 0.18 * (4 - i) * s, 0.54 * s);
  // torres escaladas consistentemente por s
  const towerZ = z + d / 2 - 1.2 * s;
  for (const sx of [-1, 1]) {
    const tx = x + sx * (w / 2 - 1.2 * s);
    b.box('solid', white, tx, 0, towerZ, 2.4 * s, h + 5 * s, 2.4 * s);
    b.box('solid', trim, tx, h + 2.2 * s, towerZ, 2.62 * s, 0.35 * s, 2.62 * s);
    b.quad('glass', 0x2a3f58, tx, h + 3.8 * s, towerZ + 1.2 * s + 0.04, 0.9 * s, 1.8 * s, 0);
    b.cone('solid', 0xa04a2e, tx, h + 5 * s, towerZ, 1.85 * s, 3.2 * s, 4);
    b.sph('solid', trim, tx, h + 8.3 * s, towerZ, 0.28 * s);
  }
  // frontão barroco curvo VERTICAL (rx = Math.PI / 2, centrado em y = h!)
  const pedimentZ = z + d / 2 - 0.42 * s;
  b.cyl('solid', white, x, h, pedimentZ, 2.5 * s, 2.5 * s, 0.85 * s, 20, Math.PI / 2, 0);
  // cruz barroca apoiada no topo do arco do frontão
  b.box('solid', trim, x, h + 2.35 * s, pedimentZ, 0.22 * s, 1.9 * s, 0.22 * s);
  b.box('solid', trim, x, h + 3.55 * s, pedimentZ, 1.15 * s, 0.22 * s, 0.22 * s);
  // portal + janelas + óculo
  b.quad('solid', 0x5a3a22, x, 1.6 * s, z + d / 2 + 0.05, 2.2 * s, 3.2 * s, 0);
  b.box('solid', trim, x, 3.25 * s, z + d / 2 + 0.08, 3 * s, 0.35 * s, 0.2 * s);
  for (const sx of [-1, 1]) b.quad('glass', 0x2a3f58, x + sx * 3.2 * s, 5.2 * s, z + d / 2 + 0.06, 1.1 * s, 2.0 * s, 0);
  b.sph('glass', 0x6aa8c8, x, 7.2 * s, z + d / 2 + 0.07, 0.78 * s);
  tileRoof(b, x, h, z - 0.7 * s, w * 0.88, d * 0.78, 3 * s, 0xb4552e, 0);
}

export function beachHouse(b: Batch, r: Rng, x: number, z: number, s = 1, ry = 0) {
  const wall = pickC(r, [0xf5efe0, 0x8ad0e8, 0xf2c85a, 0xf29a8a, 0xa8e0b0, 0xffffff]);
  const w = 5.6 * s, d = 4.6 * s;
  const baseH = 0.85 * s;
  const wallH = 2.7 * s;
  const topY = baseH + wallH;
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const wx = (lx: number, lz: number) => x + lx * cs + lz * sn;
  const wz = (lx: number, lz: number) => z - lx * sn + lz * cs;

  // deck de madeira elevado avançando para a varanda frontal
  b.box('solid', 0x8a6a3e, wx(0, 0.45 * s), 0, wz(0, 0.45 * s), w + 0.9 * s, baseH, d + 1.6 * s, ry);
  // corpo da casa perfeitamente apoiado no deck
  b.box('solid', wall, x, baseH, z, w, wallH, d, ry);
  // laje / beiral apoiado exatamente em topY cobrindo a varanda (zero vão!)
  b.box('solid', 0xe8e0d0, wx(0, 0.38 * s), topY, wz(0, 0.38 * s), w + 0.9 * s, 0.18 * s, d + 1.5 * s, ry);
  tileRoof(b, wx(0, 0.32 * s), topY + 0.14 * s, wz(0, 0.32 * s), w + 0.5 * s, d + 1.3 * s, 1.45 * s, 0xd0603a, ry);
  // janela e porta escaladas por s sobre o deck
  const fz = d / 2 + 0.04;
  b.quad('glass', 0x3a6a8a, wx(-w * 0.16, fz), baseH + 1.45 * s, wz(-w * 0.16, fz), w * 0.46, 1.2 * s, ry);
  b.quad('solid', 0xfff0d8, wx(w * 0.32, fz + 0.005), baseH + 1.0 * s, wz(w * 0.32, fz + 0.005), 0.92 * s, 1.95 * s, ry);
  // 4 pilares da varanda corretamente rotacionados por ry, indo do deck até o beiral!
  const porchZ = d / 2 + 0.95 * s;
  for (let i = 0; i < 4; i++) {
    const lx = -w / 2 + (i * w) / 3;
    b.cyl('solid', 0x7a5a38, wx(lx, porchZ), baseH, wz(lx, porchZ), 0.08 * s, 0.09 * s, wallH + 0.04 * s, 6);
  }
}

export function kiosk(b: Batch, r: Rng, x: number, z: number, ry = 0) {
  const col = pickC(r, [0xe8442e, 0xffb82a, 0x2ea8e8, 0x4ac86a]);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  b.box('solid', 0xf5ead0, x, 0, z, 3.2, 2.2, 2.4, ry);
  // teto piramidal alinhado com o corpo do quiosque
  b.add('solid', KIOSK_ROOF, col, { x, y: 2.2 + 0.55, z, sx: 2.55, sy: 1.1, sz: 2.55, ry: ry + Math.PI / 4 });
  b.box('solid', col, x + sn * 1.35, 1.12, z + cs * 1.35, 3.0, 0.12, 0.85, ry);
  b.quad('glass', 0x3a7aa8, x + sn * 1.23, 1.62, z + cs * 1.23, 2.1, 0.78, ry);
  b.sph('glow', 0xffffff, x, 3.34, z, 0.12);
}
const KIOSK_ROOF = new THREE.CylinderGeometry(0.02, 1, 1, 4, 1);

export function umbrella(b: Batch, r: Rng, x: number, z: number, s = 1) {
  const c1 = pickC(r, [0xe8442e, 0xffc82a, 0x2ea8e8, 0xf06aa8, 0x4ac86a]);
  b.cyl('solid', 0xe8e8e8, x, 0, z, 0.03 * s, 0.03 * s, 2.2 * s, 5);
  b.cyl('solid', c1, x, 2.0 * s, z, 0.05 * s, 1.3 * s, 0.38 * s, 12);
  b.cyl('solid', 0xffffff, x, 2.05 * s, z, 0.04 * s, 0.68 * s, 0.36 * s, 12);
}

export function siloAndBarn(b: Batch, r: Rng, x: number, z: number, s = 1, ry = 0) {
  const red = pickC(r, [0xb8402e, 0xd8d0c0, 0x4a7a9a]);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  b.box('solid', red, x, 0, z, 8 * s, 4.4 * s, 6 * s, ry);
  tileRoof(b, x, 4.4 * s, z, 8 * s, 6 * s, 2.4 * s, 0x7a8088, ry);
  b.quad('solid', 0x4a2e1a, x + sn * (3 * s + 0.04), 1.5 * s, z + cs * (3 * s + 0.04), 3 * s, 3 * s, ry);
  b.box('solid', 0xf4efe6, x + sn * (3 * s + 0.06), 1.48 * s, z + cs * (3 * s + 0.06), 3.1 * s, 0.16 * s, 0.06 * s, ry);
  // silo ao lado com duto superior conectado ao celeiro
  const sx = x + cs * 5.8 * s, sz = z - sn * 5.8 * s;
  b.cyl('solid', 0xd4d4d8, sx, 0, sz, 1.4 * s, 1.4 * s, 7 * s, 16);
  b.sph('solid', 0xb8b8c0, sx, 7 * s, sz, 1.4 * s, 0.9 * s, 1.4 * s);
  b.segment('solid', 0x9aa0a8, x + cs * 3.8 * s, 4.2 * s, z - sn * 3.8 * s, sx - cs * 1.1 * s, 5.4 * s, sz + sn * 1.1 * s, 0.24 * s, 0.24 * s, 6);
}

export function lifeguardPost(b: Batch, x: number, z: number) {
  for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) b.cyl('solid', 0xf5f5f5, x + dx, 0, z + dz, 0.07, 0.07, 2.4, 6);
  b.box('solid', 0xe8442e, x, 2.4, z, 2.2, 1.6, 2.2);
  b.box('solid', 0xffffff, x, 2.4, z, 2.25, 0.5, 2.25);
  b.quad('glass', 0x3a7aa8, x, 3.3, z + 1.12, 1.4, 0.7, 0);
  b.quad('glass', 0x3a7aa8, x - 1.12, 3.3, z, 1.4, 0.7, -Math.PI / 2);
  b.quad('glass', 0x3a7aa8, x + 1.12, 3.3, z, 1.4, 0.7, Math.PI / 2);
  b.box('solid', 0xf5f5f5, x, 4.0, z, 2.6, 0.2, 2.6);
}

export function sailBoat(b: Batch, r: Rng, x: number, y: number, z: number, s = 1, ry = 0) {
  const hull = pickC(r, [0xf5f5f5, 0xe8442e, 0x2a5ca8]);
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const wx = (lx: number, lz: number) => x + lx * cs + lz * sn;
  const wz = (lx: number, lz: number) => z - lx * sn + lz * cs;
  // casco + convés alinhados sobre a linha d'água
  b.add('solid', SPH, hull, { x, y: y + 0.14 * s, z, sx: 0.82 * s, sy: 0.42 * s, sz: 2.2 * s, ry });
  b.add('solid', BOX_G, 0x8a6a3e, { x, y: y + 0.36 * s, z, sx: 0.92 * s, sy: 0.08 * s, sz: 3.1 * s, ry });
  // mastro vertical conectado ao convés
  b.cyl('solid', 0xdddddd, x, y + 0.36 * s, z, 0.045 * s, 0.06 * s, 4.5 * s, 6);
  // retranca horizontal conectada ao mastro (rotacionada por ry)
  b.segment('solid', 0xc8c8d0, x, y + 1.05 * s, z, wx(0, -1.7 * s), y + 1.05 * s, wz(0, -1.7 * s), 0.035 * s, 0.04 * s, 6);
  // vela principal e vela de proa perfeitamente presas ao mastro no referencial ry (sem LEAF duplicado!)
  b.add('solid', BOX_G, 0xffffff, { x: wx(0, -0.82 * s), y: y + 2.65 * s, z: wz(0, -0.82 * s), sx: 0.04 * s, sy: 3.1 * s, sz: 1.62 * s, ry });
  b.add('solid', BOX_G, 0xf4f8ff, { x: wx(0, 0.56 * s), y: y + 2.25 * s, z: wz(0, 0.56 * s), sx: 0.035 * s, sy: 2.35 * s, sz: 1.05 * s, ry });
}

export function dune(b: Batch, r: Rng, x: number, z: number, w: number, h: number, col: number) {
  b.add('solid', blobSph(), col, { x, y: h * 0.1, z, sx: w, sy: h, sz: w * 0.9, ry: r() * 3 });
}
const blobSph = () => SPHERE_BIG;
const SPHERE_BIG = new THREE.SphereGeometry(1, 16, 10);

export function waterPatch(b: Batch, x: number, z: number, w: number, d: number, col: number, y = 0.06, ry = 0) {
  b.add('glass', DISC, col, { x, y, z, rx: -Math.PI / 2, sx: w / 2, sy: d / 2, ry });
  b.add('glass', DISC, shade(col, 1.22), { x: x - w * 0.12, y: y + 0.035, z: z - d * 0.1, rx: -Math.PI / 2, sx: w * 0.28, sy: d * 0.22, ry });
}
const DISC = new THREE.CircleGeometry(1, 28);

export function lily(b: Batch, r: Rng, x: number, z: number, y = 0.28) {
  b.add('leaf', DISC, 0x3fa04a, { x, y, z, rx: -Math.PI / 2, sx: G(r, 0.25, 0.45), sy: G(r, 0.25, 0.45) });
  if (r() < 0.4) b.sph('glow', 0xff8ac8, x, y + 0.07, z, 0.09);
}

export function cattail(b: Batch, r: Rng, x: number, z: number, h = 1.8) {
  for (let i = 0; i < 6; i++) {
    const ox = x + G(r, -0.3, 0.3), oz = z + G(r, -0.3, 0.3);
    const hh = h * G(r, 0.72, 1.18);
    const tx = ox + G(r, -0.18, 0.18), tz = oz + G(r, -0.18, 0.18);
    b.segment('leaf', 0x6aa83a, ox, -0.05, oz, tx, hh, tz, 0.018, 0.038, 4);
    if (i < 3) {
      b.segment('solid', 0x5a3418, tx, hh * 0.72, tz, tx, hh * 0.92, tz, 0.048, 0.048, 6);
    }
  }
}

export function buildingColors(r: Rng) { return pickC(r, [0xf2d27a, 0xf29a8a, 0x8ac8e8, 0xa8d8a0]); }
export function pickC<T,>(r: Rng, a: readonly T[]): T { return a[Math.floor(r() * a.length) % a.length]; }
export { mulberry32, mixHex };
