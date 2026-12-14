import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyWorldCurvatureToMaterial } from '../builders';
import type { BrasilMapConfig, RidgeLayer, RoadKind, ShoulderKind } from './maps';

export type Rng = () => number;
export const mulberry32 = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const pick = <T,>(r: Rng, arr: readonly T[]): T => arr[Math.floor(r() * arr.length) % arr.length];
export const range = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const shade = (hex: number, f: number): number => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c.getHex();
};
export const mixHex = (a: number, b: number, t: number): number => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

const hasDom = typeof document !== 'undefined';
const makeCanvas = (w: number, h: number): HTMLCanvasElement | null => {
  if (!hasDom) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/* ------------------------------------------------------------------ */
/* MATERIAIS COMPARTILHADOS (cel-shading cartoon + contorno preto)       */
/* ------------------------------------------------------------------ */
export type MatKind = 'solid' | 'leaf' | 'glass' | 'glow';

let _brasilToonGrad: THREE.DataTexture | null = null;
/** Rampa toon de 4 tons bem contrastados (mesmo padrão cartoon da Vila Tropical / Praia). */
export function getBrasilToonGradientMap(): THREE.DataTexture {
  if (_brasilToonGrad) return _brasilToonGrad;
  const steps = new Uint8Array([
    132, 132, 132, 255,
    182, 182, 182, 255,
    226, 226, 226, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(steps, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _brasilToonGrad = tex;
  return tex;
}

const matSets: Record<string, Record<MatKind, THREE.Material>> = {};
/** curved=true: materiais seguem a curvatura de horizonte do mundo; false: fundo fixo (horizonte). */
export function getBrasilMats(curved = true): Record<MatKind, THREE.Material> {
  const key = curved ? 'c' : 'f';
  if (matSets[key]) return matSets[key];
  const gradientMap = getBrasilToonGradientMap();
  const solid = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
  const leaf = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap, side: THREE.DoubleSide });
  const glass = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap, emissive: 0x1e486c, emissiveIntensity: 0.34 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (curved) [solid, leaf, glass, glow].forEach((m) => applyWorldCurvatureToMaterial(m));
  matSets[key] = { solid, leaf, glass, glow };
  return matSets[key];
}

const smoothHullCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/**
 * Gera uma cópia da geometria base com normais médias soldadas por posição espacial,
 * garantindo que o contorno preto BackSide extrude contínuo e sem frestas em quinas de caixas/cilindros.
 */
export function getSmoothBrasilHullGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const hit = smoothHullCache.get(geo);
  if (hit) return hit;
  let cloned = geo.clone();
  if (cloned.index) cloned = cloned.toNonIndexed();
  if (cloned.attributes.uv) cloned.deleteAttribute('uv');
  if (cloned.attributes.uv1) cloned.deleteAttribute('uv1');
  if (cloned.attributes.color) cloned.deleteAttribute('color');
  if (!cloned.getAttribute('normal')) cloned.computeVertexNormals();
  const pos = cloned.getAttribute('position');
  const norm = cloned.getAttribute('normal');
  if (pos && norm) {
    const accum = new Map<string, [number, number, number]>();
    for (let i = 0; i < pos.count; i++) {
      const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
      const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
      const prev = accum.get(k);
      if (prev) { prev[0] += nx; prev[1] += ny; prev[2] += nz; }
      else accum.set(k, [nx, ny, nz]);
    }
    for (let i = 0; i < pos.count; i++) {
      const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
      const sum = accum.get(k)!;
      const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
      norm.setXYZ(i, sum[0] / len, sum[1] / len, sum[2] / len);
    }
    norm.needsUpdate = true;
  }
  smoothHullCache.set(geo, cloned);
  return cloned;
}

const inkHullMatCache: Record<string, THREE.ShaderMaterial> = {};
/**
 * Contorno preto cartoon consistente em espaço de tela (mesmo shader da Vila Tropical / Copacabana),
 * compatível com a curvatura de horizonte do mundo.
 */
export function getBrasilInkHullMat(curved = true, variant: 'scenery' | 'prop' | 'backdrop' = 'scenery'): THREE.ShaderMaterial {
  const key = `${curved ? 'c' : 'f'}_${variant}`;
  if (inkHullMatCache[key]) return inkHullMatCache[key];
  const outlineSize = variant === 'prop' ? 0.0052 : variant === 'backdrop' ? 0.0022 : 0.0044;
  const minDistScale = variant === 'backdrop' ? 0.24 : 0.28;
  const maxDistScale = variant === 'prop' ? 1.12 : 0.98;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: { value: new THREE.Color(0x111014) },
      uOutlineSize: { value: outlineSize },
    },
    side: THREE.BackSide,
    depthWrite: true,
    transparent: false,
    fog: false,
    vertexShader: `
      uniform float uOutlineSize;
      void main() {
        vec3 transformed = position;
        #include <project_vertex>
        vec3 viewNorm = normalize(normalMatrix * normal);
        float xyLen = length(viewNorm.xy);
        vec2 viewDir = xyLen > 0.001 ? (viewNorm.xy / xyLen) * smoothstep(0.0, 0.22, xyLen) : vec2(0.0);
        float aspectInv = abs(projectionMatrix[1][1]) > 0.0001
          ? abs(projectionMatrix[0][0] / projectionMatrix[1][1])
          : 1.0;
        float distScale = clamp(20.0 / max(4.0, -mvPosition.z), ${minDistScale.toFixed(2)}, ${maxDistScale.toFixed(2)});
        float farAtten = smoothstep(195.0, 75.0, -mvPosition.z);
        float ndcThick = uOutlineSize * distScale * mix(0.45, 1.0, farAtten);
        if (gl_Position.w > 0.05) {
          gl_Position.xy += vec2(viewDir.x * aspectInv, viewDir.y) * ndcThick * gl_Position.w;
          gl_Position.z += 0.00024 * gl_Position.w;
        }
      }
    `,
    fragmentShader: `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
      }
    `,
  });
  mat.userData.skipColorGrade = true;
  if (curved) applyWorldCurvatureToMaterial(mat);
  inkHullMatCache[key] = mat;
  return mat;
}

const inkLineMatCache: Record<string, THREE.LineBasicMaterial> = {};
export function getBrasilInkLineMat(curved = true): THREE.LineBasicMaterial {
  const key = curved ? 'c' : 'f';
  if (inkLineMatCache[key]) return inkLineMatCache[key];
  const mat = new THREE.LineBasicMaterial({ color: 0x111014, transparent: true, opacity: 0.8 });
  mat.userData.skipColorGrade = true;
  if (curved) applyWorldCurvatureToMaterial(mat);
  inkLineMatCache[key] = mat;
  return mat;
}

/** Adiciona um contorno preto BackSide cartoon diretamente a uma Mesh avulsa (rodas, patas, jacaré, aves). */
export function attachBrasilCartoonHull(mesh: THREE.Mesh, curved = true, variant: 'scenery' | 'prop' | 'backdrop' = 'prop'): THREE.Mesh {
  const hull = new THREE.Mesh(getSmoothBrasilHullGeo(mesh.geometry), getBrasilInkHullMat(curved, variant));
  hull.userData.isOutlineMesh = true;
  hull.castShadow = false;
  hull.receiveShadow = false;
  mesh.add(hull);
  return hull;
}

let _sunbeamMat: THREE.ShaderMaterial | null = null;
/**
 * Material compartilhado para raios de luz volumétricos ("god rays") atravessando a copa da Amazônia.
 * Zero-GC, compatível com Node headless (sem DOM), aditivo, curvo no horizonte e sem contorno preto.
 */
export function getBrasilSunbeamMat(): THREE.ShaderMaterial {
  if (_sunbeamMat) return _sunbeamMat;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0xfff1a8) },
      uBotColor: { value: new THREE.Color(0x9ee878) },
      uOpacity: { value: 0.22 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec3 transformed = position;
        #include <project_vertex>
        vDist = -mvPosition.z;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vDist;
      uniform vec3 uTopColor;
      uniform vec3 uBotColor;
      uniform float uOpacity;
      void main() {
        // Perfil lateral macio + estrias sutis de frestas entre folhas
        float across = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float softSide = pow(max(0.0, across), 1.9);
        float streaks = 0.72 + 0.28 * sin(vUv.x * 22.0 + 0.6) * sin(vUv.x * 9.0 + 1.2);
        // Fade suave no topo (saída da copa) e perto da pista (sem corte duro no chão)
        float topFade = smoothstep(1.0, 0.72, vUv.y);
        float botFade = smoothstep(0.0, 0.42, vUv.y);
        // Atenuação próxima à câmera e no horizonte distante
        float nearFade = smoothstep(3.5, 13.0, vDist);
        float farFade = smoothstep(165.0, 55.0, vDist);
        float alpha = softSide * streaks * topFade * botFade * nearFade * farFade * uOpacity;
        vec3 col = mix(uBotColor, uTopColor, smoothstep(0.15, 0.85, vUv.y));
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  mat.userData.skipColorGrade = true;
  applyWorldCurvatureToMaterial(mat);
  _sunbeamMat = mat;
  return mat;
}

/* ------------------------------------------------------------------ */
/* BATCH — acumula primitivas, aplica cor por vértice e funde por material */
/* ------------------------------------------------------------------ */
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

const blobCache = new Map<number, THREE.BufferGeometry>();
/** Esfera orgânica deformada (copa/arbusto/nuvem) — suave, não facetada. */
export function blobGeometry(variant: number): THREE.BufferGeometry {
  const key = variant % 9;
  let g = blobCache.get(key);
  if (g) return g;
  const r = mulberry32(777 + key * 31);
  g = new THREE.SphereGeometry(1, 10, 7);
  const p = g.attributes.position;
  const f1 = 1.4 + r() * 1.8, f2 = 2 + r() * 2, ph = r() * 6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.17 * Math.sin(x * f1 * 2 + ph) * Math.cos(z * f2 * 2 + ph * 0.7) + 0.1 * Math.sin(y * f2 * 3 + ph);
    p.setXYZ(i, x * n, y * (n * 0.92), z * n);
  }
  g.computeVertexNormals();
  blobCache.set(key, g);
  return g;
}

interface PartOpts {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  sx?: number; sy?: number; sz?: number;
}

export class Batch {
  private parts: Record<MatKind, THREE.BufferGeometry[]> = { solid: [], leaf: [], glass: [], glow: [] };
  private hullParts: THREE.BufferGeometry[] = [];
  private edgeParts: THREE.BufferGeometry[] = [];
  tris = 0;

  add(kind: MatKind, geo: THREE.BufferGeometry, color: number, o: PartOpts = {}): this {
    let g = geo.clone();
    _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ');
    _q.setFromEuler(_e);
    _v.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    _m4.compose(_v, _q, _s);
    g.applyMatrix4(_m4);
    if (g.index) g = g.toNonIndexed();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.setHex(color);
    const baseY = o.y ?? 0;
    for (let i = 0; i < n; i++) {
      // oclusão ambiente suave: mantém cores cartoon vibrantes com profundidade na base
      const wy = g.attributes.position.getY(i);
      const ao = 0.86 + 0.14 * Math.min(1, Math.max(0, (wy - Math.min(0, baseY)) / 3.2));
      col[i * 3] = Math.min(1, _c.r * ao);
      col[i * 3 + 1] = Math.min(1, _c.g * ao);
      col[i * 3 + 2] = Math.min(1, _c.b * ao);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.tris += n / 3;
    this.parts[kind].push(g);

    // Classifica geometria para contorno preto cartoon (silhueta BackSide + arestas arquitetônicas)
    if (kind !== 'glow') {
      const geoType = geo.type;
      const isFlatPlane = geoType === 'PlaneGeometry' || geoType === 'CircleGeometry' || geoType === 'RingGeometry';
      const isHorizontalDecal = isFlatPlane && Math.abs((o.rx ?? 0) + Math.PI / 2) < 0.18;
      const isOrganicRound = geoType === 'SphereGeometry' || geoType === 'CylinderGeometry';

      if (!isFlatPlane && (kind === 'solid' || kind === 'leaf')) {
        const hg = getSmoothBrasilHullGeo(geo).clone();
        hg.applyMatrix4(_m4);
        this.hullParts.push(hg);
      }

      if (!isHorizontalDecal && !isOrganicRound) {
        if (kind === 'solid' || kind === 'glass') {
          const eg = g.clone();
          if (eg.attributes.color) eg.deleteAttribute('color');
          if (eg.attributes.normal) eg.deleteAttribute('normal');
          this.edgeParts.push(eg);
        } else if (kind === 'leaf' && isFlatPlane && Math.max(o.sx ?? 1, o.sy ?? 1) >= 0.45) {
          const eg = g.clone();
          if (eg.attributes.color) eg.deleteAttribute('color');
          if (eg.attributes.normal) eg.deleteAttribute('normal');
          this.edgeParts.push(eg);
        }
      }
    }
    return this;
  }

  /** caixa com base em y */
  box(kind: MatKind, color: number, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) {
    return this.add(kind, BOX, color, { x, y: y + h / 2, z, sx: w, sy: h, sz: d, ry, rx, rz });
  }
  /** cilindro/tronco com base em y (ou centrado em y quando horizontal rx/rz = ±PI/2) */
  cyl(kind: MatKind, color: number, x: number, y: number, z: number, rTop: number, rBot: number, h: number, seg = 14, rx = 0, rz = 0) {
    const key = `${rTop.toFixed(3)}_${rBot.toFixed(3)}_${seg}`;
    let g = cylCache.get(key);
    if (!g) {
      g = new THREE.CylinderGeometry(rTop, rBot, 1, seg, 1);
      cylCache.set(key, g);
    }
    const yOff = (h / 2) * Math.abs(Math.cos(rx) * Math.cos(rz));
    return this.add(kind, g, color, { x, y: y + yOff, z, sy: h, rx, rz });
  }
  /** cilindro conectado exatamente entre (x0,y0,z0) [rBot] e (x1,y1,z1) [rTop] — zero flutuação/desconexão */
  segment(kind: MatKind, color: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, rTop: number, rBot: number, seg = 10) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return this;
    const key = `${rTop.toFixed(3)}_${rBot.toFixed(3)}_${seg}`;
    let g = cylCache.get(key);
    if (!g) {
      g = new THREE.CylinderGeometry(rTop, rBot, 1, seg, 1);
      cylCache.set(key, g);
    }
    const ux = dx / len, uy = dy / len, uz = dz / len;
    const rx = Math.acos(Math.max(-1, Math.min(1, uy)));
    const ry = Math.atan2(ux, uz);
    return this.add(kind, g, color, { x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, z: (z0 + z1) * 0.5, sy: len, rx, ry, rz: 0 });
  }
  cone(kind: MatKind, color: number, x: number, y: number, z: number, r: number, h: number, seg = 12, rx = 0, rz = 0) {
    return this.cyl(kind, color, x, y, z, 0.001, r, h, seg, rx, rz);
  }
  sph(kind: MatKind, color: number, x: number, y: number, z: number, rx: number, ry = rx, rz = rx) {
    return this.add(kind, SPHERE, color, { x, y, z, sx: rx, sy: ry, sz: rz });
  }
  blob(kind: MatKind, color: number, x: number, y: number, z: number, r: number, sy = 0.85, variant = 0) {
    return this.add(kind, blobGeometry(variant), color, { x, y, z, sx: r, sy: r * sy, sz: r, ry: variant * 1.3 });
  }
  quad(kind: MatKind, color: number, x: number, y: number, z: number, w: number, h: number, ry = 0, rx = 0) {
    return this.add(kind, QUAD, color, { x, y, z, sx: w, sy: h, ry, rx });
  }
  /** plano horizontal (faixa de estrada, água etc.) */
  flat(kind: MatKind, color: number, x: number, y: number, z: number, w: number, d: number, ry = 0) {
    return this.add(kind, QUAD, color, { x, y, z, sx: w, sy: d, rx: -Math.PI / 2, ry });
  }
  disc(kind: MatKind, color: number, x: number, y: number, z: number, r: number, sz = 1, seg = 20) {
    const key = `d${seg}`;
    let g = cylCache.get(key);
    if (!g) {
      g = new THREE.CircleGeometry(1, seg);
      cylCache.set(key, g);
    }
    return this.add(kind, g, color, { x, y, z, rx: -Math.PI / 2, sx: r, sy: r * sz });
  }

  build(shadow = false, curved = true, outline = true): THREE.Group {
    const mats = getBrasilMats(curved);
    const grp = new THREE.Group();
    (Object.keys(this.parts) as MatKind[]).forEach((k) => {
      const arr = this.parts[k];
      if (!arr.length) return;
      const merged = mergeGeometries(arr, false);
      arr.forEach((g) => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mats[k]);
      mesh.castShadow = shadow && k !== 'glow';
      mesh.receiveShadow = k !== 'glow';
      grp.add(mesh);
    });
    if (outline && this.hullParts.length) {
      const mergedHull = mergeGeometries(this.hullParts, false);
      this.hullParts.forEach((g) => g.dispose());
      if (mergedHull) {
        const variant = !curved ? 'backdrop' : shadow ? 'prop' : 'scenery';
        const hullMesh = new THREE.Mesh(mergedHull, getBrasilInkHullMat(curved, variant));
        hullMesh.userData.isOutlineMesh = true;
        hullMesh.userData.mergedLodBucket = 'lod1';
        hullMesh.castShadow = false;
        hullMesh.receiveShadow = false;
        grp.add(hullMesh);
      }
    } else {
      this.hullParts.forEach((g) => g.dispose());
    }
    if (outline && curved && this.edgeParts.length) {
      const mergedEdgesSrc = mergeGeometries(this.edgeParts, false);
      this.edgeParts.forEach((g) => g.dispose());
      if (mergedEdgesSrc) {
        const edgesGeo = new THREE.EdgesGeometry(mergedEdgesSrc, 28);
        mergedEdgesSrc.dispose();
        const line = new THREE.LineSegments(edgesGeo, getBrasilInkLineMat(curved));
        line.userData.isOutlineMesh = true;
        grp.add(line);
      }
    } else {
      this.edgeParts.forEach((g) => g.dispose());
    }
    this.parts = { solid: [], leaf: [], glass: [], glow: [] };
    this.hullParts = [];
    this.edgeParts = [];
    return grp;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPHERE = new THREE.SphereGeometry(1, 16, 12);
const QUAD = new THREE.PlaneGeometry(1, 1);
const cylCache = new Map<string, THREE.BufferGeometry>();

/* ------------------------------------------------------------------ */
/* TEXTURAS PROCEDURAIS (estrada / acostamento)                          */
/* ------------------------------------------------------------------ */
const css = (hex: number) => '#' + new THREE.Color(hex).getHexString();
const finishTex = (cv: HTMLCanvasElement, aniso: number): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.max(1, Math.min(8, aniso));
  return t;
};
function noiseSpeckle(ctx: CanvasRenderingContext2D, w: number, h: number, r: Rng, n: number, cols: string[], size: number) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = cols[Math.floor(r() * cols.length)];
    ctx.globalAlpha = 0.18 + r() * 0.35;
    const s = 1 + r() * size;
    ctx.fillRect(r() * w, r() * h, s, s * (0.6 + r()));
  }
  ctx.globalAlpha = 1;
}

export function createBrasilRoadTexture(kind: RoadKind, tint: number, aniso: number): THREE.CanvasTexture | null {
  const cv = makeCanvas(512, 512);
  if (!cv) return null;
  const ctx = cv.getContext('2d')!;
  const r = mulberry32(kind.length * 977 + tint);
  const W = 512, H = 512;
  ctx.fillStyle = css(tint);
  ctx.fillRect(0, 0, W, H);
  if (kind === 'asphalt') {
    ctx.fillStyle = css(shade(tint, 0.42));
    ctx.fillRect(0, 0, W, H);
    noiseSpeckle(ctx, W, H, r, 5000, ['#222', '#555', '#777', '#333'], 2.4);
    // faixas de pista (limites em ±1.575m em 11.6m) + bordas com contorno cartoon escuro
    for (const u of [0.364, 0.636]) {
      for (let y = 0; y < H; y += 128) {
        ctx.fillStyle = '#15141a';
        ctx.fillRect(u * W - 5, y + 12, 10, 74);
        ctx.fillStyle = '#f7f1d0';
        ctx.fillRect(u * W - 3, y + 14, 6, 70);
      }
    }
    ctx.fillStyle = '#15141a';
    ctx.fillRect(0.045 * W - 2, 0, 9, H);
    ctx.fillRect(0.955 * W - 7, 0, 9, H);
    ctx.fillStyle = '#ffd23a';
    ctx.fillRect(0.045 * W, 0, 5, H);
    ctx.fillRect(0.955 * W - 5, 0, 5, H);
    ctx.fillStyle = 'rgba(17,16,20,0.65)';
    ctx.fillRect(0, 0, 5, H);
    ctx.fillRect(W - 5, 0, 5, H);
    // remendos
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(20,20,22,0.35)';
      ctx.fillRect(r() * W, r() * H, 30 + r() * 60, 18 + r() * 40);
    }
  } else if (kind === 'cobble') {
    ctx.fillStyle = css(shade(tint, 0.55));
    ctx.fillRect(0, 0, W, H);
    const cols = [shade(tint, 0.95), shade(tint, 0.8), shade(tint, 1.05), shade(tint, 0.7), mixHex(tint, 0x8a6a50, 0.4)];
    for (let y = 0; y < H; y += 32) {
      for (let x = ((y / 32) % 2) * 20 - 20; x < W; x += 40) {
        ctx.fillStyle = css(cols[Math.floor(r() * cols.length)]);
        ctx.beginPath();
        const rr = 5;
        const px = x + 2, py = y + 2, pw = 36, ph = 28;
        ctx.moveTo(px + rr, py);
        ctx.arcTo(px + pw, py, px + pw, py + ph, rr);
        ctx.arcTo(px + pw, py + ph, px, py + ph, rr);
        ctx.arcTo(px, py + ph, px, py, rr);
        ctx.arcTo(px, py, px + pw, py, rr);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,18,24,0.68)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(px + 4, py + 3, pw - 12, 4);
      }
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = css(tint);
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(190,160,110,0.28)';
      ctx.lineWidth = 2 + r() * 3;
      ctx.beginPath();
      const y = r() * H;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.3, y + 14, W * 0.6, y - 14, W, y + 6);
      ctx.stroke();
    }
    noiseSpeckle(ctx, W, H, r, 2500, ['#fff6dc', '#cdb98a', '#e8d9b0'], 2);
    // pegadas de pneus
    ctx.fillStyle = 'rgba(150,120,80,0.28)';
    for (const u of [0.31, 0.37, 0.63, 0.69]) ctx.fillRect(u * W - 7, 0, 14, H);
  } else if (kind === 'jungle') {
    // Estrada VERDE de selva amazônica: musgo/grama úmida + trilhas de terra úmida + folhinhas + sombra dappled das copas
    const baseG = ctx.createLinearGradient(0, 0, W, 0);
    baseG.addColorStop(0.0, '#1e4e24');
    baseG.addColorStop(0.14, '#2d6e35');
    baseG.addColorStop(0.5, '#3e8540');
    baseG.addColorStop(0.86, '#2d6e35');
    baseG.addColorStop(1.0, '#1e4e24');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 0, W, H);
    // Microtextura orgânica de musgo, folhas e grama úmida
    noiseSpeckle(ctx, W, H, r, 4800, ['#1b4820', '#2b6a32', '#499846', '#5aa84c', '#3d4c26'], 3.0);
    // Trilhas de terra úmida / lama escura onde passam pneus e patas (chão úmido da Amazônia!)
    for (const u of [0.26, 0.36, 0.64, 0.74]) {
      const tg = ctx.createLinearGradient((u - 0.06) * W, 0, (u + 0.06) * W, 0);
      tg.addColorStop(0, 'rgba(62, 41, 20, 0)');
      tg.addColorStop(0.5, 'rgba(62, 41, 20, 0.68)');
      tg.addColorStop(1, 'rgba(62, 41, 20, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect((u - 0.06) * W, 0, 0.12 * W, H);
    }
    // Trilha central de lama úmida
    const cg = ctx.createLinearGradient(0.43 * W, 0, 0.57 * W, 0);
    cg.addColorStop(0, 'rgba(56, 38, 19, 0)');
    cg.addColorStop(0.5, 'rgba(56, 38, 19, 0.44)');
    cg.addColorStop(1, 'rgba(56, 38, 19, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0.43 * W, 0, 0.14 * W, H);
    // Poças de lama úmida com brilho especular sutil de chão encharcado
    for (let i = 0; i < 16; i++) {
      const mx = W * (0.14 + r() * 0.72), my = r() * H;
      const mrx = 18 + r() * 44, mry = 12 + r() * 28;
      ctx.fillStyle = 'rgba(48, 31, 14, 0.56)';
      ctx.beginPath();
      ctx.ellipse(mx, my, mrx, mry, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(135, 196, 178, 0.20)';
      ctx.beginPath();
      ctx.ellipse(mx - mrx * 0.18, my - mry * 0.16, mrx * 0.52, mry * 0.34, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Manchas de sombra dappled das copas (cobrem a pista com sombras orgânicas de dossel fechado)
    for (let i = 0; i < 24; i++) {
      const sx = r() * W, sy = r() * H;
      const rx = 28 + r() * 68, ry = 18 + r() * 44;
      const sg = ctx.createRadialGradient(sx, sy, rx * 0.1, sx, sy, rx);
      sg.addColorStop(0, 'rgba(10, 34, 14, 0.38)');
      sg.addColorStop(0.65, 'rgba(14, 44, 18, 0.22)');
      sg.addColorStop(1, 'rgba(14, 44, 18, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Clarões suaves de luz solar filtrada pelas folhas
    for (let i = 0; i < 8; i++) {
      const lx = W * (0.2 + r() * 0.6), ly = r() * H;
      const lr = 16 + r() * 28;
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
      lg.addColorStop(0, 'rgba(220, 245, 138, 0.22)');
      lg.addColorStop(1, 'rgba(220, 245, 138, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Folhinhas caídas na trilha
    const leafCols = ['#6cb548', '#89bc4a', '#a68d38', '#255a2a', '#4f9c42'];
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = leafCols[Math.floor(r() * leafCols.length)];
      ctx.beginPath();
      ctx.ellipse(r() * W, r() * H, 2.5 + r() * 4.5, 1.4 + r() * 2.4, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bordas sombreadas com contorno cartoon escuro + musgo denso
    ctx.fillStyle = 'rgba(14, 24, 14, 0.72)';
    ctx.fillRect(0, 0, 8, H);
    ctx.fillRect(W - 8, 0, 8, H);
    ctx.fillStyle = 'rgba(24, 68, 28, 0.45)';
    ctx.fillRect(8, 0, 14, H);
    ctx.fillRect(W - 22, 0, 14, H);
  } else {
    // dirt / redclay: trilhas de pneu, pedrinhas e poeira
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, css(shade(tint, 0.86)));
    g.addColorStop(0.5, css(shade(tint, 1.06)));
    g.addColorStop(1, css(shade(tint, 0.86)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    noiseSpeckle(ctx, W, H, r, 4200, [css(shade(tint, 0.6)), css(shade(tint, 1.25)), '#6b4a2a', '#e8c9a0'], 3.2);
    for (const u of [0.2, 0.34, 0.5, 0.66, 0.8]) {
      ctx.fillStyle = 'rgba(70,40,20,0.22)';
      ctx.fillRect(u * W - 9, 0, 18, H);
      ctx.fillStyle = 'rgba(255,230,190,0.1)';
      ctx.fillRect(u * W - 2, 0, 4, H);
    }
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = 'rgba(60,35,18,0.4)';
      ctx.beginPath();
      ctx.ellipse(r() * W, r() * H, 3 + r() * 9, 2 + r() * 5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,18,22,0.55)';
    ctx.fillRect(0, 0, 5, H);
    ctx.fillRect(W - 5, 0, 5, H);
    ctx.fillStyle = 'rgba(40,90,30,0.22)';
    ctx.fillRect(5, 0, 6, H);
    ctx.fillRect(W - 11, 0, 6, H);
  }
  return finishTex(cv, aniso);
}

export function createBrasilShoulderTexture(kind: ShoulderKind, color: number, aniso: number): THREE.CanvasTexture | null {
  const cv = makeCanvas(256, 256);
  if (!cv) return null;
  const ctx = cv.getContext('2d')!;
  const r = mulberry32(kind.length * 131 + color);
  const W = 256;
  ctx.fillStyle = css(color);
  ctx.fillRect(0, 0, W, W);
  if (kind === 'grass') {
    for (let i = 0; i < 2600; i++) {
      ctx.strokeStyle = css(shade(color, 0.7 + r() * 0.6));
      ctx.lineWidth = 1;
      const x = r() * W, y = r() * W;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 6);
      ctx.stroke();
    }
  } else if (kind === 'paving') {
    ctx.fillStyle = css(shade(color, 0.8));
    ctx.fillRect(0, 0, W, W);
    for (let y = 0; y < W; y += 32) for (let x = 0; x < W; x += 32) {
      ctx.fillStyle = css(shade(color, 0.92 + r() * 0.14));
      ctx.fillRect(x + 1.5, y + 1.5, 29, 29);
    }
  } else if (kind === 'mud') {
    const baseC = new THREE.Color(color);
    const isForest = baseC.g > baseC.r * 1.25;
    noiseSpeckle(
      ctx,
      W,
      W,
      r,
      1900,
      isForest
        ? ['#14381a', '#235828', '#337435', '#42321c', '#1c4a22']
        : ['#2a1a0c', '#5a3a1c', '#7a5a34', '#3b6a2a'],
      4,
    );
    ctx.fillStyle = isForest ? 'rgba(20,65,24,0.38)' : 'rgba(40,90,40,0.3)';
    for (let i = 0; i < 20; i++) ctx.fillRect(r() * W, r() * W, 14 + r() * 30, 6 + r() * 10);
  } else {
    noiseSpeckle(ctx, W, W, r, 2600, [css(shade(color, 0.7)), css(shade(color, 1.2)), css(shade(color, 0.9))], 2.6);
  }
  const t = finishTex(cv, aniso);
  return t;
}

/* ------------------------------------------------------------------ */
/* CÉU REALISTA — domo gradiente + nuvens cúmulos volumosas              */
/* ------------------------------------------------------------------ */
const cloudTexCache = new Map<string, THREE.CanvasTexture>();
export function createCumulusTexture(variant: number, warm: number): THREE.CanvasTexture | null {
  const key = `${variant}_${warm.toFixed(2)}`;
  const hit = cloudTexCache.get(key);
  if (hit) return hit;
  const W = 512, H = 288;
  const cv = makeCanvas(W, H);
  if (!cv) return null;
  const ctx = cv.getContext('2d')!;
  const r = mulberry32(4242 + variant * 53);
  ctx.clearRect(0, 0, W, H);
  const puffs: Array<[number, number, number]> = [];
  const n = 26 + Math.floor(r() * 12);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = W * (0.14 + 0.72 * t) + (r() - 0.5) * 36;
    const hump = Math.sin(t * Math.PI);
    const rad = 34 + r() * 40 + hump * 38;
    const y = H * 0.66 - hump * H * 0.2 - r() * 40 * hump;
    puffs.push([x, y, rad]);
  }
  const draw = (dx: number, dy: number, scale: number, inner: string, mid: string, outer: string, alpha: number) => {
    for (const [x, y, rad] of puffs) {
      const g = ctx.createRadialGradient(x + dx, y + dy, rad * 0.05, x + dx, y + dy, rad * scale);
      g.addColorStop(0, inner);
      g.addColorStop(0.55, mid);
      g.addColorStop(1, outer);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, rad * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const warmCol = (w: number, a: number) => {
    const c = new THREE.Color().setRGB(1, 1 - 0.34 * w, 1 - 0.62 * w);
    return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
  };
  // sombra de base (cinza-azulado) — dá volume
  draw(0, 20, 1.0, 'rgba(120,140,175,0.85)', 'rgba(140,158,190,0.55)', 'rgba(150,170,200,0)', 0.85);
  // corpo
  draw(-4, 0, 0.98, warmCol(warm * 0.4, 0.98), warmCol(warm * 0.55, 0.78), warmCol(warm * 0.6, 0), 0.95);
  // topo iluminado
  draw(-8, -16, 0.7, warmCol(warm, 1), warmCol(warm, 0.55), warmCol(warm, 0), 0.9);
  draw(-10, -24, 0.42, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)', 0.7);
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  cloudTexCache.set(key, t);
  return t;
}

export interface BrasilSky {
  group: THREE.Group;
  update: (t: number, camX: number) => void;
  setLight?: (f: number) => void;
  dispose: () => void;
}

/** Nuvens volumétricas em sprites (usável também nos mapas originais). */
export function buildCumulusLayer(cover: number, warm: number, seed: number): BrasilSky {
  const group = new THREE.Group();
  const r = mulberry32(seed);
  const sprites: Array<{ s: THREE.Sprite; spd: number; baseX: number }> = [];
  const mats: THREE.SpriteMaterial[] = [];
  const geoCount = Math.round(18 + cover * 22);
  for (let i = 0; i < geoCount; i++) {
    const tex = createCumulusTexture(i % 6, warm);
    if (!tex) break;
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.96 });
    mats.push(m);
    const s = new THREE.Sprite(m);
    const ang = (r() - 0.5) * Math.PI * 1.25; // frente (−z) ± ~110°
    const dist = 170 + r() * 90;
    const near = r() < 0.28;
    const w = (near ? 120 : 70) + r() * (near ? 90 : 90);
    s.scale.set(w, w * 0.5625, 1);
    const baseX = Math.sin(ang) * dist * 1.25;
    s.position.set(baseX, (near ? 38 : 24) + r() * 64 * (near ? 0.6 : 1) + (Math.abs(Math.sin(ang)) < 0.2 ? 0 : 8), -Math.cos(ang) * dist - 20);
    s.renderOrder = -1;
    group.add(s);
    sprites.push({ s, spd: 0.4 + r() * 0.9, baseX });
  }
  return {
    group,
    update: (t, camX) => {
      for (const c of sprites) {
        const range = 520;
        let x = ((c.baseX + t * c.spd + 260) % range) - 260;
        if (x < -260) x += range;
        c.s.position.x = x + camX * 0.15;
      }
    },
    setLight: (f: number) => {
      const k = 0.22 + 0.78 * Math.max(0, Math.min(1, f));
      for (const m of mats) m.color.setScalar(k);
    },
    dispose: () => {
      mats.forEach((m) => m.dispose());
    },
  };
}

export function buildBrasilSkyDome(cfg: BrasilMapConfig): { mesh: THREE.Mesh; sunDir: THREE.Vector3; dispose: () => void } {
  const geo = new THREE.SphereGeometry(300, 32, 20);
  const sunDir = new THREE.Vector3(...cfg.sunPos).normalize();
  // posição aparente do sol no céu: baixa quando sunPos.y pequeno (pôr do sol)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(cfg.zenith) },
      uMid: { value: new THREE.Color(cfg.mid) },
      uHor: { value: new THREE.Color(cfg.horizon) },
      uSun: { value: new THREE.Vector3(sunDir.x, Math.max(0.03, sunDir.y * 0.5), sunDir.z).normalize() },
      uSunCol: { value: new THREE.Color(cfg.sunColor) },
      uDisc: { value: cfg.sunDisc },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vDir; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uDisc;
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        float sd = max(dot(normalize(vDir), uSun), 0.0);
        // Detecta sol alaranjado/quente (Sertão, Pampa) para manter o disco e a auréola alaranjado-dourados vibrantes
        float warmFactor = clamp((uSunCol.r - uSunCol.b) * 1.6, 0.0, 1.0);
        col += uSunCol * pow(sd, 5.0) * (0.24 + 0.16 * warmFactor) * (0.6 + uDisc * 0.28);
        col += uSunCol * pow(sd, 24.0) * (0.36 + 0.24 * warmFactor);
        col += uSunCol * pow(sd, 72.0) * 0.45;
        float discEdge = smoothstep(0.9990 - uDisc * 0.0019, 0.99975 - uDisc * 0.0005, sd) * step(0.01, uDisc);
        float discCore = smoothstep(0.99945 - uDisc * 0.0012, 0.99992 - uDisc * 0.0002, sd) * step(0.01, uDisc);
        vec3 rimSun = mix(vec3(1.0, 0.96, 0.84), mix(uSunCol * 1.15, vec3(1.0, 0.62, 0.16), 0.45), warmFactor);
        vec3 coreSun = mix(vec3(1.0, 0.98, 0.90), vec3(1.0, 0.84, 0.36), warmFactor);
        vec3 discCol = mix(rimSun, coreSun, discCore);
        col = mix(col, discCol, discEdge);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;
  return { mesh, sunDir, dispose: () => { geo.dispose(); mat.dispose(); } };
}

/* ------------------------------------------------------------------ */
/* HORIZONTE COM PROFUNDIDADE — camadas de morros/chapadas/prédios       */
/* ------------------------------------------------------------------ */
export function buildRidge(layer: RidgeLayer, horizonCol: number, depthMix: number, seed: number): THREE.Mesh {
  const r = mulberry32(seed);
  const segs = 90;
  const width = 900;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color(mixHex(layer.color, horizonCol, depthMix));
  const top = base.clone().lerp(new THREE.Color(0xffffff), 0.12);
  const bottom = base.clone().lerp(new THREE.Color(horizonCol), 0.55);
  const ph1 = r() * 10, ph2 = r() * 10, ph3 = r() * 10;
  for (let i = 0; i <= segs; i++) {
    const x = -width / 2 + (width * i) / segs;
    const n = Math.sin(x * layer.freq + ph1) * 0.5 + Math.sin(x * layer.freq * 2.3 + ph2) * 0.3 + Math.sin(x * layer.freq * 5.1 + ph3) * 0.2;
    let h = layer.height * 0.55 + layer.amp * n;
    if (layer.flat) {
      const cap = layer.height * (0.7 + 0.1 * Math.sin(x * 0.011 + ph2));
      h = h * (1 - layer.flat) + Math.min(h, cap) * layer.flat + (h > cap ? 0 : 0);
      if (h > cap * 0.92) h = cap * (0.92 + 0.08 * Math.sin(x * 0.2));
    }
    h = Math.max(4, h);
    pos.push(x, (layer.y ?? -4) + h, layer.z, x, (layer.y ?? -4) - 4, layer.z);
    col.push(top.r, top.g, top.b, bottom.r, bottom.g, bottom.b);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return mesh;
}

/** Chão distante para nunca existir "fundo vazio" além do asfalto. */
export function buildFarGround(cfg: BrasilMapConfig): THREE.Mesh {
  const g = new THREE.PlaneGeometry(900, 700, 40, 30);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c1 = new THREE.Color(cfg.ground), c2 = new THREE.Color(cfg.ground2), fogc = new THREE.Color(cfg.fogColor);
  const r = mulberry32(cfg.seed);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const n = Math.sin(x * 0.03) * Math.cos(z * 0.025) * 0.5 + 0.5;
    const edge = Math.min(1, Math.max(0, (-z - 40) / 300));
    const hh = Math.abs(x) > 112 ? (Math.sin(x * 0.045 + z * 0.02) * 3.2 + Math.sin(z * 0.06) * 2.4) * Math.min(1, (Math.abs(x) - 112) / 50) : 0;
    p.setY(i, Math.max(-0.4, hh) - 0.12);
    const c = c1.clone().lerp(c2, n * 0.7 + r() * 0.15).lerp(fogc, edge * 0.55);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getBrasilToonGradientMap() });
  applyWorldCurvatureToMaterial(m);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(0, 0, -250);
  mesh.receiveShadow = false;
  mesh.userData.isFarGround = true;
  return mesh;
}
