import * as THREE from 'three';
import { applyWorldCurvatureToMaterial } from '../builders';
import { attachBrasilCartoonHull, buildBrasilSkyDome, buildCumulusLayer, createBrasilRoadTexture, createBrasilShoulderTexture, getBrasilToonGradientMap, mulberry32, shade, type Rng, type BrasilSky } from './gfx';
import type { BrasilMapConfig, BrasilMapId } from './maps';
import { buildBackdrop, buildSceneSlot, SLOT_VARIANTS } from './scenery';
import * as V from './vehicles';
import {
  createAnimatedAnimal,
  preloadAnimalsForMap,
  type AnimatedAnimalInstance,
  type AnimalModelKind,
} from '../../services/animalModelLoader';

/**
 * AGENTE 2 + 4 — Mundo procedural em linha reta, compartilhado pelos 9 mapas Brasil World.
 * Segmentos (estrada / obstáculos / veículos / ambiental / evento / transição), semente determinística,
 * pooling de objetos, streaming por distância e colisões.
 */
export interface BrasilPlayer {
  x: number;
  y: number;
  vy: number;
  isJumping: boolean;
  isRolling?: boolean;
  speed: number;
  invulnerableTimer: number;
}
export type BrasilEvent =
  | { type: 'hit'; reason: string; dmg: number; fatal: boolean; kind: string }
  | { type: 'splash'; x: number; z: number; intensity: number }
  | { type: 'bonus'; score: number; label: string }
  | { type: 'sfx'; name: string; pan?: number; gain?: number }
  | { type: 'trauma'; amount: number }
  | { type: 'bounce'; vy: number; color?: number }
  | { type: 'slow'; factor: number; duration: number }
  | { type: 'knock'; x: number; y: number; z: number; color?: number }
  | { type: 'leaf_ambush'; intensity: number };

interface Hz {
  id: number; kind: string; key: string; built: V.Built; dist: number; x: number; vx: number; vd: number;
  hw: number; hd: number; h: number; solid: boolean; roof: boolean; dmg: number; reason: string; hit: boolean; knock: number;
  t: number; state: string; ud: Record<string, any>; wheelR: number; collide: boolean; trigger?: number; scored: boolean; onRoof: boolean;
  // Física balística de knock-back 3D (Zero-GC) e suspensão de veículos pesados
  kbActive: boolean; kbVx: number; kbVy: number; kbVz: number; kbRx: number; kbRy: number; kbRz: number; kbY: number; kbTime: number;
  suspShake: number; suspDir: number; heavy: boolean;
}

const HEAVY_VEHICLES = new Set([
  'bus', 'truck', 'van', 'suv', 'sedan', 'hatch', 'taxi', 'beetle',
  'tractor', 'delivery', 'kombi', 'pickup', 'pickupWood', 'cart',
]);
const LIGHT_KNOCKABLES = new Set(['cone', 'cavalete', 'buoys', 'branch', 'crate', 'bike']);
const KNOCK_COLORS: Record<string, number> = {
  cone: 0xff6a1a, barrier: 0xe8442e, cavalete: 0xe8442e, rock: 0x9a9a92, log: 0x8a5a32,
  branch: 0x4aaa52, root: 0x6a4a30, hay: 0xe0c050, crate: 0xc89650, stonepile: 0xa8a090,
  buoys: 0xff5a1a, moto: 0xfde047, bike: 0x38bdf8,
};

const PAL = [0xe8442e, 0x2a8ae8, 0xf5f5f0, 0x2f2f36, 0xffc82a, 0x4ac86a, 0x9a9aa4, 0xf06aa8, 0xd8782a, 0x8a4ad8];
const VSPEC: Record<string, { hw: number; hd: number; h: number; roof: boolean; wr: number }> = {
  hatch: { hw: 0.90, hd: 1.85, h: 1.56, roof: true, wr: 0.32 }, sedan: { hw: 0.92, hd: 2.18, h: 1.52, roof: true, wr: 0.34 },
  taxi: { hw: 0.92, hd: 2.18, h: 1.54, roof: true, wr: 0.34 }, beetle: { hw: 0.86, hd: 1.98, h: 1.54, roof: true, wr: 0.3 },
  suv: { hw: 1.00, hd: 2.24, h: 1.96, roof: false, wr: 0.42 }, van: { hw: 1.02, hd: 2.45, h: 1.98, roof: false, wr: 0.36 },
  kombi: { hw: 1.02, hd: 2.45, h: 1.98, roof: false, wr: 0.36 }, delivery: { hw: 1.10, hd: 3.10, h: 2.60, roof: false, wr: 0.4 },
  bus: { hw: 1.32, hd: 5.15, h: 3.05, roof: false, wr: 0.5 }, truck: { hw: 1.24, hd: 4.10, h: 3.05, roof: false, wr: 0.5 },
  pickup: { hw: 1.00, hd: 2.50, h: 1.78, roof: false, wr: 0.42 }, pickupWood: { hw: 1.00, hd: 2.50, h: 1.78, roof: false, wr: 0.42 },
  tractor: { hw: 1.22, hd: 2.25, h: 2.72, roof: false, wr: 0.95 }, cart: { hw: 1.05, hd: 2.80, h: 1.50, roof: false, wr: 0.62 },
  moto: { hw: 0.42, hd: 1.05, h: 1.75, roof: false, wr: 0.36 }, bike: { hw: 0.38, hd: 0.96, h: 1.72, roof: false, wr: 0.36 },
};
const CRIT: Record<string, { hw: number; hd: number; h: number; speed: number }> = {
  capybara: { hw: 0.56, hd: 0.68, h: 0.92, speed: 3.0 }, tatu: { hw: 0.46, hd: 0.56, h: 0.56, speed: 4.2 }, ema: { hw: 0.48, hd: 0.66, h: 1.9, speed: 6.0 },
  cow: { hw: 0.72, hd: 0.96, h: 1.5, speed: 1.8 }, horse: { hw: 0.62, hd: 1.15, h: 2.0, speed: 5.0 }, dog: { hw: 0.38, hd: 0.52, h: 0.76, speed: 5.5 },
  ox: { hw: 0.85, hd: 1.15, h: 1.7, speed: 1.4 }, surfer: { hw: 0.50, hd: 0.48, h: 1.9, speed: 3.2 },
};

type Row = [string, number];
interface MapSpawn { statics: Row[]; vehicles: Array<[string, number, number]>; critters: Row[]; events: string[]; parked?: boolean }
export const BRASIL_MAP_SPAWNS: Record<BrasilMapId, MapSpawn> = {
  amazonia: { statics: [['log', 3], ['root', 3], ['rock', 2], ['mud', 4], ['puddle', 2], ['hole', 2], ['bush_trail', 3]], vehicles: [['pickup', 1, 6.5], ['moto', 1, 10]], critters: [['capybara', 2]], events: ['gator', 'gator', 'bridge', 'herd:capybara'] },
  sertao: { statics: [['rock', 3], ['log', 2], ['crate', 2], ['hole', 2], ['branch', 2], ['stonepile', 2]], vehicles: [['pickupWood', 3, 7], ['pickup', 2, 8], ['truck', 2, 9], ['moto', 2, 11], ['tractor', 1, 4], ['cart', 2, 3]], critters: [['tatu', 2]], events: ['buzzard_road', 'convoy', 'herd:tatu', 'buzzard_road', 'bridge'] },
  saopaulo: { statics: [['cone', 3], ['barrier', 2], ['cavalete', 3], ['hole', 2]], vehicles: [['hatch', 3, 0], ['sedan', 3, 0], ['suv', 2, 0], ['taxi', 3, 9], ['van', 2, 8], ['bus', 2, 8], ['moto', 2, 12], ['truck', 1, 8]], critters: [['dog', 1]], events: ['intersection', 'intersection', 'intersection', 'bridge'], parked: true },
  pantanal: { statics: [['log', 2], ['mud', 3], ['puddle', 3], ['root', 1], ['hole', 1]], vehicles: [['pickup', 1, 7], ['moto', 1, 10]], critters: [['capybara', 4]], events: ['herd:capybara', 'gator', 'bridge', 'lagoon'] },
  lencois: { statics: [['sandbump', 4], ['rock', 1], ['hole', 1], ['puddle', 2], ['branch', 1]], vehicles: [['suv', 2, 8], ['moto', 2, 11]], critters: [['tatu', 1]], events: ['lagoon', 'lagoon', 'herd:tatu'] },
  cerrado: { statics: [['rock', 3], ['log', 2], ['hole', 2], ['branch', 2]], vehicles: [['pickup', 2, 8], ['truck', 1, 9], ['moto', 1, 10]], critters: [['ema', 2], ['tatu', 1]], events: ['lagoon', 'herd:ema', 'bridge'] },
  minas: { statics: [['stonepile', 3], ['crate', 1], ['hole', 2], ['cone', 2]], vehicles: [['beetle', 3, 6], ['hatch', 2, 7], ['pickup', 1, 8], ['moto', 1, 10], ['delivery', 1, 8], ['sedan', 2, 0]], critters: [['dog', 2]], events: ['herd:ox', 'bridge', 'bridge'], parked: true },
  floripa: { statics: [['cone', 2], ['crate', 1], ['sandbump', 2], ['puddle', 2], ['hole', 1]], vehicles: [['kombi', 3, 8], ['hatch', 2, 9], ['pickup', 1, 8], ['moto', 2, 10], ['bike', 2, 5], ['delivery', 1, 8]], critters: [['surfer', 2]], events: ['herd:surfer', 'bridge', 'bridge'], parked: true },
  pampa: { statics: [['hay', 3], ['rock', 2], ['hole', 2], ['log', 1], ['mud', 1]], vehicles: [['pickup', 3, 8], ['tractor', 2, 4], ['truck', 1, 9], ['moto', 1, 10]], critters: [['cow', 2], ['ema', 1], ['horse', 1]], events: ['herd:cow', 'herd:horse', 'convoy'] },
};
const SPAWN = BRASIL_MAP_SPAWNS;
const FAUNA: Record<BrasilMapId, { colors: number[]; size: number; n: number; low?: boolean }> = {
  amazonia: { colors: [0xe0242a, 0x2a5cd8, 0xffc82a, 0x3fb04a], size: 1.0, n: 10 }, sertao: { colors: [0x2a2a2e], size: 1.5, n: 5 },
  saopaulo: { colors: [0x9a9aa4, 0xc8c8d0], size: 0.8, n: 8 }, pantanal: { colors: [0x2a5cd8, 0xf5f5f5, 0xe8e8e0], size: 1.2, n: 9 },
  lencois: { colors: [0xe8283a], size: 1.0, n: 8 }, cerrado: { colors: [0xe0242a, 0x3fb04a], size: 1.0, n: 7 },
  minas: { colors: [0x9a9aa4, 0xc8c8d0], size: 0.8, n: 6 }, floripa: { colors: [0xffffff, 0xf0f0f5], size: 1.1, n: 10 }, pampa: { colors: [0x8a8a92, 0x6a6a72], size: 0.9, n: 6 },
};

export const forceHide = (o: THREE.Object3D) => {
  o.visible = false;
  Object.defineProperty(o, 'visible', { get: () => false, set: () => undefined, configurable: true });
};
export const readBrasilSeed = (def: number): number => {
  try {
    const q = new URLSearchParams(window.location.search).get('brasilSeed');
    if (q && Number.isFinite(Number(q))) return Number(q);
  } catch { /* ignore */ }
  return def;
};

const wpick = <T,>(r: Rng, rows: Array<[T, number, ...any[]]>): any => {
  let tot = 0; for (const x of rows) tot += x[1];
  let k = r() * tot;
  for (const x of rows) { k -= x[1]; if (k <= 0) return x; }
  return rows[rows.length - 1];
};
const LANES = [-3.15, 0, 3.15];
const LOOKAHEAD = 118;

export class BrasilWorld {
  cfg: BrasilMapConfig;
  root = new THREE.Group();
  private scene: THREE.Scene | null = null;
  private rng: Rng;
  private D = 0;
  private nextSeg = 40;
  private segIdx = 0;
  private lastKind = '';
  private hz: Hz[] = [];
  private pool = new Map<string, V.Built[]>();
  private idc = 1;
  private sky: ReturnType<typeof buildBrasilSkyDome> | null = null;
  private clouds: BrasilSky | null = null;
  private backdrop: THREE.Group | null = null;
  private fauna: Array<{ g: THREE.Group; wings: THREE.Object3D[]; v: number; ph: number; vy: number; anim3d?: AnimatedAnimalInstance | null; baseY?: number; circleAmp?: number }> = [];
  private activeAnimals3d: AnimatedAnimalInstance[] = [];
  private disposed = false;
  private flies: Array<{ m: THREE.Mesh; ph: number; bx: number; by: number; z: number }> = [];
  private lights: Array<{ lamps: THREE.MeshBasicMaterial[]; t0: number; X: number; id: number }> = [];
  private events: BrasilEvent[] = [];
  private time = 0;
  private gatorsDodged = 0;
  private slotVariantsBuilt = 0;
  private wasOnRoof = false;
  private disposables: THREE.Texture[] = [];
  private zebraG: THREE.Group | null = null;
  private crossG: THREE.Group | null = null;

  constructor(cfg: BrasilMapConfig, seed?: number) {
    this.cfg = cfg;
    this.rng = mulberry32((seed ?? cfg.seed) >>> 0);
    this.root.name = 'brasil-world-hazards';
    preloadAnimalsForMap(cfg.id);
  }

  /* ------------------------ API de montagem ------------------------ */
  get slotVariants() { return SLOT_VARIANTS; }
  /** coletáveis/pickups consultam: há obstáculo sólido nesta pista entre minZ..maxZ? */
  isLaneBlocked(lane: number, minZ: number, maxZ: number): boolean {
    const x = lane * 3.15;
    for (const h of this.hz) {
      if (!h.collide || !h.solid || h.kbActive || h.hit) continue;
      const z = this.D - h.dist;
      if (z + h.hd < minZ || z - h.hd > maxZ) continue;
      if (Math.abs(h.x - x) < h.hw + 1.0) return true;
    }
    return false;
  }
  buildSlot(variant: number, side: 'left' | 'right') { this.slotVariantsBuilt++; return buildSceneSlot(this.cfg, variant, side); }

  makeRoadTextures(aniso: number) {
    return {
      road: createBrasilRoadTexture(this.cfg.road, this.cfg.roadTint, aniso),
      shoulder: createBrasilShoulderTexture(this.cfg.shoulder, this.cfg.ground, aniso),
    };
  }

  attach(scene: THREE.Scene) {
    this.scene = scene;
    this.sky = buildBrasilSkyDome(this.cfg);
    this.sky.mesh.position.set(0, -10, -45);
    scene.add(this.sky.mesh);
    this.clouds = buildCumulusLayer(this.cfg.cloudCover, this.cfg.cloudWarm, this.cfg.seed + 3);
    scene.add(this.clouds.group);
    this.backdrop = buildBackdrop(this.cfg);
    scene.add(this.backdrop);
    // folhas de cartolina dos mapas: sol grande (sertão/pampa) como halo adicional
    scene.add(this.root);
    this.buildFauna();
    this.reset();
  }

  setDecorVisible(v: boolean) {
    if (this.sky) this.sky.mesh.visible = v;
    if (this.clouds) this.clouds.group.visible = v;
    if (this.backdrop) this.backdrop.visible = v;
  }

  /** Aplicado ao final de applyDayNightAtmosphere: fixa a hora do dia do mapa (luz, névoa, céu). */
  applyAtmosphere(a: { scene: THREE.Scene; fogColor: THREE.Color; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; rim: THREE.DirectionalLight; curve: any }, elapsed: number) {
    const c = this.cfg;
    a.fogColor.setHex(c.fogColor);
    a.scene.background = a.fogColor;
    if (a.scene.fog instanceof THREE.Fog) { a.scene.fog.color.setHex(c.fogColor); a.scene.fog.near = c.fogNear; a.scene.fog.far = c.fogFar; }
    a.curve.uHorizonFogColor.value.setHex(c.fogColor);
    a.curve.uSunsetOrangeMix.value = c.cloudWarm * 0.5;
    a.curve.uNightDarknessMix.value = 0;
    a.curve.uWindowEmissiveIntensity.value = 0.2;
    a.sun.color.setHex(c.sunColor); a.sun.intensity = c.sunIntensity; a.sun.position.set(...c.sunPos);
    a.hemi.color.setHex(c.hemiSky); a.hemi.groundColor.setHex(c.hemiGround); a.hemi.intensity = c.hemiIntensity;
    a.rim.color.setHex(c.rimColor); a.rim.intensity = c.rimIntensity;
    this.clouds?.update(elapsed * 1.2, 0);
  }

  reset() {
    this.D = 0; this.nextSeg = 60; this.segIdx = 0; this.lastKind = ''; this.gatorsDodged = 0; this.wasOnRoof = false;
    this.rng = mulberry32(this.cfg.seed >>> 0);
    for (const h of [...this.hz]) this.release(h);
    this.hz.length = 0; this.lights.length = 0;
  }

  setSeed(seed: number) { this.cfg = { ...this.cfg, seed }; this.rng = mulberry32(seed >>> 0); }
  get distance() { return this.D; }
  get activeCount() { return this.hz.length; }
  get stats() { return { hazards: this.hz.length, pooled: [...this.pool.values()].reduce((a, b) => a + b.length, 0), segments: this.segIdx, distance: Math.round(this.D) }; }

  /** @internal Helpers determinísticos para testes automatizados de física e layout. */
  debugSpawnStatic(kind: string, dist: number, x: number) { return this.spawnStatic(kind, dist, x); }
  debugSpawnVehicle(type: string, dist: number, x: number, v: number) { return this.spawnVehicle(type, dist, x, v); }
  debugGetHazards() {
    return this.hz.map((h) => ({
      id: h.id, kind: h.kind, dist: h.dist, x: h.x, vd: h.vd, hw: h.hw, hd: h.hd, h: h.h,
      solid: h.solid, roof: h.roof, hit: h.hit, heavy: h.heavy, kbActive: h.kbActive, kbY: h.kbY, kbVy: h.kbVy,
      suspShake: h.suspShake, groupY: h.built.group.position.y, rotX: h.built.group.rotation.x, rotZ: h.built.group.rotation.z,
      isVehicle: !!h.ud.vehicle, isCross: !!h.ud.cross, isIntersection: !!h.ud.intersection, isLagoon: !!h.ud.lagoon,
    }));
  }

  /* ------------------------ pooling ------------------------ */
  private acquire(key: string, make: () => V.Built): V.Built {
    const arr = this.pool.get(key);
    let b = arr && arr.length ? arr.pop()! : null;
    if (!b) { b = make(); this.root.add(b.group); }
    b.group.visible = true;
    b.group.position.set(0, 0, 0);
    b.group.rotation.set(0, 0, 0);
    b.group.scale.setScalar(1);
    return b;
  }
  private release(h: Hz) {
    h.built.group.visible = false;
    let arr = this.pool.get(h.key);
    if (!arr) { arr = []; this.pool.set(h.key, arr); }
    arr.push(h.built);
  }
  private add(p: Partial<Hz> & { kind: string; key: string; built: V.Built; dist: number; x: number }): Hz {
    const h: Hz = {
      id: this.idc++, vx: 0, vd: 0, hw: 0.8, hd: 0.8, h: 1, solid: true, roof: false, dmg: 1, reason: 'Colisão', hit: false, knock: 0, t: 0, state: '', ud: {}, wheelR: 0.4, collide: true, scored: false, onRoof: false,
      kbActive: false, kbVx: 0, kbVy: 0, kbVz: 0, kbRx: 0, kbRy: 0, kbRz: 0, kbY: 0, kbTime: 0,
      suspShake: 0, suspDir: 1, heavy: false,
      ...p,
    } as Hz;
    this.hz.push(h);
    return h;
  }

  /* ------------------------ fábricas de hazards ------------------------ */
  private spawnStatic(kind: string, dist: number, x: number) {
    const key = `s:${kind}`;
    let meta = { hw: 0.8, hd: 0.8, h: 0.8 };
    const built = this.acquire(key, () => { const s = V.buildStatic(kind, this.rng); meta = { hw: s.hw, hd: s.hd, h: s.h }; (s.group.userData.meta = meta); return { group: s.group, wheels: [], legs: [], parts: {} }; });
    meta = built.group.userData.meta;
    const walk = kind === 'hole' || kind === 'puddle' || kind === 'mud' || kind === 'sandbump' || kind === 'bush_trail';
    const reasons: Record<string, string> = { log: 'Tronco na pista!', hole: 'Buraco na estrada!', rock: 'Pedra no caminho!', root: 'Raiz exposta!', branch: 'Galho na pista!', cactus: 'Cacto espinhoso!', cone: 'Cone na pista!', barrier: 'Barreira de obra!', cavalete: 'Cavalete bloqueando!', hay: 'Fardo de feno!', crate: 'Caixote na pista!', stonepile: 'Pedras da calçada!', sandbump: 'Duna na trilha!', buoys: 'Boia na pista!', bush_trail: 'Mato da selva!' };
    return this.add({ kind, key, built, dist, x, hw: meta.hw, hd: meta.hd, h: meta.h, solid: !walk, reason: reasons[kind] ?? 'Obstáculo!', ud: { walk } });
  }

  private spawnVehicle(type: string, dist: number, x: number, v: number, ci = Math.floor(this.rng() * PAL.length), face = 0) {
    const sp = VSPEC[type] ?? VSPEC.hatch;
    let safeDist = dist;
    if (face === 0) {
      // evita nascer sobreposto a outro veículo longitudinal na mesma faixa
      for (let i = 0; i < this.hz.length; i++) {
        const o = this.hz[i];
        if (!o.ud.vehicle || o.ud.cross || o.kbActive) continue;
        if (Math.abs(o.x - x) < 1.8) {
          const minGap = o.hd + sp.hd + 2.8;
          if (Math.abs(safeDist - o.dist) < minGap) {
            safeDist = o.dist + minGap;
          }
        }
      }
    }
    const key = `v:${type}:${ci}`;
    const col = PAL[ci % PAL.length];
    const built = this.acquire(key, () => {
      if (['hatch', 'sedan', 'suv', 'taxi', 'beetle'].includes(type)) return V.buildCar(type, type === 'taxi' ? 0xffc82a : col);
      if (['van', 'bus', 'delivery', 'kombi', 'truck'].includes(type)) return V.buildBox(type as any, type === 'bus' ? 0xe8442e : type === 'kombi' ? 0x4aa8d8 : col);
      if (type === 'pickup' || type === 'pickupWood') return V.buildPickup(type === 'pickupWood', col);
      if (type === 'tractor') return V.buildTractor(ci % 2 ? 0x3f9a4a : 0xd8442e);
      if (type === 'cart') return V.buildCart();
      return V.buildMoto(col, type === 'bike');
    });
    built.group.rotation.y = face;
    const names: Record<string, string> = { hatch: 'um carro', sedan: 'um sedã', suv: 'um SUV', taxi: 'um táxi', van: 'uma van', bus: 'um ônibus', truck: 'um caminhão', pickup: 'uma caminhonete', pickupWood: 'uma caminhonete', moto: 'uma moto', bike: 'um ciclista', tractor: 'um trator', cart: 'uma carroça', kombi: 'uma kombi', delivery: 'um caminhão de entrega', beetle: 'um fusca' };
    return this.add({
      kind: type, key, built, dist: safeDist, x, vd: v, hw: sp.hw, hd: sp.hd, h: sp.h, roof: sp.roof,
      wheelR: sp.wr, heavy: HEAVY_VEHICLES.has(type), reason: `Bateu em ${names[type] ?? 'um veículo'}!`, ud: { vehicle: true },
    });
  }

  private spawnCritter(type: string, dist: number, x: number, dir: number, trigger = 34) {
    const sp = CRIT[type] ?? CRIT.dog;
    const key = `c:${type}`;
    const built = this.acquire(key, () => V.buildCritter(type));
    const names: Record<string, string> = { capybara: 'uma capivara', tatu: 'um tatu', ema: 'uma ema', cow: 'uma vaca', horse: 'um cavalo', dog: 'um vira-lata', ox: 'um boi', surfer: 'um surfista' };
    built.group.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    return this.add({ kind: type, key, built, dist, x, hw: sp.hw, hd: sp.hd, h: sp.h, reason: `Atropelou ${names[type] ?? 'um animal'}!`, trigger, state: 'wait', ud: { dir, speed: sp.speed * (0.9 + this.rng() * 0.3), critter: true } });
  }

  private spawnDecor(kind: string, key: string, dist: number, build: () => THREE.Group, x = 0, rotY = 0, sx = 1) {
    const built = this.acquire(key, () => ({ group: build(), wheels: [], legs: [], parts: {} }));
    built.group.rotation.y = rotY;
    built.group.scale.x = sx;
    return this.add({ kind, key, built, dist, x, collide: false, solid: false, hw: 0, hd: 0, h: 0, ud: { decor: true } });
  }

  /* ------------------------ planejador de segmentos ------------------------ */
  private plan() {
    const r = this.rng, cfg = this.cfg, sp = SPAWN[cfg.id as BrasilMapId];
    const start = this.nextSeg;
    const len = 78 + r() * 36;
    this.nextSeg += len;
    const lvl = Math.min(1, this.D / 3600);
    const kinds = ['obstacles', 'vehicles', 'environment', 'event', 'transition'];
    let kind = this.segIdx < 2 ? 'environment' : kinds[(() => { const w = cfg.segWeights; let t = 0; w.forEach((x) => (t += x)); let k = r() * t; for (let i = 0; i < w.length; i++) { k -= w[i]; if (k <= 0) return i; } return 0; })()];
    if (kind === 'event' && (this.lastKind === 'event' || this.segIdx < 3)) kind = 'obstacles';
    if (kind === 'vehicles' && sp.vehicles.length === 0) kind = 'obstacles';
    this.lastKind = kind; this.segIdx++;
    const spacing = Math.max(17, (this.lastSpeed || 18) * (1.35 - lvl * 0.4));
    switch (kind) {
      case 'obstacles': {
        for (let d = start + 12; d < start + len - 6; d += spacing) this.spawnRow(d, lvl);
        break;
      }
      case 'vehicles': {
        const n = 2 + Math.floor(r() * 2 + lvl * 1.5);
        const lanesUsed: number[] = [];
        for (let i = 0; i < n; i++) {
          const d = start + 14 + (i / n) * (len - 24) + r() * 8;
          const row = wpick(r, sp.vehicles) as [string, number, number];
          let lane = Math.floor(r() * 3);
          if (lanesUsed.length && lanesUsed[lanesUsed.length - 1] === lane) lane = (lane + 1 + Math.floor(r() * 2)) % 3;
          lanesUsed.push(lane);
          const parked = sp.parked && row[2] === 0;
          const blocked = this.blockedHighLanesAt(d);
          if (blocked[0] && blocked[1] && blocked[2]) continue;
          if ((blocked[0] ? 1 : 0) + (blocked[1] ? 1 : 0) + (blocked[2] ? 1 : 0) >= 2 && !blocked[lane]) {
            // mantém pelo menos 1 faixa transponível sem parede de 3 veículos
            const occupied = [0, 1, 2].find((li) => blocked[li]);
            if (occupied !== undefined) lane = occupied;
          }
          this.spawnVehicle(row[0], d, LANES[lane] + (r() - 0.5) * 0.25, parked ? 0 : row[2] || 0, undefined, 0);
          if (r() < 0.3 + lvl * 0.3) { // empresta uma obstrução baixa em outra pista
            const d2 = d + 10 + r() * 5;
            if (!this.isForbiddenStaticZone(d2)) {
              const l2 = (lane + 1 + Math.floor(r() * 2)) % 3;
              const b2 = this.blockedHighLanesAt(d2);
              const sr = wpick(r, sp.statics) as [string, number];
              const isHighStatic = sr[0] === 'hay' || sr[0] === 'cactus';
              const highCount = (b2[0] ? 1 : 0) + (b2[1] ? 1 : 0) + (b2[2] ? 1 : 0);
              if (!isHighStatic || highCount < 2 || b2[l2]) {
                this.spawnStatic(sr[0], d2, LANES[l2]);
              }
            }
          }
        }
        break;
      }
      case 'environment': {
        if (r() < 0.65) { const cr = wpick(r, sp.critters) as [string, number]; this.spawnCritter(cr[0], start + 30 + r() * 30, (r() < 0.5 ? -1 : 1) * (8 + r() * 2), r() < 0.5 ? 1 : -1); }
        if (r() < 0.5) this.spawnRow(start + 50 + r() * 15, lvl * 0.5);
        break;
      }
      case 'transition': {
        if (cfg.id !== 'lencois' && cfg.id !== 'cerrado' || r() < 0.4) this.spawnDecor('arch', `arch:${cfg.id}`, start + 26, () => V.buildArch(cfg.id));
        this.spawnRow(start + 58, lvl * 0.6);
        break;
      }
      case 'event': this.spawnEvent(sp.events[Math.floor(r() * sp.events.length)], start + 32, lvl); break;
    }
    if (cfg.id === 'sertao') {
      // Abutres 3D pousados nos postes de madeira (x = ±8.4, y = 7.42), nas pedras e parados na rua (levantam voo ao se aproximar!)
      const side = r() < 0.5 ? -1 : 1;
      const onPole = r() < 0.55;
      this.spawnBuzzardActor(
        start + 12 + r() * 24,
        onPole ? side * 8.4 : side * (11.5 + r() * 5.0),
        onPole ? 7.42 : 1.05 + r() * 0.55,
        onPole ? 'pole' : 'rock',
      );
      if (r() < 0.72) {
        this.spawnBuzzardActor(start + 38 + r() * 26, LANES[Math.floor(r() * 3)], 0.02, 'road');
      }
    }
  }
  private lastSpeed = 18;

  private isForbiddenStaticZone(dist: number): boolean {
    for (let i = 0; i < this.hz.length; i++) {
      const h = this.hz[i];
      if (h.ud.intersection && Math.abs(h.dist - dist) < 12.5) return true;
      if (h.ud.lagoon && Math.abs(h.dist - dist) < 6.8) return true;
    }
    return false;
  }

  private blockedHighLanesAt(dist: number): [boolean, boolean, boolean] {
    const blocked: [boolean, boolean, boolean] = [false, false, false];
    for (let i = 0; i < this.hz.length; i++) {
      const h = this.hz[i];
      if (!h.collide || !h.solid || h.kbActive || h.h < 1.25) continue;
      if (Math.abs(h.dist - dist) > h.hd + 5.2) continue;
      for (let li = 0; li < 3; li++) {
        if (Math.abs(h.x - LANES[li]) < h.hw + 0.95) blocked[li] = true;
      }
    }
    return blocked;
  }

  private spawnRow(dist: number, lvl: number) {
    if (this.isForbiddenStaticZone(dist)) return;
    const r = this.rng, sp = SPAWN[this.cfg.id as BrasilMapId];
    const lanes = [0, 1, 2].sort(() => r() - 0.5);
    const n = r() < 0.2 + lvl * 0.45 ? 2 : 1;
    const blocked = this.blockedHighLanesAt(dist);
    let logSpawned = false;
    for (let i = 0; i < n; i++) {
      const lane = lanes[i];
      const rowDist = dist + i * 2.5;
      if (this.isForbiddenStaticZone(rowDist)) continue;
      const pickRow = r() < 0.22 && sp.critters.length ? 'crit' : 'static';
      if (pickRow === 'crit') {
        const cr = wpick(r, sp.critters) as [string, number];
        this.spawnCritter(cr[0], dist + i * 4, (r() < 0.5 ? -1 : 1) * 9.5, 0, 30);
        const c = this.hz[this.hz.length - 1]; c.ud.dir = c.x < 0 ? 1 : -1; c.built.group.rotation.y = c.ud.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        continue;
      }
      let st = wpick(r, sp.statics) as [string, number];
      // nunca bloqueia todas as 3 faixas com obstáculos altos/impuláveis nem sobrepõe dois troncos largos
      const highCount = (blocked[0] ? 1 : 0) + (blocked[1] ? 1 : 0) + (blocked[2] ? 1 : 0);
      const isHighStatic = st[0] === 'hay' || st[0] === 'cactus';
      if (isHighStatic && !blocked[lane] && highCount >= 2) {
        const lowChoices = sp.statics.filter((row) => row[0] !== 'hay' && row[0] !== 'cactus');
        if (!lowChoices.length) continue;
        st = wpick(r, lowChoices) as [string, number];
      }
      if (st[0] === 'log' && logSpawned) {
        const alt = sp.statics.filter((row) => row[0] !== 'log');
        if (alt.length) st = wpick(r, alt) as [string, number];
      }
      let x = LANES[lane] + (r() - 0.5) * 0.35;
      if (st[0] === 'log') {
        logSpawned = true;
        x = lane === 0 ? -3.15 : lane === 2 ? 3.15 : 0;
      } else if (st[0] === 'branch' || st[0] === 'root') {
        x = lane === 0 ? -2.95 : lane === 2 ? 2.95 : (r() < 0.5 ? -0.4 : 0.4);
      }
      const created = this.spawnStatic(st[0], rowDist, x);
      if (created.solid && created.h >= 1.25) blocked[lane] = true;
    }
  }

  private spawnEvent(tag: string, dist: number, lvl: number) {
    const r = this.rng, cfg = this.cfg, sp = SPAWN[cfg.id as BrasilMapId];
    if (tag === 'gator') {
      this.spawnGator(dist + r() * 30, r() < 0.5 ? -1 : 1);
      if (r() < 0.4 + lvl * 0.3) this.spawnGator(dist + 56 + r() * 18, r() < 0.5 ? -1 : 1);
    } else if (tag === 'buzzard_road') {
      const nB = 1 + (r() < 0.65 ? 1 : 0);
      for (let bi = 0; bi < nB; bi++) {
        this.spawnBuzzardActor(dist + bi * 5.5, LANES[(bi + Math.floor(r() * 3)) % 3], 0.02, 'road');
      }
      this.spawnRow(dist + 22, lvl);
    } else if (tag === 'intersection') this.spawnIntersection(dist + r() * 18);
    else if (tag.startsWith('herd:')) {
      const t = tag.slice(5); const n = 3 + Math.floor(r() * 3 + lvl * 2); const dir = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) this.spawnCritter(t, dist + i * (4.6 + r() * 2.2), -dir * (9 + r() * 3), dir, 44 + i * 2);
      if (r() < 0.5) this.spawnRow(dist + n * 6 + 14, lvl);
    } else if (tag === 'convoy') {
      const a = wpick(r, sp.vehicles.filter((v) => v[2] > 0)) as [string, number, number];
      const b = wpick(r, sp.vehicles.filter((v) => v[2] > 0)) as [string, number, number];
      const l = Math.floor(r() * 3); const l2 = (l + 1 + Math.floor(r() * 2)) % 3;
      this.spawnVehicle(a[0], dist, LANES[l], Math.min(a[2], 7));
      this.spawnVehicle(b[0], dist + 3, LANES[l2], Math.min(b[2], 7));
      this.spawnRow(dist + 28, lvl);
    } else if (tag === 'lagoon') {
      this.clearStaticsInRange(dist, 6.8);
      const col = cfg.id === 'lencois' ? 0x39c6d8 : cfg.id === 'cerrado' ? 0x6a4a2a : 0x4aa0c0;
      this.spawnDecor('lagoon', `lagoon:${cfg.id}`, dist, () => {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 9, 1, 1), new THREE.MeshStandardMaterial({ color: col, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.82 }));
        applyWorldCurvatureToMaterial(m.material as THREE.Material);
        m.rotation.x = -Math.PI / 2; m.position.y = 0.04; g.add(m); return g;
      }).ud.lagoon = true;
      this.hz[this.hz.length - 1].hd = 4.5; this.hz[this.hz.length - 1].ud.splashZone = true;
      this.spawnRow(dist + 22, lvl);
    } else { // bridge
      this.spawnDecor('bridge', `bridge:${cfg.id}`, dist, () => V.buildArch(cfg.id === 'pantanal' || cfg.id === 'floripa' ? cfg.id : 'minas'));
      this.spawnRow(dist + 24, lvl);
    }
  }

  /* ------------------------ EVENTO: ABUTRE 3D NO SERTÃO ------------------------ */
  private spawnBuzzardActor(dist: number, x: number, baseY: number, spot: 'road' | 'pole' | 'rock') {
    const key = `buzzard:${spot}`;
    const built = this.acquire(key, () => this.buildBuzzardPlaceholderAndUpgrade(spot));
    const sideDir = x >= 0 ? 1 : -1;
    built.group.rotation.set(0, spot === 'road' ? (this.rng() - 0.5) * 1.4 : (sideDir > 0 ? -Math.PI * 0.45 : Math.PI * 0.45), 0);
    return this.add({
      kind: 'buzzard_actor',
      key,
      built,
      dist,
      x,
      hw: 0.7,
      hd: 0.7,
      h: 1.0,
      solid: false,
      collide: false,
      state: 'perched',
      ud: {
        buzzard: true,
        spot,
        baseY,
        curY: baseY,
        flyVx: (spot === 'road' ? (this.rng() < 0.5 ? -1 : 1) : -sideDir) * (4.5 + this.rng() * 3.5),
        flyVy: 5.2 + this.rng() * 2.4,
        flyVz: 6.0 + this.rng() * 3.0,
        triggerZ: spot === 'road' ? -(30 + this.rng() * 10) : -(22 + this.rng() * 10),
        takeoffT: 0,
      },
    });
  }

  private buildBuzzardPlaceholderAndUpgrade(spot: 'road' | 'pole' | 'rock'): V.Built {
    const g = new THREE.Group();
    const fallback = new THREE.Group();
    const grad = getBrasilToonGradientMap();
    const mat = new THREE.MeshToonMaterial({ color: 0x3b2c26, gradientMap: grad });
    applyWorldCurvatureToMaterial(mat);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), mat);
    body.scale.set(0.85, 0.9, 1.35);
    body.position.y = 0.42;
    attachBrasilCartoonHull(body, true, 'prop');
    fallback.add(body);
    g.add(fallback);

    const holder: V.Built = { group: g, wheels: [], legs: [], parts: { fallback } };
    void createAnimatedAnimal('buzzard', { curved: true, scale: spot === 'road' ? 0.92 : 0.85 }).then((anim) => {
      if (!anim || this.disposed) {
        anim?.dispose();
        return;
      }
      this.activeAnimals3d.push(anim);
      fallback.visible = false;
      anim.playClip('slowloop') || anim.playClip('slowtoland') || anim.playClip('soaring');
      g.add(anim.root);
      holder.parts.anim3d = anim.root;
      (g.userData as any).anim3d = anim;
    });
    return holder;
  }

  private updateBuzzardActor(h: Hz, dt: number, z: number) {
    const u = h.ud;
    const anim = (h.built.group.userData as any).anim3d as AnimatedAnimalInstance | undefined;
    if (anim) anim.update(dt);

    if (h.state === 'perched') {
      h.built.group.position.set(h.x, u.baseY + Math.sin(h.t * 3.2 + h.id) * 0.025, z);
      // Quando o jogador chega perto (sempre na rua, 65% nos postes/pedras), o abutre abre as asas e levanta voo!
      if (z > u.triggerZ && (u.spot === 'road' || (h.id % 3 !== 0))) {
        h.state = 'takeoff';
        u.takeoffT = 0;
        if (anim) anim.playClip('flyloop', { timeScale: 1.35, fade: 0.16 }) || anim.playClip('soaring');
      }
    } else if (h.state === 'takeoff') {
      u.takeoffT += dt;
      h.x += u.flyVx * dt;
      u.curY += u.flyVy * dt;
      h.dist += u.flyVz * dt;
      const newZ = this.D - h.dist;
      h.built.group.position.set(h.x, u.curY, newZ);
      h.built.group.rotation.y = Math.atan2(-u.flyVx, u.flyVz);
      h.built.group.rotation.x = 0.22;
      if (u.curY > 28 || u.takeoffT > 5.0) h.state = 'gone';
    }
  }

  /* ------------------------ EVENTO: JACARÉ ------------------------ */
  private spawnGator(dist: number, side: number) {
    const r = this.rng;
    const sx = side * (8.6 + r() * 1.3);
    const key = 'gator';
    const built = this.acquire(key, () => this.buildGatorWith3DModel());
    built.group.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.add({
      kind: 'gator', key, built, dist, x: sx, hw: 1.0, hd: 1.2, h: 1.1, solid: false, collide: false, state: 'hidden',
      reason: 'Levado pelo jacaré!', ud: { side, startX: sx, alertZ: -(36 + r() * 10), lungeZ: -(11 + r() * 5), t: 0, lungeT: 0, target: 0, reach: 0, dodgeDone: false, wait: r() * 0.4 },
    });
  }

  private buildGatorWith3DModel(): V.Built {
    const built = buildGator();
    void createAnimatedAnimal('alligator', { curved: true, scale: 1.05 }).then((anim) => {
      if (!anim || this.disposed) {
        anim?.dispose();
        return;
      }
      this.activeAnimals3d.push(anim);
      // Substitui o corpo procedural pelo jacaré 3D real da pasta com contorno preto cartoon e animações!
      if (built.parts.body) built.parts.body.visible = false;
      if (built.parts.head) built.parts.head.visible = false;
      anim.root.position.set(0, 0.08, 0.2);
      built.group.add(anim.root);
      (built.group.userData as any).gatorAnim3d = anim;
    });
    return built;
  }
  private updateGator(h: Hz, dt: number, z: number, ps: BrasilPlayer, canHit: boolean) {
    const u = h.ud, p = h.built.parts, side = u.side as number;
    const grp = h.built.group;
    u.t += dt;
    const jaw = p.jaw, head = p.head, eyeL = p.eyeL, eyeR = p.eyeR, body = p.body;
    const waterY = -0.32;
    let y = waterY, jawOpen = 0.04, headPitch = 0, reach = 0;
    const toward = -side; // direção x em direção à pista
    // olhos acompanham o jogador
    const track = Math.atan2((ps.x - grp.position.x) * toward, Math.max(2, -z + 6));
    for (const e of [eyeL, eyeR]) if (e) { e.rotation.y = track * 0.7 + Math.sin(u.t * 3.1) * 0.12; e.rotation.x = Math.sin(u.t * 2.3) * 0.1; }
    if (h.state === 'hidden') {
      y = waterY + Math.sin(u.t * 2) * 0.02;
      if (z > u.alertZ) { h.state = 'alert'; u.at = 0; this.events.push({ type: 'sfx', name: 'gator_hiss', pan: side }); }
    }
    if (h.state === 'alert') {
      u.at += dt;
      const k = Math.min(1, u.at / 0.9);
      y = THREE.MathUtils.lerp(waterY, -0.05, k);
      jawOpen = 0.04 + Math.min(1, u.at / 1.8) * 0.6 + Math.sin(u.at * 7) * 0.03;
      headPitch = -0.12 * k;
      if (z > u.lungeZ) { h.state = 'lunge'; u.lt = 0; u.target = THREE.MathUtils.clamp(ps.x, -4.6, 4.6); this.events.push({ type: 'sfx', name: 'gator_snap', pan: side, gain: 1 }); }
    }
    if (h.state === 'lunge') {
      u.lt += dt;
      const k = Math.min(1, u.lt / 0.34);
      const e = 1 - Math.pow(1 - k, 3);
      const dist = Math.abs(u.startX - u.target);
      reach = Math.min(8.4, dist + 0.2) * e;
      y = THREE.MathUtils.lerp(-0.05, 0.26, Math.sin(k * Math.PI));
      jawOpen = u.lt < 0.34 ? 0.72 : Math.max(0.02, 0.72 - (u.lt - 0.34) * 6.5);
      headPitch = 0.08;
      const headX = u.startX + toward * reach;
      // colisão da mandíbula: durante a investida e o fechamento (pulável com salto alto >= 1.15)
      if (canHit && !h.hit && Math.abs(z) < 2.0 && Math.abs(ps.x - headX) < 1.15 && ps.y < 1.15 && u.lt > 0.08) {
        h.hit = true; h.state = 'carry'; u.ct = 0;
        this.events.push({ type: 'hit', reason: 'Levado pelo jacaré!', dmg: 99, fatal: true, kind: 'gator' });
        this.events.push({ type: 'sfx', name: 'gator_snap', pan: side, gain: 1.2 });
        this.events.push({ type: 'trauma', amount: 1.2 });
      } else if (u.lt > 0.62) { h.state = 'retreat'; u.rt = 0; u.rreach = reach; if (!u.dodgeDone && !h.hit) { u.dodgeDone = true; this.gatorsDodged++; this.events.push({ type: 'bonus', score: 250, label: 'Driblou o jacaré! +250' }); } }
      u.curReach = reach;
    }
    if (h.state === 'retreat') {
      u.rt += dt; const k = Math.min(1, u.rt / 0.9);
      reach = u.rreach * (1 - k); y = THREE.MathUtils.lerp(0.1, waterY, k); jawOpen = 0.28 * (1 - k); headPitch = 0;
      if (k >= 1) h.state = 'gone';
    }
    if (h.state === 'carry') {
      u.ct += dt; const k = Math.min(1, u.ct / 1.1);
      reach = u.curReach * (1 - k); y = THREE.MathUtils.lerp(0.24, waterY, k); jawOpen = 0.08 + Math.sin(u.ct * 22) * 0.04; headPitch = 0.05;
      if (body) body.rotation.z = Math.sin(u.ct * 16) * 0.14;
      if (head) head.rotation.z = Math.sin(u.ct * 16) * 0.14;
      if (k >= 1) h.state = 'gone';
    } else {
      if (body) body.rotation.z = Math.sin(u.t * 1.6) * 0.02;
      if (head) head.rotation.z = 0;
    }
    grp.position.x = u.startX + toward * reach;
    grp.position.y = y;
    grp.position.z = z;
    grp.rotation.z = 0;
    const gatorAnim3d = (grp.userData as any).gatorAnim3d as AnimatedAnimalInstance | undefined;
    if (gatorAnim3d) {
      gatorAnim3d.update(dt);
      if (gatorAnim3d.gatorUniforms) {
        gatorAnim3d.gatorUniforms.uSwim.value = h.state === 'lunge' || h.state === 'carry' ? 1.85 : h.state === 'alert' ? 1.25 : 0.75;
        gatorAnim3d.gatorUniforms.uBite.value = THREE.MathUtils.clamp(jawOpen * 1.45, 0, 1.25);
        gatorAnim3d.gatorUniforms.uLunge.value = h.state === 'lunge' ? 1.0 : 0.0;
      }
      gatorAnim3d.root.rotation.x = headPitch * 0.85;
      gatorAnim3d.root.rotation.z = h.state === 'carry' ? Math.sin(u.ct * 16) * 0.16 : Math.sin(u.t * 2.1) * 0.03;
    }
    if (jaw) jaw.rotation.x = -Math.min(0.72, Math.max(0, jawOpen));
    if (head) head.rotation.x = headPitch;
    // ondulações da lagoa
    const rip = p.ripple; if (rip) { rip.scale.setScalar(1 + (Math.sin(u.t * 2.4) * 0.5 + 0.5) * 0.18); }
    // a lagoa fica fixa no chão enquanto o corpo avança na investida
    const pond = p.pond; if (pond) pond.position.set(0, -grp.position.y, -((grp.position.x - u.startX) * side));
  }

  private clearStaticsInRange(centerDist: number, radius: number) {
    for (let i = this.hz.length - 1; i >= 0; i--) {
      const h = this.hz[i];
      if (h.key.startsWith('s:') && Math.abs(h.dist - centerDist) < radius) {
        this.release(h);
        this.hz.splice(i, 1);
      }
    }
  }

  /* ------------------------ EVENTO: CRUZAMENTO DE SÃO PAULO ------------------------ */
  private spawnIntersection(X: number) {
    this.clearStaticsInRange(X, 12.5);
    const r = this.rng;
    const cross = this.spawnDecor('cross', 'cross', X, () => V.buildStreetCross());
    cross.ud.intersection = true;
    const zeb1 = this.spawnDecor('zebra', 'zebra', X + 8.2, () => V.buildZebra()); void zeb1;
    this.spawnDecor('zebra', 'zebra', X - 8.2, () => V.buildZebra());
    const lights: THREE.MeshBasicMaterial[][] = [];
    for (const s of [-1, 1]) {
      const tl = this.spawnDecor('tlight', 'tlight' + s, X + 7.6, () => { const t = V.buildTrafficLight(); t.group.userData.lamps = t.lamps; return t.group; }, s * 6.9, 0, s < 0 ? -1 : 1);
      lights.push(tl.built.group.userData.lamps);
    }
    const t0 = -(r() * 3.2) + 1.2; // fase inicial => ~60% chance de pegar o vermelho
    const info = { lamps: lights.flat(), t0: this.time - t0 - 0.0, X, id: cross.id };
    this.lights.push(info);
    cross.ud.light = info; cross.ud.nextCross = 0; cross.ud.X = X;
    // fila de carros esperando no semáforo (antes do cruzamento)
    const nq = 2 + Math.floor(r() * 2);
    const types = ['hatch', 'sedan', 'suv', 'taxi', 'van', 'bus', 'moto'];
    const lanes = [0, 1, 2].sort(() => r() - 0.5);
    for (let i = 0; i < nq; i++) {
      const t = types[Math.floor(r() * types.length)];
      const q = this.spawnVehicle(t, X + 11 + i * 9 + r() * 4, LANES[lanes[i % 3]], 0);
      q.ud.queue = info; q.ud.maxV = 9 + r() * 3; q.ud.delay = r() * 0.9;
    }
  }
  private lightState(info: { t0: number }): 'red' | 'green' | 'yellow' {
    const T = (this.time - info.t0) % 10.4;
    return T < 5.0 ? 'red' : T < 9.2 ? 'green' : 'yellow';
  }
  private updateIntersection(h: Hz, dt: number, z: number) {
    const info = h.ud.light as { lamps: THREE.MeshBasicMaterial[]; t0: number; X: number };
    const st = this.lightState(info);
    // cada cabeça de semáforo tem 3 lâmpadas [vermelho, amarelo, verde]
    const on = [0xff2a2a, 0xffc82a, 0x2aff6a], off = [0x3a0a0a, 0x3a2f0a, 0x0a3a1a];
    info.lamps.forEach((m, i) => { const k = i % 3; const active = (st === 'red' && k === 0) || (st === 'yellow' && k === 1) || (st === 'green' && k === 2); m.color.setHex(active ? on[k] : off[k]); });
    h.ud.state = st;
    // tráfego lateral: só quando o sinal do jogador está vermelho (e termina de atravessar no amarelo)
    if (st === 'red' && z > -105 && z < 6) {
      h.ud.nextCross -= dt;
      if (h.ud.nextCross <= 0) {
        h.ud.nextCross = 0.75 + this.rng() * 0.9;
        const dir = this.rng() < 0.5 ? 1 : -1;
        const lanesZ = [-3.4, 0, 3.4];
        const dz = lanesZ[Math.floor(this.rng() * 3)];
        const types = ['hatch', 'sedan', 'taxi', 'van', 'suv', 'moto', 'bus'];
        const t = types[Math.floor(this.rng() * types.length)];
        const spd = 9 + this.rng() * 4;
        const c = this.spawnVehicle(t, h.ud.X - dz, -dir * 15.5, 0, undefined, dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        c.vx = dir * spd; c.ud.cross = true;
        const sp = VSPEC[t]; c.hw = sp.hd; c.hd = sp.hw + 0.1;
        this.events.push({ type: 'sfx', name: 'car_pass', pan: -dir, gain: 0.5 });
      }
    }
  }

  /* ------------------------ FAUNA AMBIENTE ------------------------ */
  private buildFauna() {
    const f = FAUNA[this.cfg.id as BrasilMapId];
    const grad = getBrasilToonGradientMap();
    const mats = f.colors.map((c) => { const m = new THREE.MeshToonMaterial({ color: c, gradientMap: grad, side: THREE.DoubleSide }); return m; });
    const bodyG = new THREE.SphereGeometry(0.22, 8, 6); bodyG.scale(0.8, 0.8, 1.7);
    const wingG = new THREE.PlaneGeometry(1.0, 0.45); wingG.translate(0.5, 0, 0);
    const headG = new THREE.SphereGeometry(0.12, 8, 6);
    for (let i = 0; i < f.n; i++) {
      const m = mats[i % mats.length];
      const g = new THREE.Group();
      const bm = new THREE.Mesh(bodyG, m);
      attachBrasilCartoonHull(bm, false, 'backdrop');
      g.add(bm);
      const hd = new THREE.Mesh(headG, mats[(i + 1) % mats.length]); hd.position.set(0, 0.08, -0.38);
      attachBrasilCartoonHull(hd, false, 'backdrop');
      g.add(hd);
      const wl = new THREE.Group(), wr = new THREE.Group();
      const a = new THREE.Mesh(wingG, m); a.rotation.x = -Math.PI / 2; wl.add(a);
      const b = new THREE.Mesh(wingG, m); b.rotation.x = -Math.PI / 2; b.scale.x = -1; wr.add(b);
      g.add(wl, wr);
      g.scale.setScalar(f.size * (this.cfg.id === 'sertao' ? 2 : 1.4));
      this.root.add(g);
      const entry: { g: THREE.Group; wings: THREE.Object3D[]; v: number; ph: number; vy: number; anim3d?: AnimatedAnimalInstance | null; baseY?: number; circleAmp?: number } = {
        g,
        wings: [wl, wr],
        v: 7 + Math.random() * 6,
        ph: Math.random() * 6,
        vy: 0,
      };
      this.fauna.push(entry);
      this.resetBird(entry, true);

      // Substitui pássaros planos pelos modelos 3D reais animados com contorno preto cartoon!
      let modelKind: AnimalModelKind | null = null;
      if (this.cfg.id === 'amazonia' && i < 6) modelKind = i % 3 === 2 ? 'parrot2' : 'parrot1';
      else if (this.cfg.id === 'sertao' && i < 5) modelKind = 'buzzard';
      else if (this.cfg.id === 'pantanal' && i < 3) modelKind = 'parrot1';
      else if (this.cfg.id === 'floripa' && i < 3) modelKind = i % 2 === 0 ? 'parrot1' : 'parrot2';

      if (modelKind) {
        const chosenKind = modelKind;
        const scaleMult = chosenKind === 'buzzard' ? 1.2 : 1.05;
        void createAnimatedAnimal(chosenKind, { curved: false, scale: scaleMult }).then((anim) => {
          if (!anim || this.disposed) {
            anim?.dispose();
            return;
          }
          this.activeAnimals3d.push(anim);
          // Oculta geometria plana de fallback e anexa o modelo 3D animado com borda preta
          g.children.forEach((ch) => { ch.visible = false; });
          g.scale.setScalar(1);
          if (chosenKind === 'buzzard') {
            anim.playClip(i % 2 === 0 ? 'soaring' : 'flyloop', { timeScale: 0.9 + (i % 3) * 0.14 });
          } else if (chosenKind === 'parrot1') {
            anim.playClip(i % 2 === 0 ? 'fly' : 'circlefly', { timeScale: 1.0 + (i % 3) * 0.15 });
          } else {
            anim.playClip('land', { timeScale: 1.15 }) || anim.playClip('idle');
          }
          g.add(anim.root);
          entry.anim3d = anim;
        });
      }
    }
    if (['amazonia', 'cerrado', 'minas'].includes(this.cfg.id)) {
      const cols = [0xffd02a, 0xff8ac8, 0x6ad0ff, 0xffffff];
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshBasicMaterial({ color: cols[i % 4], side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
        m.rotation.x = -Math.PI / 2.5; this.root.add(m);
        this.flies.push({ m, ph: Math.random() * 6, bx: (Math.random() < 0.5 ? -1 : 1) * (6.5 + Math.random() * 7), by: 0.8 + Math.random() * 2.2, z: -6 - Math.random() * 60 });
      }
    }
  }
  private resetBird(b: { g: THREE.Group; v: number; vy: number }, init = false) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const z = -(25 + Math.random() * 60);
    const flock = Math.floor(Math.random() * 3);
    b.g.position.set(-dir * (init ? Math.random() * 70 : 62 + Math.random() * 20), 7 + Math.random() * 12 + flock, z + Math.random() * 8);
    b.g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    b.v = (5 + Math.random() * 5) * dir; b.vy = (Math.random() - 0.5) * 0.4;
  }

  private triggerKnockback(h: Hz, ps: BrasilPlayer) {
    const r = this.rng;
    const side = h.x >= ps.x ? 1 : -1;
    const light = LIGHT_KNOCKABLES.has(h.kind);
    h.kbActive = true;
    h.kbTime = 1.6;
    h.kbY = Math.max(0.05, h.built.group.position.y);
    h.kbVx = side * (light ? 6.5 + r() * 3.0 : 5.0 + r() * 2.5);
    h.kbVy = light ? 9.2 + r() * 1.8 : 7.2 + r() * 1.6;
    h.kbVz = -(light ? 10.5 + r() * 3.5 : 8.2 + r() * 3.2);
    h.kbRx = -(5.5 + r() * 4.5);
    h.kbRy = side * (3.0 + r() * 3.5);
    h.kbRz = -side * (6.5 + r() * 5.0);
    h.vd = 0;
    h.vx = 0;
  }

  /* ------------------------ LOOP PRINCIPAL ------------------------ */
  update(dt: number, moveZ: number, ps: BrasilPlayer, elapsed: number, canHit: boolean): BrasilEvent[] {
    this.events.length = 0;
    this.time += dt;
    this.D += moveZ;
    this.lastSpeed = ps.speed || this.lastSpeed;
    while (this.nextSeg < this.D + LOOKAHEAD) this.plan();

    // Física anti-sobreposição de veículos na mesma faixa (Zero-GC)
    const hzLen = this.hz.length;
    for (let i = 0; i < hzLen; i++) {
      const a = this.hz[i];
      if (!a.ud.vehicle || a.ud.cross || a.kbActive || a.state === 'gone') continue;
      for (let j = i + 1; j < hzLen; j++) {
        const b = this.hz[j];
        if (!b.ud.vehicle || b.ud.cross || b.kbActive || b.state === 'gone') continue;
        if (Math.abs(a.x - b.x) >= 1.8) continue;
        const front = a.dist >= b.dist ? a : b;
        const back = a.dist >= b.dist ? b : a;
        const gap = front.dist - back.dist;
        const minGap = front.hd + back.hd + 2.5;
        if (gap < minGap + 4.5 && back.vd > front.vd) {
          const blend = gap <= minGap ? 1 : Math.min(1, dt * 6);
          back.vd += (front.vd - back.vd) * blend;
        }
        if (gap < minGap) {
          back.vd = Math.min(back.vd, front.vd);
          back.dist = front.dist - minGap;
        }
      }
    }

    let onRoofAny = false;
    const rollMargin = ps.isRolling ? 0.06 : 0;
    for (let i = this.hz.length - 1; i >= 0; i--) {
      const h = this.hz[i];
      h.t += dt;

      if (h.kbActive) {
        // Física balística parabólica 3D com gravidade -26 m/s² e quique elástico no chão
        h.kbTime -= dt;
        h.kbVy -= 26 * dt;
        h.kbY += h.kbVy * dt;
        h.x += h.kbVx * dt;
        h.dist -= h.kbVz * dt; // kbVz < 0 => aumenta dist => voa em -Z (para frente)
        if (h.kbY <= 0) {
          h.kbY = 0;
          if (Math.abs(h.kbVy) > 0.9) h.kbVy = Math.abs(h.kbVy) * 0.42;
          else h.kbVy = 0;
          h.kbVx *= 0.72;
          h.kbVz *= 0.72;
          h.kbRx *= 0.68;
          h.kbRy *= 0.68;
          h.kbRz *= 0.68;
        }
        const z = this.D - h.dist;
        h.built.group.position.set(h.x, h.kbY, z);
        h.built.group.rotation.x += h.kbRx * dt;
        h.built.group.rotation.y += h.kbRy * dt;
        h.built.group.rotation.z += h.kbRz * dt;
        h.built.group.visible = z > -(this.cfg.fogFar + 40) && z < 16 && h.kbTime > 0;
        if (h.kbTime <= 0) { h.kbActive = false; h.state = 'gone'; }
        if (z > 16 || h.state === 'gone' || Math.abs(h.x) > 26) {
          this.release(h); this.hz.splice(i, 1);
        }
        continue;
      }

      // movimento próprio
      if (h.ud.queue) {
        const st = this.lightState(h.ud.queue);
        if (st === 'green' && h.t > h.ud.delay) h.vd = Math.min(h.ud.maxV, h.vd + 4.2 * dt);
      }
      h.dist += h.vd * dt;
      h.x += h.vx * dt;
      const z = this.D - h.dist;
      if (h.ud.critter) {
        if (h.state === 'wait' && z > -(h.trigger ?? 34)) h.state = 'run';
        if (h.state === 'run') { h.x += h.ud.dir * h.ud.speed * dt; if (Math.abs(h.x) > 12.5) h.state = 'done'; }
        const swing = h.state === 'run' ? 0.9 : 0;
        h.built.legs.forEach((l, k) => { l.rotation.x = Math.sin(h.t * 11 + (k % 2) * Math.PI) * swing; });
        const critY = h.state === 'run' ? Math.abs(Math.sin(h.t * 11)) * 0.06 : 0;
        h.built.group.position.set(h.x, critY, z);
      } else if (h.ud.vehicle) {
        const spd = Math.abs(h.vx) + h.vd;
        for (const w of h.built.wheels) w.rotation.x -= (spd * dt) / Math.max(0.2, h.wheelR) * (h.ud.cross ? -1 : 1);
        let vehY = spd > 0.1 ? Math.sin(h.t * 9 + h.id) * 0.012 * Math.min(1, spd / 8) : 0;
        let vehPitch = 0;
        let vehRoll = Math.sin(h.t * 5 + h.id) * 0.006 * Math.min(1, spd / 6);
        if (h.suspShake > 0) {
          h.suspShake *= Math.exp(-3.4 * dt);
          if (h.suspShake < 0.006) h.suspShake = 0;
          const osc = Math.sin(h.t * 24) * h.suspShake;
          const rollOsc = Math.sin(h.t * 18) * h.suspShake * h.suspDir;
          vehPitch = osc * 0.09;
          vehRoll += rollOsc * 0.12;
          vehY = Math.max(0, vehY + Math.abs(osc) * 0.07);
        }
        h.built.group.position.set(h.x, vehY, z);
        h.built.group.rotation.x = vehPitch;
        h.built.group.rotation.z = vehRoll;
      } else if (h.kind === 'gator') {
        this.updateGator(h, dt, z, ps, canHit);
      } else if (h.kind === 'buzzard_actor') {
        this.updateBuzzardActor(h, dt, z);
      } else {
        if (h.ud.intersection) this.updateIntersection(h, dt, z);
        h.built.group.position.set(h.x, 0, z);
      }
      h.built.group.visible = z > -(this.cfg.fogFar + 40) && z < 14 && h.state !== 'done' && h.state !== 'gone';

      // colisões
      if (h.collide && !h.hit && z > -18 && z < 8 && h.kind !== 'gator') {
        const padX = h.ud.walk ? 0.25 : Math.max(0.20, 0.32 - rollMargin);
        const padZ = h.ud.walk ? 0.30 : 0.38;
        const ox = Math.abs(ps.x - h.x) < h.hw + padX;
        const oz = Math.abs(z) < h.hd + padZ;
        if (ox && oz) {
          if (h.roof && ps.y >= h.h - 0.45 && ps.vy <= 4.0) {
            ps.y = h.h;
            ps.vy = Math.max(0, ps.vy);
            ps.isJumping = false;
            onRoofAny = true;
            if (!h.onRoof) { h.onRoof = true; this.events.push({ type: 'bonus', score: 120, label: 'Correndo no teto! +120' }); }
          } else if (h.roof && ps.y >= h.h - 0.45 && ps.vy > 4.0) {
            // pulando para cima a partir do teto: passa livre sem dano
          } else if (h.ud.walk) {
            if (h.kind === 'sandbump') {
              if (!h.scored && ps.y < 0.45) {
                h.scored = true;
                ps.vy = Math.max(ps.vy, 7.6);
                ps.isJumping = true;
                this.events.push({ type: 'bounce', vy: 7.6, color: 0xf6eed6 });
                this.events.push({ type: 'bonus', score: 60, label: 'Salto na duna! +60' });
                this.events.push({ type: 'sfx', name: 'jump', gain: 0.7 });
              }
            } else if (h.kind === 'hole') {
              if (ps.y < 0.22 && canHit && ps.invulnerableTimer <= 0) {
                h.hit = true;
                this.events.push({ type: 'hit', reason: h.reason, dmg: 1, fatal: false, kind: h.kind });
                this.events.push({ type: 'sfx', name: 'thud' });
                this.events.push({ type: 'trauma', amount: 0.55 });
              }
            } else if (h.kind === 'mud') {
              if (!h.scored && ps.y < 0.25) {
                h.scored = true;
                this.events.push({ type: 'splash', x: ps.x, z: 0, intensity: 1.15 });
                this.events.push({ type: 'slow', factor: 0.72, duration: 0.55 });
                this.events.push({ type: 'sfx', name: 'splash' });
              }
            } else if (h.kind === 'puddle') {
              if (!h.scored && ps.y < 0.25) {
                h.scored = true;
                this.events.push({ type: 'splash', x: ps.x, z: 0, intensity: 0.95 });
                this.events.push({ type: 'slow', factor: 0.88, duration: 0.30 });
                this.events.push({ type: 'sfx', name: 'splash' });
              }
            } else if (h.kind === 'bush_trail') {
              if (!h.scored && ps.y < 0.95) {
                h.scored = true;
                this.events.push({ type: 'leaf_ambush', intensity: 1.0 });
                this.events.push({ type: 'knock', x: ps.x, y: 0.65, z: 0, color: 0x22c55e });
                this.events.push({ type: 'sfx', name: 'splash', gain: 0.65 });
                h.built.group.scale.set(1.22, 0.52, 1.22); // amassa o mato ao atravessar!
              }
            }
          } else if (ps.y < h.h - 0.10 && canHit && ps.invulnerableTimer <= 0) {
            h.hit = true;
            if (h.heavy) {
              h.suspShake = 1.0;
              h.suspDir = h.x >= ps.x ? 1 : -1;
              this.events.push({ type: 'hit', reason: h.reason, dmg: 1, fatal: false, kind: h.kind });
              this.events.push({ type: 'sfx', name: 'car_hit' });
              this.events.push({ type: 'trauma', amount: 0.85 });
              this.events.push({ type: 'knock', x: ps.x, y: 0.9, z: 0, color: 0xfde047 });
            } else {
              this.triggerKnockback(h, ps);
              this.events.push({ type: 'hit', reason: h.reason, dmg: 1, fatal: false, kind: h.kind });
              this.events.push({ type: 'sfx', name: h.ud.vehicle ? 'car_hit' : 'thud' });
              this.events.push({ type: 'trauma', amount: 0.5 });
              this.events.push({ type: 'knock', x: h.x, y: Math.min(1.2, h.h * 0.6), z, color: KNOCK_COLORS[h.kind] ?? 0xfde047 });
            }
          }
        }
      }
      if (h.ud.splashZone && z > -4.5 && z < 4.5 && ps.y < 0.25 && !h.scored) {
        h.scored = true;
        this.events.push({ type: 'splash', x: ps.x, z: 0, intensity: 1.4 });
        this.events.push({ type: 'slow', factor: 0.88, duration: 0.30 });
        this.events.push({ type: 'sfx', name: 'splash' });
      }
      // reciclagem
      if (z > 16 || h.state === 'done' || h.state === 'gone' || Math.abs(h.x) > 26) {
        if (h.kind === 'cross') this.lights = this.lights.filter((l) => l.id !== h.id);
        this.release(h); this.hz.splice(i, 1);
      }
    }
    if (!onRoofAny && this.wasOnRoof && ps.y > 0.05 && !ps.isJumping) {
      ps.isJumping = true;
    }
    this.wasOnRoof = onRoofAny;
    // fauna
    for (const b of this.fauna) {
      b.g.position.x += b.v * dt; b.g.position.y += b.vy * dt;
      if (b.anim3d) {
        b.anim3d.update(dt);
        b.g.position.y += Math.sin(elapsed * 2.4 + b.ph) * 0.45 * dt;
        b.g.rotation.z = Math.sin(elapsed * 2.1 + b.ph) * 0.14;
      } else {
        const fl = Math.sin(elapsed * 9 + b.ph) * 0.8;
        b.wings[0].rotation.z = fl; b.wings[1].rotation.z = -fl;
      }
      if (Math.abs(b.g.position.x) > 90) this.resetBird(b);
    }
    for (const f of this.flies) {
      f.z += moveZ * 0.85; if (f.z > 8) { f.z = -50 - Math.random() * 20; f.bx = (Math.random() < 0.5 ? -1 : 1) * (6.5 + Math.random() * 7); }
      f.m.position.set(f.bx + Math.sin(elapsed * 1.7 + f.ph) * 0.8, f.by + Math.sin(elapsed * 2.3 + f.ph) * 0.4, f.z);
      f.m.scale.y = 0.4 + Math.abs(Math.sin(elapsed * 16 + f.ph)) * 0.8;
    }
    this.clouds?.update(elapsed * 1.2, 0);
    return this.events;
  }

  dispose() {
    this.disposed = true;
    this.activeAnimals3d.forEach((a) => a.dispose());
    this.activeAnimals3d.length = 0;
    this.root.parent?.remove(this.root);
    [this.sky?.mesh, this.clouds?.group, this.backdrop].forEach((o) => o?.parent?.remove(o));
    this.sky?.dispose(); this.clouds?.dispose();
    this.disposables.forEach((t) => t.dispose());
    this.hz.length = 0; this.pool.clear();
  }
}

/* ------------------------ modelo do jacaré (cabeça, olhos e mandíbula articulados) ------------------------ */
function buildGator(): V.Built {
  const green = 0x4a8a3a, dark = 0x2f6a30, belly = 0xcfd89a;
  const grad = getBrasilToonGradientMap();
  const mk = (c: number) => { const m = new THREE.MeshToonMaterial({ color: c, gradientMap: grad }); applyWorldCurvatureToMaterial(m); return m; };
  const mg = mk(green), md = mk(dark), mb = mk(belly), mw = mk(0xffffff), mbk = mk(0x101010), mt = mk(0xf8f4e0), mm = mk(0xd86a7a);
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const S = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, parent: THREE.Object3D = body, outlined = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
    if (outlined && mat !== mbk) attachBrasilCartoonHull(m, true, 'prop');
    parent.add(m); return m;
  };
  const sph = new THREE.SphereGeometry(1, 14, 10);
  S(sph, mg, 0, 0.45, 1.0, 0.8, 0.5, 2.0); // tronco (z = -1.0..3.0, topo 0.95)
  S(sph, mb, 0, 0.3, 1.0, 0.7, 0.3, 1.8);
  // escamas dorsais alinhadas exatamente ao perfil do tronco (sem flutuar!)
  const spineCone = new THREE.ConeGeometry(0.11, 0.24, 6);
  for (let i = 0; i < 7; i++) {
    const sz = -0.2 + i * 0.42;
    const t = Math.min(0.95, Math.abs((sz - 1.0) / 2.0));
    const topY = 0.45 + 0.5 * Math.sqrt(Math.max(0.04, 1 - t * t));
    S(spineCone, md, 0, topY + 0.05, sz, 1, 1, 1);
  }
  // cauda segmentada com escamas coladas em cada segmento
  const tailCone = new THREE.ConeGeometry(0.085, 0.18, 6);
  for (let i = 0; i < 5; i++) {
    const cz = 2.65 + i * 0.62;
    const cy = 0.34 - i * 0.035;
    const ry = 0.30 - i * 0.038;
    S(sph, mg, 0, cy, cz, 0.54 - i * 0.085, ry, 0.52);
    S(tailCone, md, 0, cy + ry + 0.04, cz, 1, 1, 1);
  }
  for (const sx of [-1, 1]) for (const z of [0.4, 1.8]) {
    const l = S(new THREE.CylinderGeometry(0.13, 0.1, 0.5, 8), md, sx * 0.74, 0.22, z);
    l.rotation.z = sx * 0.88;
    S(sph, md, sx * 0.94, 0.08, z - 0.08, 0.22, 0.07, 0.3);
  }
  // cabeça articulada com olhos, pálpebras e dentes alinhados sem partes soltas
  const head = new THREE.Group(); head.position.set(0, 0.48, -0.80); g.add(head);
  S(sph, mg, 0, 0.10, -0.50, 0.55, 0.28, 1.15, head);
  S(sph, mg, 0, 0.06, -1.42, 0.42, 0.18, 0.72, head);
  for (const sx of [-1, 1]) {
    S(sph, mw, sx * 0.28, 0.34, -0.35, 0.16, 0.16, 0.16, head);
    S(new THREE.SphereGeometry(1, 8, 6), md, sx * 0.28, 0.45, -0.35, 0.18, 0.09, 0.18, head);
    S(sph, mbk, sx * 0.14, 0.20, -1.92, 0.05, 0.04, 0.05, head); // narinas sobre o focinho
  }
  const eyeL = new THREE.Group(), eyeR = new THREE.Group();
  eyeL.position.set(-0.28, 0.34, -0.35); eyeR.position.set(0.28, 0.34, -0.35); head.add(eyeL, eyeR);
  S(sph, mbk, 0, 0, -0.13, 0.085, 0.095, 0.065, eyeL); S(sph, mbk, 0, 0, -0.13, 0.085, 0.095, 0.065, eyeR);
  // mandíbula inferior
  const jaw = new THREE.Group(); jaw.position.set(0, -0.06, -0.08); head.add(jaw);
  S(sph, mb, 0, -0.05, -0.92, 0.44, 0.14, 1.08, jaw);
  S(sph, mm, 0, 0.04, -0.90, 0.35, 0.06, 0.92, jaw);
  const toothGeo = new THREE.ConeGeometry(0.042, 0.14, 5);
  for (let i = 0; i < 6; i++) {
    const tx = 0.34 - i * 0.022;
    const tz = -0.36 - i * 0.26;
    for (const sx of [-1, 1]) {
      S(toothGeo, mt, sx * tx, 0.07, tz, 1, 1, 1, jaw);
      S(toothGeo, mt, sx * (tx - 0.02), -0.04, tz, 1, -1, 1, head);
    }
  }
  // lagoa/poça rente ao chão (y = 0.035..0.045) + ondulações
  const pond = new THREE.Group();
  const pm = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), new THREE.MeshStandardMaterial({ color: 0x3a8aa8, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.9 }));
  applyWorldCurvatureToMaterial(pm.material as THREE.Material);
  pm.rotation.x = -Math.PI / 2; pm.position.set(0, 0.035, -0.8); pond.add(pm);
  const rip = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.1, 28), new THREE.MeshBasicMaterial({ color: 0xcdf4ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  rip.rotation.x = -Math.PI / 2; rip.position.set(0, 0.045, -0.8); pond.add(rip);
  g.add(pond);
  // a lagoa fica parada: compensa o deslocamento do corpo pelo grupo (a lagoa é filha do group, mas o group se move) => contrabalança no update via parts
  return { group: g, wheels: [], legs: [], parts: { body, head, jaw, eyeL, eyeR, ripple: rip, pond } };
}
void shade;
