import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batch, mulberry32, getBrasilMats, getBrasilToonGradientMap, getBrasilSunbeamMat, buildRidge, buildFarGround, mixHex, shade, type Rng } from './gfx';
import type { BrasilMapConfig, BrasilMapId } from './maps';
import * as P from './props';
import { applyWorldCurvatureToMaterial } from '../builders';

/**
 * AGENTE 2/3 — Compositores de cenário lateral por mapa (um "segmento ambiental" = slot de 15,6 m).
 * Contrato: grupo em coordenadas locais com z em [-7.8, 7.8]; x absoluto (lado esquerdo negativo).
 */
export const SLOT_LEN = 15.6;
export const SLOT_VARIANTS = 13;
const Z0 = -7.8, Z1 = 7.8;

interface TerrainOpts {
  hillAmp: number;
  waterBands?: Array<[number, number]>;
  flatUntilX?: number;
  seaFromX?: number;
  sandy?: boolean;
}

interface TerrainModel {
  ph: number;
  ph2: number;
  opts: TerrainOpts;
}

function makeTerrainModel(cfg: BrasilMapConfig, s: 1 | -1, v: number, opts: TerrainOpts): TerrainModel {
  const r = mulberry32(cfg.seed + v * 7 + (s > 0 ? 1 : 2));
  return { ph: r() * 6, ph2: r() * 6, opts };
}

function evalTerrainHeight(tm: TerrainModel, lx: number, lz: number): { h: number; inWater: boolean } {
  const { ph, ph2, opts } = tm;
  if (opts.seaFromX !== undefined) {
    // Descida suave da faixa de areia (x=16.2, y=0.22) para abaixo do nível do mar (x>=seaFromX+1.5, y=-0.38)
    const t = THREE.MathUtils.smoothstep(lx, 16.2, opts.seaFromX + 1.4);
    return { h: THREE.MathUtils.lerp(0.22, -0.38, t), inWater: lx >= opts.seaFromX };
  }
  const taper = Math.min(1, Math.max(0, (SLOT_LEN / 2 - Math.abs(lz)) / 3));
  const flatStart = opts.flatUntilX ?? 16.2;
  const away = Math.min(1, Math.max(0, (lx - flatStart) / 38));
  const edgeFade = 1 - THREE.MathUtils.smoothstep(lx, 88, 110);
  let h =
    0.2 +
    edgeFade * opts.hillAmp * away * (Math.sin(lx * 0.09 + ph) * Math.cos(lz * 0.35 + ph2) * 0.5 + 0.5) * (0.35 + 0.65 * taper) +
    edgeFade * opts.hillAmp * 0.35 * Math.sin(lx * 0.05 + ph2) * away;
  let inWater = false;
  if (opts.waterBands) {
    for (const [w0, w1] of opts.waterBands) {
      if (lx > w0 && lx < w1) {
        h = -0.22;
        inWater = true;
        break;
      } else if (lx > w0 - 3.2 && lx < w1 + 3.2) {
        const dEdge = lx <= w0 ? (w0 - lx) / 3.2 : (lx - w1) / 3.2;
        h = Math.min(h, THREE.MathUtils.lerp(-0.18, Math.max(0.14, h), THREE.MathUtils.smoothstep(dEdge, 0, 1)));
      }
    }
  }
  return { h, inWater };
}

type Ctx = {
  b: Batch;
  r: Rng;
  s: 1 | -1;
  v: number;
  cfg: BrasilMapConfig;
  groundY: (x: number, z: number) => number;
};
const zr = (r: Rng, pad = 0.6) => Z0 + pad + r() * (SLOT_LEN - pad * 2);
const xr = (c: Ctx, a: number, b2: number) => c.s * (a + c.r() * (b2 - a));

/** terreno lateral com colinas suaves (bordas em z coincidem entre slots => sem emendas) */
function buildTerrain(cfg: BrasilMapConfig, s: 1 | -1, tm: TerrainModel): THREE.Mesh {
  const x0 = 16.2, x1 = 110;
  const nx = 24, nz = 6;
  const g = new THREE.PlaneGeometry(x1 - x0, SLOT_LEN + 0.04, nx, nz);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const { ph, opts } = tm;
  const c1 = new THREE.Color(cfg.ground), c2 = new THREE.Color(cfg.ground2), water = new THREE.Color(0x2fa0c8);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i) + (x0 + x1) / 2; // 16.2..110
    const lz = p.getZ(i);
    const { h, inWater } = evalTerrainHeight(tm, lx, lz);
    let c = c1.clone().lerp(c2, Math.sin(lx * 0.2 + lz * 0.3 + ph) * 0.5 + 0.5);
    if (opts.sandy) c.lerp(new THREE.Color(0xffffff), 0.1 * Math.sin(lx * 0.4 + ph));
    if (inWater && opts.seaFromX === undefined) {
      c = water.clone().lerp(new THREE.Color(cfg.horizon), 0.14 + 0.08 * Math.sin(lz));
    }
    p.setX(i, s * lx);
    p.setY(i, h);
    p.setZ(i, lz);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  if (s < 0) {
    // inverte winding quando espelha
    const idx = g.index!;
    for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, terrainMat());
  m.receiveShadow = false;
  return m;
}
let _terrainMat: THREE.Material | null = null;
function terrainMat() {
  if (!_terrainMat) { _terrainMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getBrasilToonGradientMap() }); applyWorldCurvatureToMaterial(_terrainMat); }
  return _terrainMat;
}

/** Raios de luz volumétricos ("god rays") atravessando as frestas do dossel na Amazônia (sem contorno preto). */
function buildAmazoniaSunbeams(cfg: BrasilMapConfig, s: 1 | -1, v: number): THREE.Mesh | null {
  const r = mulberry32(cfg.seed * 37 + v * 193 + (s > 0 ? 41 : 13));
  const geos: THREE.BufferGeometry[] = [];
  const count = v % 2 === 0 ? 2 : 1;
  const basePlane = new THREE.PlaneGeometry(1, 1, 1, 1);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  // Sol na Amazônia vem de [-22, 52, -38] => inclinação suave para +X conforme desce
  const tiltZ = -0.34;
  for (let i = 0; i < count; i++) {
    const bx = s * (0.8 + r() * 4.2);
    const bz = Z0 + 2.4 + (i + 0.5) * ((SLOT_LEN - 4.8) / count) + (r() - 0.5) * 1.8;
    const beamH = 14.8 + r() * 2.4;
    const beamW = 3.2 + r() * 2.2;
    const midY = 1.0 + beamH * 0.5;
    // Dois planos cruzados em Y para dar volume suave vistos de frente pela câmera
    for (const yaw of [-0.42, 0.42]) {
      const g = basePlane.clone();
      e.set(0.12, yaw + (r() - 0.5) * 0.16, tiltZ, 'YXZ');
      q.setFromEuler(e);
      pos.set(bx, midY, bz);
      scl.set(beamW, beamH, 1);
      m4.compose(pos, q, scl);
      g.applyMatrix4(m4);
      geos.push(g);
    }
  }
  basePlane.dispose();
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, getBrasilSunbeamMat());
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  mesh.userData.isSunbeam = true;
  return mesh;
}

/* ============================ COMPOSITORES ============================ */
function amazonia(c: Ctx) {
  const { b, r, s, v } = c;
  // Margem super volumosa e diversa: gramas densas, samambaias, orelha-de-elefante, helicônias, bromélias e arbustos (|x| >= 8.6!)
  for (let i = 0; i < 7; i++) P.jungleGrassCluster(b, r, xr(c, 8.6, 15.6), zr(r), 0.95 + r() * 0.65);
  for (let i = 0; i < 9; i++) P.fern(b, r, xr(c, 9.2, 16.0), zr(r), 1.0 + r() * 0.7);
  for (let i = 0; i < 4; i++) P.elephantEar(b, r, xr(c, 9.6, 16.4), zr(r), 0.95 + r() * 0.6);
  for (let i = 0; i < 3; i++) P.heliconiaCluster(b, r, xr(c, 9.4, 15.8), zr(r), 0.95 + r() * 0.5);
  for (let i = 0; i < 4; i++) P.bromelia(b, r, xr(c, 8.9, 14.8), zr(r), 0.9 + r() * 0.55);
  for (let i = 0; i < 5; i++) P.bush(b, r, xr(c, 9.8, 16.8), zr(r), 1.05 + r() * 0.85, P.GREENS, [0xff4a6a, 0xffc83a, 0xff8a2a][i % 3]);
  if (r() < 0.55) P.rock(b, r, xr(c, 10.4, 14.0), zr(r), 0.9, 0x5c6858);

  // DUAS árvores amazônicas colossais de margem (|x| >= 12.2) formando o TÚNEL DE DOSSEL sobre a estrada!
  const arch1 = P.canopyArch(b, r, s * (12.4 + r() * 2.2), Z0 + 3.6 + (r() - 0.5) * 1.8, s, v * 2, 1.12 + r() * 0.24);
  const arch2 = P.canopyArch(b, r, s * (12.8 + r() * 2.4), Z1 - 3.6 + (r() - 0.5) * 1.8, s, v * 2 + 1, 1.10 + r() * 0.25);

  // Macaco empoleirado EXATAMENTE no galho real da árvore (araras 3D animadas agora voam pelo dossel!)
  if (r() < 0.48) {
    P.monkeyOnBranch(b, r, arch1.perchX, arch1.perchY, arch1.perchZ, 1.05);
  }
  if (r() < 0.35) {
    P.macaw(b, arch2.perchX, arch2.perchY, arch2.perchZ, 1.2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  }

  // Floresta densa média — árvores gigantes 15–24m cobrindo todo o horizonte lateral
  for (let i = 0; i < 3; i++) {
    P.giantRainTree(b, r, xr(c, 19 + i * 7.5, 27 + i * 8), zr(r, 1.5), 1.1 + r() * 0.45, 1.05 + r() * 0.22);
  }
  // Sub-bosque interno volumoso e palmeiras altas (bem dentro da mata, nunca invadindo a pista!)
  for (let i = 0; i < 5; i++) P.jungleGrassCluster(b, r, xr(c, 17, 36), zr(r), 1.2 + r() * 0.8);
  for (let i = 0; i < 5; i++) P.fern(b, r, xr(c, 18, 42), zr(r), 1.2 + r() * 0.9);
  for (let i = 0; i < 3; i++) P.elephantEar(b, r, xr(c, 18, 34), zr(r), 1.2 + r() * 0.7);
  for (let i = 0; i < 6; i++) P.bush(b, r, xr(c, 20, 54), zr(r), 1.45 + r() * 1.35, P.GREENS, r() < 0.45 ? 0xff3a5a : 0xffd02a);
  for (let i = 0; i < 3; i++) P.palm(b, r, xr(c, 22, 58), zr(r), 8.5 + r() * 5.5, 1.2, 0x7a5c3c, 0x268838, 0.18);
  // Árvores emergentes colossais ao fundo
  for (let i = 0; i < 2; i++) P.giantRainTree(b, r, xr(c, 48 + i * 20, 64 + i * 22), zr(r, 2), 1.65 + r() * 0.65, 1.35);
  // Poças de água/lama escura sombreadas na margem (acima do acostamento y=0.22)
  if (r() < 0.65) b.disc('glass', 0x3b2c1a, s * (10.5 + r() * 3.0), 0.26, zr(r), 1.2 + r() * 0.8, 0.68, 16);
}

function sertao(c: Ctx) {
  const { b, r, s, v } = c;
  // Cenário sertanejo ABERTO e quente: poucos arbustos secos e cactos bem espaçados/afastados da pista!
  for (let i = 0; i < 2; i++) {
    P.dryShrub(b, r, xr(c, 13, 34), zr(r), 0.85 + r() * 0.65, P.pickC(r, [0x9e6a32, 0xb87e3c, 0x7c5428]));
  }
  // Apenas 0–1 mandacaru e 0–1 xique-xique por slot, afastados da pista (|x| >= 15..52)
  if (r() < 0.52) P.mandacaru(b, r, xr(c, 16, 48), zr(r, 1.2), 0.9 + r() * 0.65);
  if (r() < 0.42) P.xiqueXique(b, r, xr(c, 15, 38), zr(r, 1.0), 0.85 + r() * 0.55);
  if (v % 3 === 1) P.mandacaru(b, r, xr(c, 46, 74), zr(r, 1.5), 1.3 + r() * 0.7);
  for (let i = 0; i < 2; i++) {
    P.rock(b, r, xr(c, 12, 42), zr(r), 0.8 + r() * 1.2, P.pickC(r, [0xb86e3e, 0xa25b32, 0xc87f48]));
  }
  // Povoado espaçado: casa de taipa + cerca bem recuada + caixa-d'água
  if (v % 3 === 0) {
    P.taipaHouse(b, r, s * (26 + r() * 8), zr(r, 3.2), 1 + r() * 0.2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    P.wireFence(b, s * 19.5, Z0, Z1);
  }
  if (v % 4 === 1) P.waterTower(b, r, s * 36, zr(r, 3), 1);
  if (v % 3 === 0) P.utilityPole(b, s * 8.4, zr(r, 3));
  if (r() < 0.65) P.acaciaTree(b, r, xr(c, 26, 58), zr(r), 0.95 + r() * 0.65, 0x8d8838);
  for (let i = 0; i < 2; i++) P.rock(b, r, xr(c, 44, 90), zr(r), 2.8 + r() * 4.2, 0xb06338);
  // Morro com formação rochosa alaranjada ao fundo
  if (v % 3 === 0) {
    const mx = xr(c, 54, 82), mz = zr(r, 2);
    const my = c.groundY(mx, mz);
    b.blob('solid', 0xb65e32, mx, my + 2.0, mz, 9.5, 0.55, 2);
    b.blob('solid', 0xc9703c, mx + s * 3, my + 3.0, mz + 1, 5.2, 0.88, 4);
    P.rock(b, r, mx - s * 4, mz - 2, 3.2, 0x99522e);
  }
}

function saopaulo(c: Ctx) {
  const { b, r, s, v } = c;
  // Calçada: postes, árvores urbanas bem alinhadas sem sobrepor postes nem placa
  P.utilityPole(b, s * 6.6, Z0 + 2.4, 8.5, 0x5a5a62);
  P.utilityPole(b, s * 6.6, Z1 - 2.4, 8.5, 0x5a5a62);
  for (const tz of [Z0 + 4.8, Z1 - 4.8]) {
    const tx = s * 9.0;
    b.cyl('solid', 0x6a4a30, tx, 0, tz, 0.14, 0.2, 3.2, 8);
    for (let k = 0; k < 4; k++) {
      b.blob('leaf', P.pickC(r, [0x3a9a4a, 0x4aaa52, 0x2f8a40]), tx + (r() - 0.5) * 1.2, 3.6 + r() * 1.2, tz + (r() - 0.5) * 1.2, 1.15 + r() * 0.5, 0.8, k + v);
    }
  }
  // 1ª linha de prédios modulares alinhados à calçada sem sobreposição
  let z = Z0 + 0.15;
  let acc = 0;
  while (z < Z1 - 3.2 && acc < 3) {
    const remain = Z1 - 0.15 - z;
    const w = Math.min(remain, 5.2 + r() * 2.4);
    if (w < 4.2) break;
    const d = 10 + r() * 5.5;
    const floors = 6 + Math.floor(r() * 16);
    const style = Math.floor(r() * 8);
    P.modernTower(b, r, s * (17.6 + d / 2), z + w / 2, d, w, floors, style);
    z += w + 0.35;
    acc++;
  }
  // 2ª linha: torres altas atrás com espaçamento em Z para não interpenetrar
  P.modernTower(b, r, s * (46 + r() * 14), Z0 + 3.8 + (r() - 0.5) * 1.5, 13 + r() * 5, 11 + r() * 4, 14 + Math.floor(r() * 22), v % 8);
  P.modernTower(b, r, s * (50 + r() * 16), Z1 - 3.8 + (r() - 0.5) * 1.5, 13 + r() * 5, 11 + r() * 4, 16 + Math.floor(r() * 24), (v + 1) % 8);
  P.modernTower(b, r, s * (84 + r() * 10), zr(r, 4), 16, 15, 28 + Math.floor(r() * 20), (v + 3) % 8);
  // Placa comercial: MESMO sz para poste, painel colorido e tela luminosa (ZERO flutuação!)
  const signCol = P.pickC(r, [0xe8442e, 0xffc82a, 0x2ea8e8, 0x4ac86a, 0xf06aa8]);
  const sz = (r() - 0.5) * 2.2; // centro do slot, longe dos postes em ±5.4 e árvores em ±3.0
  b.cyl('solid', 0x4a4a52, s * 7.3, 0, sz, 0.08, 0.09, 4.7, 6);
  b.box('solid', signCol, s * 7.3, 4.6, sz, 0.14, 1.4, 2.5);
  b.box('glow', 0xffffff, s * 7.3 + (s > 0 ? -0.09 : 0.09), 4.9, sz, 0.03, 0.55, 1.85);
  if (v % 5 === 0) {
    b.cyl('solid', 0xd33a2a, s * 62, 0, 5.5, 0.4, 0.9, 40, 6);
    b.sph('glow', 0xff3b2f, s * 62, 40.3, 5.5, 0.55);
  }
}

function pantanal(c: Ctx) {
  const { b, r, s, v } = c;
  // Faixa alagada próxima (acima do acostamento y=0.22 => y=0.26, zero z-fighting!)
  const nearWaterX = s * (13.4 + r() * 1.4);
  const nearWaterZ = zr(r, 2.2);
  P.waterPatch(b, nearWaterX, nearWaterZ, 6.2 + r() * 2.4, 8.5 + r() * 2.5, 0x3aa8c8, 0.26);
  for (let i = 0; i < 6; i++) {
    P.lily(b, r, nearWaterX + (r() - 0.5) * 4.4, nearWaterZ + (r() - 0.5) * 6.0, 0.30);
  }
  // Lagoa externa contínua (terreno rebaixado em waterBands [[17, 56]] => h=-0.22, lâmina limpa em y=0.22!)
  const midWaterX = s * (32 + r() * 10);
  const midWaterZ = zr(r, 2.0);
  P.waterPatch(b, midWaterX, midWaterZ, 18 + r() * 8, 12 + r() * 2.5, 0x369ec2, 0.22);
  for (let i = 0; i < 5; i++) {
    P.lily(b, r, midWaterX + (r() - 0.5) * 11, midWaterZ + (r() - 0.5) * 8, 0.26);
  }
  for (let i = 0; i < 5; i++) P.cattail(b, r, xr(c, 9.2, 16.5), zr(r), 1.4 + r() * 1.1);
  for (let i = 0; i < 4; i++) P.grassTufts(b, r, xr(c, 8.2, 14.5), zr(r), 3, 0x7ac05a, 1.0);
  for (let i = 0; i < 2; i++) P.palm(b, r, xr(c, 58, 78), zr(r), 6.5 + r() * 4.5, 1.1, 0xa08a62, 0x3fa044, 0.18);
  for (let i = 0; i < 2; i++) P.acaciaTree(b, r, xr(c, 58, 86), zr(r), 1.1 + r() * 0.75, 0x4a9a45);
  for (let i = 0; i < 4; i++) P.grassTufts(b, r, xr(c, 58, 92), zr(r), 5, 0x8ac85a, 1.3);
  // Ilhotas firmes dentro da lagoa com palmeira + arara ocasional pousada no topo da palmeira (nunca flutuando!)
  if (v % 2 === 0) {
    const ix = xr(c, 26, 46), iz = zr(r, 2.2);
    b.blob('solid', 0x6ab04a, ix, 0.18, iz, 3.0, 0.34, 3);
    const palmTop = P.palm(b, r, ix, iz, 6.2, 1, 0xa08a62, 0x3fa044, 0.16);
    if (r() < 0.55) {
      P.macaw(b, palmTop.x, palmTop.y + 0.28, palmTop.z, 1.25, s > 0 ? -Math.PI / 2 : Math.PI / 2, [0x2a5cd8, 0x2248b8, 0xffc82a]);
    }
  }
  // Tuiuiú corrigido: 2 pernas, pescoço conectado, papo vermelho, cabeça preta e bico apontando para FRENTE!
  if (r() < 0.65) {
    const gx = xr(c, 11.5, 16.0), gz = zr(r, 1.5);
    const gy = 0.22;
    // duas pernas finas firmes na água/margem
    b.cyl('solid', 0x222226, gx - 0.08, gy, gz, 0.028, 0.03, 1.15, 5);
    b.cyl('solid', 0x222226, gx + 0.08, gy, gz, 0.028, 0.03, 1.15, 5);
    // corpo branco
    b.add('solid', COW_SPH, 0xf8f8f5, { x: gx, y: gy + 1.24, z: gz, sx: 0.26, sy: 0.26, sz: 0.44 });
    // pescoço branco -> anel vermelho do papo -> cabeça preta
    b.segment('solid', 0xf8f8f5, gx, gy + 1.32, gz + 0.24, gx, gy + 1.72, gz + 0.36, 0.065, 0.085, 6);
    b.segment('solid', 0xe83834, gx, gy + 1.70, gz + 0.36, gx, gy + 1.94, gz + 0.40, 0.072, 0.078, 7);
    b.sph('solid', 0x1e1e22, gx, gy + 2.02, gz + 0.42, 0.10);
    // bico preto pontudo apontando PARA FRENTE (+Z, levemente inclinado para baixo)
    b.segment('solid', 0x1e1e22, gx, gy + 2.02, gz + 0.48, gx, gy + 1.94, gz + 1.00, 0.006, 0.052, 6);
  }
  // Casa de pescador sobre palafita com pilares fincados fundo abaixo do espelho d'água
  if (v % 6 === 3) {
    const hx = xr(c, 22, 32), hz = zr(r, 3.0);
    for (const [dx, dz] of [[-1.8, -1.5], [1.8, -1.5], [-1.8, 1.5], [1.8, 1.5]]) {
      b.cyl('solid', 0x6a4a2a, hx + dx, -0.3, hz + dz, 0.11, 0.12, 1.92, 6);
    }
    b.box('solid', 0x7c5a34, hx, 1.52, hz, 4.7, 0.14, 3.9);
    b.box('solid', 0xe8c88a, hx, 1.66, hz, 4.4, 2.2, 3.6);
    P.tileRoof(b, hx, 3.86, hz, 4.4, 3.6, 1.3, 0xb4552e);
  }
}

function lencois(c: Ctx) {
  const { b, r, s, v } = c;
  const hasNearLagoon = v % 2 === 0;
  const hasMidLagoon = v % 3 === 1;
  // Lagoas azuis cristalinas assentadas nas bacias esculpidas pelo terreno (zero z-fighting!)
  if (hasNearLagoon) {
    P.waterPatch(b, s * (25 + r() * 4), zr(r, 2.4), 12 + r() * 5, 8 + r() * 3.5, P.pickC(r, [0x24b4dc, 0x26c6aa, 0x329ce2]), 0.24);
  }
  if (hasMidLagoon) {
    P.waterPatch(b, s * (46 + r() * 6), zr(r, 2.4), 16 + r() * 5, 10 + r() * 2.5, 0x2fc2cc, 0.24);
  }
  // Dunas brancas posicionadas fora das faixas de lagoa para enquadrar a água sem cobri-la
  if (!hasNearLagoon) {
    P.dune(b, r, xr(c, 24, 36), zr(r, 1), 14 + r() * 10, 3.2 + r() * 3.5, P.pickC(r, [0xfbf5e2, 0xf3ebd2, 0xffffff]));
  }
  if (!hasMidLagoon) {
    P.dune(b, r, xr(c, 42, 60), zr(r, 1), 16 + r() * 12, 4.5 + r() * 4.5, P.pickC(r, [0xfbf5e2, 0xf3ebd2, 0xffffff]));
  }
  P.dune(b, r, xr(c, 72, 102), zr(r, 1), 26, 8.5 + r() * 5.5, 0xf6eed6);
  for (let i = 0; i < 5; i++) P.grassTufts(b, r, xr(c, 8.5, 16.2), zr(r), 3, P.pickC(r, [0x9aa860, 0x7a9a50, 0xb0a860]), 0.85);
  for (let i = 0; i < 2; i++) P.bush(b, r, xr(c, 9.5, 16.0), zr(r), 0.75 + r() * 0.5, [0x5a8a4a, 0x6a9a50, 0x7a8a40], r() < 0.4 ? 0xffd02a : null);
  if (v % 3 === 2) P.palm(b, r, xr(c, 16, 22), zr(r), 7 + r() * 3, 1, 0xa08a62, 0x4fb04a, 0.2);
  // Comunidade distante: casinhas brancas assentadas EXATAMENTE na altura do terreno (nunca flutuando!)
  if (v % 4 === 1) {
    for (let i = 0; i < 3; i++) {
      const hx = xr(c, 64, 86), hz = Z0 + 2.5 + i * 5.0 + (r() - 0.5) * 1.2;
      const hy = c.groundY(hx, hz) - 0.22;
      b.box('solid', 0xfff6e0, hx, hy, hz, 3.0, 2.2, 3.0);
      b.cone('solid', 0xc8a050, hx, hy + 2.2, hz, 2.5, 1.45, 4);
    }
  }
  P.rock(b, r, xr(c, 9, 16), zr(r), 0.5, 0xd8cfae);
  if (r() < 0.3) P.wireFence(b, s * 9.5, Z0, Z1);
}

function cerrado(c: Ctx) {
  const { b, r, s, v } = c;
  for (let i = 0; i < 5; i++) P.grassTufts(b, r, xr(c, 8.5, 36), zr(r), 4, P.pickC(r, [0xc8b050, 0xb0b84a, 0xd8c060]), 1.05);
  for (let i = 0; i < 3; i++) P.twistedCerradoTree(b, r, xr(c, 9.5, 38), zr(r), 0.9 + r() * 0.75);
  for (let i = 0; i < 3; i++) P.rock(b, r, xr(c, 9.5, 46), zr(r), 0.8 + r() * 1.5, P.pickC(r, [0xb08060, 0xa07050, 0x9a8a78]));
  // Veredas: buritis junto à lagoa limpa em bacia esculpida
  if (v % 3 !== 2) {
    const vx = s * (25 + r() * 4), vz = zr(r, 2.2);
    P.waterPatch(b, vx, vz, 9.5, 9.5, 0x4ab0c8, 0.23);
    for (let i = 0; i < 4; i++) P.buriti(b, r, xr(c, 17, 20), zr(r, 1), 0.9 + r() * 0.35);
  }
  if (v % 4 === 0) for (let i = 0; i < 2; i++) P.dryShrub(b, r, xr(c, 9, 18), zr(r), 1, 0xa8883a);
  // Paredão / chapada de arenito com altura `mh` coerente para topo, vegetação e cachoeira!
  if (v % 2 === 1) {
    const mx = xr(c, 52, 78), mz = zr(r, 3.0);
    const mh = 14 + r() * 8;
    const baseY = Math.max(0, c.groundY(mx, mz) - 0.6);
    const topY = baseY + mh;
    b.cyl('solid', 0xc4825a, mx, baseY, mz, 7.2, 9.6, mh, 14);
    b.cyl('solid', 0xd89a6a, mx, topY - 0.1, mz, 7.6, 7.2, 1.0, 14);
    b.blob('leaf', 0x6a8a3a, mx, topY + 1.0, mz, 6.6, 0.16, 2);
    if (v % 4 === 1) {
      // Cachoeira contínua do topo do paredão até a lagoa na base (sem cortar no meio!)
      const poolX = mx - s * 9.8;
      const poolY = Math.max(0.28, c.groundY(poolX, mz) + 0.14);
      const fallTop = topY + 0.45;
      const fallH = Math.max(4, fallTop - poolY);
      b.box('glow', 0xeaf8ff, mx - s * 7.55, poolY, mz, 0.45, fallH, 1.55);
      // Espuma na queda d'água e lagoa azul na base
      b.blob('glow', 0xffffff, mx - s * 8.1, poolY + 0.4, mz, 1.35, 0.45, 3);
      b.disc('glass', 0x5cc8e6, poolX, poolY, mz, 3.8, 0.82, 18);
    }
  }
  for (let i = 0; i < 2; i++) P.acaciaTree(b, r, xr(c, 34, 78), zr(r), 1.15 + r() * 0.75, 0x9aa84a);
}

function minas(c: Ctx) {
  const { b, r, s, v } = c;
  // Muro de pedra + casarões coloridos e igreja barroca assentados no platô plano (flatUntilX = 40!)
  b.box('solid', 0x9a9486, s * 16.8, 0, 0, 0.7, 1.1, SLOT_LEN);
  for (let i = 0; i < 6; i++) b.box('solid', shade(0x9a9486, 1.1), s * 16.8, 1.1, Z0 + 1.2 + i * 2.6, 0.9, 0.18, 1.4);
  let z = Z0 + 0.15;
  const ry = s > 0 ? -Math.PI / 2 : Math.PI / 2; // fachada virada para a pista
  let n = 0;
  while (z < Z1 - 3 && n < 3) {
    const remain = Z1 - 0.15 - z;
    const w = Math.min(remain, 4.9 + r() * 2.1);
    if (w < 3.6) break;
    const floors = 1 + Math.floor(r() * 3);
    P.coloredFacade(b, r, s * (21.2 + r() * 1.2), z + w / 2, w, 6.8 + r() * 1.8, floors, ry);
    z += w + 0.2;
    n++;
  }
  if (v % 4 === 2) P.baroqueChurch(b, r, s * 34, zr(r, 4.5), 1.08);
  for (let i = 0; i < 2; i++) P.eucalipto(b, r, xr(c, 42, 74), zr(r), 1.1 + r() * 0.6);
  for (let i = 0; i < 4; i++) {
    P.bush(b, r, xr(c, 9.5, 15.2), zr(r), 0.8 + r() * 0.45, [0x4a9a45, 0x5aaa4a, 0x3f8a40], r() < 0.6 ? P.pickC(r, [0xff6a8a, 0xffd02a, 0xffffff]) : null);
  }
  P.utilityPole(b, s * 7.2, Z0 + 3.2, 7, 0x6a4a30);
  // Lampião colonial corrigido: MESMO lz no poste, lanterna e chapéu (ZERO flutuação!)
  const lz = Z1 - 3.6 + (r() - 0.5) * 1.4;
  b.cyl('solid', 0x2a2a32, s * 7.4, 0, lz, 0.06, 0.09, 3.4, 6);
  b.box('glow', 0xffe9a8, s * 7.4, 3.4, lz, 0.32, 0.46, 0.32);
  b.cone('solid', 0x222228, s * 7.4, 3.86, lz, 0.34, 0.26, 4);
  // Morros verdes com matas: argumento `y` corrigido (assentados sobre a encosta real!)
  for (let i = 0; i < 2; i++) {
    const hx = xr(c, 58, 96), hz = zr(r, 2);
    const hy = c.groundY(hx, hz) + 1.8;
    b.blob('leaf', P.pickC(r, [0x4a9a4a, 0x5aa850, 0x3f8a46]), hx, hy, hz, 14 + r() * 9, 0.52, i + v);
  }
}

function floripa(c: Ctx) {
  const { b, r, s, v } = c;
  const seaSide = s > 0; // mar à direita, morros/casas à esquerda
  if (seaSide) {
    for (let i = 0; i < 3; i++) P.coqueiro(b, r, s * (9.5 + r() * 5.8), zr(r), 6.2 + r() * 3.0, 1);
    for (let i = 0; i < 3; i++) P.grassTufts(b, r, xr(c, 9.2, 16.0), zr(r), 4, 0x8aa850, 0.8);
    if (v % 3 === 0) P.kiosk(b, r, s * 14.0, zr(r, 2.5), -Math.PI / 2); // balcão virado para a avenida!
    for (let i = 0; i < 2; i++) P.umbrella(b, r, s * (14.2 + r() * 3.8), zr(r), 1);
    if (v % 4 === 1) P.lifeguardPost(b, s * 16.8, zr(r, 3));
    // Mar turquesa com água rasa e faixa de espuma (terreno desce abaixo do mar em seaFromX=20.5!)
    b.add('glass', SEA_PLANE, 0x1fb0d8, { x: 65.5 * s, y: 0.04, z: 0, rx: -Math.PI / 2, sx: 90, sy: SLOT_LEN + 0.06 });
    b.add('glass', SEA_PLANE, 0x7ce2ee, { x: 23.0 * s, y: 0.06, z: 0, rx: -Math.PI / 2, sx: 5.4, sy: SLOT_LEN + 0.06 });
    b.add('solid', SEA_PLANE, 0xffffff, { x: 20.6 * s, y: 0.09, z: 0, rx: -Math.PI / 2, sx: 0.9, sy: SLOT_LEN + 0.06 });
    if (v % 3 !== 1) P.sailBoat(b, r, s * (34 + r() * 30), 0.06, zr(r, 2.2), 1.3 + r() * 0.45, r() * Math.PI * 2);
    if (v % 5 === 2) {
      // Ilha costeira verde com faixa de areia bem assentada no mar
      b.blob('solid', 0xf0e4c6, s * 72, -0.3, 0, 17, 0.25, 2);
      b.blob('leaf', 0x3b8a4a, s * 72, 2.4, 0, 14, 0.62, 5);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      P.beachHouse(b, r, s * (22 + r() * 5), Z0 + 2.6 + i * 5.2 + (r() - 0.5) * 0.7, 0.92 + r() * 0.24, Math.PI / 2);
    }
    for (let i = 0; i < 4; i++) {
      P.bush(b, r, xr(c, 9.2, 16.2), zr(r), 0.85 + r() * 0.45, [0x4aa858, 0x58b85a], r() < 0.6 ? P.pickC(r, [0xff6a8a, 0xffffff, 0xffd02a]) : null);
    }
    for (let i = 0; i < 3; i++) P.coqueiro(b, r, s * (11.5 + r() * 22), zr(r), 7 + r() * 3, 1);
    // Morros verdes com matas: argumento `y` corrigido!
    for (let i = 0; i < 2; i++) {
      const hx = xr(c, 54, 92), hz = zr(r, 3);
      const hy = c.groundY(hx, hz) + 2.0;
      b.blob('leaf', P.pickC(r, [0x3f8a4a, 0x4a9a50, 0x2f7a46]), hx, hy, hz, 15 + r() * 10, 0.56, i + v);
    }
    P.utilityPole(b, s * 7.2, zr(r, 3), 7.5, 0x7a6a58);
  }
}
const SEA_PLANE = new THREE.PlaneGeometry(1, 1);

function pampa(c: Ctx) {
  const { b, r, s, v } = c;
  for (let i = 0; i < 6; i++) P.grassTufts(b, r, xr(c, 8.5, 42), zr(r), 4, P.pickC(r, [0x7ac84a, 0x68b840, 0x92c850]), 0.7);
  P.wireFence(b, s * 9.5, Z0, Z1);
  if (v % 2 === 0) P.fenceRun(b, s * 17.5, Z0, Z1, 0x8a6a3e, 1.3, 3);
  for (let i = 0; i < 2; i++) P.acaciaTree(b, r, xr(c, 13, 66), zr(r), 1 + r() * 1.1, P.pickC(r, [0x5a9a3a, 0x6aaa44]));
  if (v % 5 === 1) P.eucalipto(b, r, xr(c, 22, 42), zr(r), 1.3);
  if (v % 6 === 2) P.araucaria(b, r, xr(c, 48, 76), zr(r), 1.15);
  if (v % 4 === 0) P.siloAndBarn(b, r, s * (34 + r() * 8), zr(r, 4.5), 1.0 + r() * 0.25, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  if (v % 6 === 3) P.taipaHouse(b, r, s * 28, zr(r, 3), 1.25, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  if (v % 3 === 2) P.waterPatch(b, s * (34 + r() * 8), zr(r, 2.2), 14 + r() * 5, 9, 0x4aa0c8, 0.23); // açude em bacia limpa
  // Gado assentado na altura exata do terreno, patas conectadas ao corpo e pescoço conectando cabeça!
  if (r() < 0.48 && v % 3 !== 2) {
    const ax = xr(c, 12, 26), az = zr(r, 1.8);
    const gy = c.groundY(ax, az);
    const cow = P.pickC(r, [0xf5f0e8, 0x2c2c30, 0x8a5a38]);
    // 4 patas da grama até dentro do tronco (zero vão!)
    for (const [dx, dz] of [[-0.28, -0.52], [0.28, -0.52], [-0.28, 0.50], [0.28, 0.50]]) {
      b.cyl('solid', shade(cow, 0.72), ax + dx, gy - 0.06, az + dz, 0.075, 0.085, 0.98, 6);
    }
    // tronco
    b.add('solid', COW_SPH, cow, { x: ax, y: gy + 1.04, z: az, sx: 0.50, sy: 0.52, sz: 0.96 });
    // pescoço conectando o tronco à cabeça
    b.segment('solid', cow, ax, gy + 1.08, az + 0.68, ax, gy + 1.24, az + 1.06, 0.20, 0.26, 7);
    // cabeça + focinho + chifres + rabo
    b.sph('solid', cow, ax, gy + 1.26, az + 1.12, 0.27);
    b.sph('solid', shade(cow, 0.84), ax, gy + 1.20, az + 1.34, 0.16);
    b.segment('solid', 0xe8dfd0, ax - 0.16, gy + 1.44, az + 1.08, ax - 0.32, gy + 1.58, az + 1.12, 0.02, 0.045, 5);
    b.segment('solid', 0xe8dfd0, ax + 0.16, gy + 1.44, az + 1.08, ax + 0.32, gy + 1.58, az + 1.12, 0.02, 0.045, 5);
    b.segment('solid', shade(cow, 0.68), ax, gy + 1.12, az - 0.88, ax, gy + 0.64, az - 1.04, 0.025, 0.045, 5);
  }
  P.utilityPole(b, s * 7.4, zr(r, 3), 7.2, 0x6a4a30);
}
const COW_SPH = new THREE.SphereGeometry(1, 10, 8);

const COMPOSERS: Record<BrasilMapId, (c: Ctx) => void> = { amazonia, sertao, saopaulo, pantanal, lencois, cerrado, minas, floripa, pampa };
const HILL: Record<BrasilMapId, number> = { amazonia: 2.4, sertao: 2.2, saopaulo: 0, pantanal: 0.5, lencois: 3.5, cerrado: 2.0, minas: 5.0, floripa: 2.2, pampa: 4.2 };

function getTerrainOpts(cfg: BrasilMapConfig, s: 1 | -1, variant: number): TerrainOpts {
  const opts: TerrainOpts = {
    hillAmp: HILL[cfg.id],
    sandy: cfg.id === 'lencois' || cfg.id === 'floripa',
  };
  if (cfg.id === 'pantanal') {
    opts.waterBands = [[17, 56]];
  } else if (cfg.id === 'lencois') {
    const bands: Array<[number, number]> = [];
    if (variant % 2 === 0) bands.push([18, 36]);
    if (variant % 3 === 1) bands.push([38, 60]);
    if (bands.length) opts.waterBands = bands;
  } else if (cfg.id === 'cerrado') {
    if (variant % 3 !== 2) opts.waterBands = [[18, 35]];
  } else if (cfg.id === 'minas') {
    opts.flatUntilX = 40;
  } else if (cfg.id === 'floripa') {
    if (s > 0) opts.seaFromX = 20.5;
    else opts.flatUntilX = 30;
  } else if (cfg.id === 'pampa') {
    if (variant % 4 === 0 || variant % 6 === 3) opts.flatUntilX = 48;
    else if (variant % 3 === 2) opts.waterBands = [[24, 52]];
  }
  return opts;
}

export function buildSceneSlot(cfg: BrasilMapConfig, variant: number, side: 'left' | 'right'): THREE.Group {
  const s: 1 | -1 = side === 'left' ? -1 : 1;
  const r = mulberry32(cfg.seed * 131 + variant * 977 + (s > 0 ? 17 : 5));
  const tm = makeTerrainModel(cfg, s, variant, getTerrainOpts(cfg, s, variant));
  const groundY = (ax: number, az: number): number => {
    const lx = Math.abs(ax);
    if (lx <= 16.5) return 0.22;
    return evalTerrainHeight(tm, lx, az).h;
  };
  const b = new Batch();
  const ctx: Ctx = { b, r, s, v: variant, cfg, groundY };
  COMPOSERS[cfg.id](ctx);
  const grp = b.build(false);
  const terrain = buildTerrain(cfg, s, tm);
  grp.add(terrain);
  if (cfg.id === 'amazonia') {
    const beams = buildAmazoniaSunbeams(cfg, s, variant);
    if (beams) grp.add(beams);
  }
  grp.userData.keepAllMeshesVisible = true;
  grp.userData.brasilSlot = true;
  return grp;
}

/** Fundo cinematográfico fixo: camadas de morros/chapadas + chão distante + silhuetas de prédios/torres. */
export function buildBackdrop(cfg: BrasilMapConfig): THREE.Group {
  const g = new THREE.Group();
  cfg.ridges.forEach((layer, i) => {
    const depth = i / Math.max(1, cfg.ridges.length - 1);
    g.add(buildRidge(layer, cfg.horizon, 0.18 + depth * 0.5, cfg.seed + i * 41));
  });
  g.add(buildFarGround(cfg));
  if (cfg.id === 'saopaulo') {
    // skyline distante
    const r = mulberry32(cfg.seed + 5);
    const b = new Batch();
    for (let i = 0; i < 46; i++) {
      const x = -260 + i * 11.5 + (r() - 0.5) * 6;
      if (Math.abs(x) < 10) continue;
      const w = 7 + r() * 8, h = 30 + r() * 80;
      b.box('solid', mixHex(P.pickC(r, [0x9fb4c8, 0xb8c4d0, 0xd8d0c0, 0x8aa0b8]), cfg.fogColor, 0.35), x, -2, -205 - r() * 40, w, h, w);
    }
    b.box('solid', 0xd8d8e0, -26, -2, -236, 1.4, 120, 1.4);
    b.box('solid', 0xe03a2a, -26, 100, -236, 1.5, 8, 1.5);
    g.add(b.build(false, false));
  }
  if (cfg.id === 'amazonia' || cfg.id === 'pantanal') {
    // árvores gigantes no horizonte
    const r = mulberry32(cfg.seed + 9);
    const b = new Batch();
    const count = cfg.id === 'amazonia' ? 44 : 36;
    const canopyCols = cfg.id === 'amazonia' ? [0x144e23, 0x1d6830, 0x267d38, 0x2f8f40] : P.GREENS;
    for (let i = 0; i < count; i++) {
      const x = -250 + r() * 500;
      if (Math.abs(x) < 18) continue;
      const z = -148 - r() * 72;
      const h = (cfg.id === 'amazonia' ? 28 : 22) + r() * 24;
      b.cyl('solid', 0x523928, x, -2, z, 1.3, 2.5, h, 7);
      for (let k = 0; k < 4; k++) b.blob('leaf', mixHex(P.pickC(r, canopyCols), cfg.fogColor, 0.34), x + (r() - 0.5) * 11, h + (r() - 0.3) * 5, z + (r() - 0.5) * 8, 9 + r() * 6, 0.56, k);
    }
    g.add(b.build(false, false));
  }
  if (cfg.id === 'floripa') {
    // oceano distante no horizonte
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 160), new THREE.MeshBasicMaterial({ color: 0x2ab6e0, fog: false }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.35, -170);
    sea.renderOrder = -2;
    g.add(sea);
  }
  void getBrasilMats;
  return g;
}
