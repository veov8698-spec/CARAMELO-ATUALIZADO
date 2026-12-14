import * as THREE from 'three';
import {
  getTrophyById,
  type TrophyId,
  type TrophyMaterialTier,
} from './trophiesCatalog';

export type Trophy3DModelId = TrophyId | 'generic_gray' | 'hardcore_champion_floating';

export interface Built3DTrophy {
  trophyId: Trophy3DModelId;
  unlocked: boolean;
  root: THREE.Group;
  update: (dt: number, elapsed: number, hovered?: boolean) => void;
  dispose: () => void;
}

interface MaterialPBRMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

interface ResolvedTrophyVisual {
  materialTier: TrophyMaterialTier;
  detailLevel: 1 | 2 | 3 | 4 | 5;
  cupColor: number;
  cupEmissive: number;
  cupEmissiveInt: number;
  rimColor: number;
  handleColor: number;
  baseColor: number;
  plaqueColor: number;
  wingColor: number;
  gemColor: number;
  gemEmissive: number;
  boneColor: number;
  boneRibbonColor: number;
  inkColor: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  bumpScale: number;
  radialSegments: number;
  boxyCardboardCup: boolean;
  hasWingOrnaments: boolean;
  hasOrbitalHalos: boolean;
  hasOrbitalCrystals: boolean;
  orbitalCount: number;
  badgeType:
    | 'flame'
    | 'paws'
    | 'fangs'
    | 'bone'
    | 'shield'
    | 'star'
    | 'pizzabox'
    | 'bolt'
    | 'crown_star'
    | 'lock';
}

const OUTLINE_COLOR_UNLOCKED = 0x160a05;
const OUTLINE_COLOR_LOCKED = 0x18181b;

// Cache global de texturas PBR+Cartoon por Tier de Material.
// Nunca descartado no dispose() individual dos troféus para evitar invalidar texturas entre trocas de aba.
const MATERIAL_TEXTURE_CACHE = new Map<TrophyMaterialTier, MaterialPBRMaps>();

function createCanvasPair(size = 256): {
  diff: HTMLCanvasElement;
  dctx: CanvasRenderingContext2D;
  bump: HTMLCanvasElement;
  bctx: CanvasRenderingContext2D;
  rough: HTMLCanvasElement;
  rctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  try {
    const diff = document.createElement('canvas');
    const bump = document.createElement('canvas');
    const rough = document.createElement('canvas');
    diff.width = bump.width = rough.width = size;
    diff.height = bump.height = rough.height = size;
    const dctx = diff.getContext('2d');
    const bctx = bump.getContext('2d');
    const rctx = rough.getContext('2d');
    if (!dctx || !bctx || !rctx) return null;
    return { diff, dctx, bump, bctx, rough, rctx };
  } catch {
    return null;
  }
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getProceduralMaterialMaps(tier: TrophyMaterialTier): MaterialPBRMaps | null {
  const cached = MATERIAL_TEXTURE_CACHE.get(tier);
  if (cached) return cached;

  const pack = createCanvasPair(256);
  if (!pack) return null;

  const { diff, dctx, bump, bctx, rough, rctx } = pack;
  const W = 256;
  const rand = seededRand(tier.length * 7919 + tier.charCodeAt(0) * 131);

  if (tier === 'cardboard') {
    // Kraft realista + fita cartoon adesiva
    dctx.fillStyle = '#c8955e';
    dctx.fillRect(0, 0, W, W);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, W, W);
    rctx.fillStyle = '#dadada';
    rctx.fillRect(0, 0, W, W);

    // Caneluras de papelão ondulado vertical
    for (let x = 0; x < W; x += 8) {
      dctx.fillStyle = x % 16 === 0 ? 'rgba(90, 50, 18, 0.14)' : 'rgba(255, 224, 184, 0.12)';
      dctx.fillRect(x, 0, 4, W);
      bctx.fillStyle = x % 16 === 0 ? '#686868' : '#a8a8a8';
      bctx.fillRect(x, 0, 4, W);
    }

    // Fibras de papel reciclado
    for (let i = 0; i < 650; i += 1) {
      const px = rand() * W;
      const py = rand() * W;
      const len = 3 + rand() * 8;
      dctx.strokeStyle = rand() > 0.45 ? 'rgba(82, 46, 20, 0.25)' : 'rgba(245, 212, 165, 0.24)';
      dctx.lineWidth = 1;
      dctx.beginPath();
      dctx.moveTo(px, py);
      dctx.lineTo(px + (rand() - 0.5) * len, py + (rand() - 0.5) * len);
      dctx.stroke();
    }

    // Faixa de fita adesiva cartoon amarelada no centro/borda
    dctx.fillStyle = 'rgba(239, 206, 134, 0.52)';
    dctx.fillRect(0, 108, W, 38);
    dctx.strokeStyle = 'rgba(110, 65, 24, 0.35)';
    dctx.lineWidth = 2;
    dctx.strokeRect(-2, 108, W + 4, 38);
    rctx.fillStyle = '#484848'; // Fita mais brilhante que o papelão fosco
    rctx.fillRect(0, 108, W, 38);
  } else if (tier === 'wood') {
    // Madeira nobre envernizada com veios orgânicos e nós cartoon
    const g = dctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#8d471c');
    g.addColorStop(0.5, '#b6642b');
    g.addColorStop(1, '#854017');
    dctx.fillStyle = g;
    dctx.fillRect(0, 0, W, W);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, W, W);
    rctx.fillStyle = '#858585';
    rctx.fillRect(0, 0, W, W);

    for (let y = 0; y < W; y += 5) {
      dctx.beginPath();
      bctx.beginPath();
      const phase = y * 0.14;
      for (let x = 0; x <= W; x += 8) {
        const yy = y + Math.sin(x * 0.045 + phase) * 5.2;
        if (x === 0) {
          dctx.moveTo(x, yy);
          bctx.moveTo(x, yy);
        } else {
          dctx.lineTo(x, yy);
          bctx.lineTo(x, yy);
        }
      }
      dctx.strokeStyle = y % 15 === 0 ? 'rgba(54, 22, 6, 0.42)' : 'rgba(243, 180, 110, 0.18)';
      dctx.lineWidth = y % 15 === 0 ? 2.1 : 1.1;
      dctx.stroke();

      bctx.strokeStyle = y % 15 === 0 ? '#555555' : '#9c9c9c';
      bctx.lineWidth = 1.6;
      bctx.stroke();
    }

    // Dois nós sutis da madeira
    for (const knot of [
      { x: 74, y: 82, rx: 18, ry: 9 },
      { x: 188, y: 176, rx: 22, ry: 10 },
    ]) {
      for (let ring = 4; ring >= 1; ring -= 1) {
        dctx.strokeStyle = 'rgba(58, 24, 8, 0.34)';
        dctx.lineWidth = 1.6;
        dctx.beginPath();
        dctx.ellipse(knot.x, knot.y, (knot.rx * ring) / 4, (knot.ry * ring) / 4, 0.12, 0, Math.PI * 2);
        dctx.stroke();
      }
    }
  } else if (tier === 'bronze' || tier === 'silver' || tier === 'gold') {
    // Metais escovados realista + faixa cartoon brilhante
    const stops =
      tier === 'bronze'
        ? ['#a85220', '#eb934f', '#ffc68c', '#b45a25']
        : tier === 'silver'
          ? ['#94a3b8', '#e2e8f0', '#ffffff', '#94a3b8']
          : ['#c87c07', '#facc15', '#fff29c', '#d97706'];

    const mg = dctx.createLinearGradient(0, 0, W, W);
    mg.addColorStop(0, stops[0]);
    mg.addColorStop(0.35, stops[1]);
    mg.addColorStop(0.55, stops[2]);
    mg.addColorStop(1, stops[3]);
    dctx.fillStyle = mg;
    dctx.fillRect(0, 0, W, W);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, W, W);
    rctx.fillStyle = tier === 'gold' ? '#333333' : tier === 'silver' ? '#404040' : '#555555';
    rctx.fillRect(0, 0, W, W);

    // Escovado fino horizontal + risco polido
    for (let y = 0; y < W; y += 2) {
      const bright = rand() > 0.5;
      dctx.fillStyle = bright ? 'rgba(255,255,255,0.09)' : 'rgba(20,10,0,0.08)';
      dctx.fillRect(0, y, W, 1);
      bctx.fillStyle = bright ? '#929292' : '#6e6e6e';
      bctx.fillRect(0, y, W, 1);
    }

    // Faixa de destaque especular estilo comic
    dctx.fillStyle = 'rgba(255,255,255,0.22)';
    dctx.beginPath();
    dctx.moveTo(42, 0);
    dctx.lineTo(84, 0);
    dctx.lineTo(36, W);
    dctx.lineTo(-4, W);
    dctx.closePath();
    dctx.fill();
  } else {
    // Pedras Preciosas (Esmeralda / Rubi / Diamante): facetas lapidadas realistas + brilho cartoon
    const palette =
      tier === 'emerald'
        ? { c0: '#047857', c1: '#10b981', c2: '#6ee7b7', vein: 'rgba(167, 243, 208, 0.55)' }
        : tier === 'ruby'
          ? { c0: '#881337', c1: '#e11d48', c2: '#fda4af', vein: 'rgba(255, 192, 212, 0.55)' }
          : { c0: '#0891b2', c1: '#67e8f9', c2: '#ffffff', vein: 'rgba(224, 247, 255, 0.8)' };

    const gg = dctx.createLinearGradient(0, 0, W, W);
    gg.addColorStop(0, palette.c1);
    gg.addColorStop(0.5, palette.c2);
    gg.addColorStop(1, palette.c0);
    dctx.fillStyle = gg;
    dctx.fillRect(0, 0, W, W);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, W, W);
    rctx.fillStyle = tier === 'diamond' ? '#181818' : '#262626';
    rctx.fillRect(0, 0, W, W);

    // Grade de facetas cristalinas triangulares
    const step = 32;
    for (let gy = 0; gy < W; gy += step) {
      for (let gx = 0; gx < W; gx += step) {
        const shadeA = Math.floor(rand() * 3);
        dctx.fillStyle =
          shadeA === 0
            ? 'rgba(255,255,255,0.24)'
            : shadeA === 1
              ? 'rgba(0,0,0,0.16)'
              : 'rgba(255,255,255,0.06)';
        dctx.beginPath();
        dctx.moveTo(gx, gy);
        dctx.lineTo(gx + step, gy);
        dctx.lineTo(gx + step * 0.5, gy + step);
        dctx.closePath();
        dctx.fill();

        const bVal = 95 + Math.floor(rand() * 110);
        bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bctx.beginPath();
        bctx.moveTo(gx, gy);
        bctx.lineTo(gx + step, gy);
        bctx.lineTo(gx + step * 0.5, gy + step);
        bctx.closePath();
        bctx.fill();

        if (tier === 'diamond' && rand() > 0.55) {
          // Dispersão prismática sutil do diamante
          dctx.fillStyle = rand() > 0.5 ? 'rgba(244, 114, 182, 0.2)' : 'rgba(250, 204, 21, 0.18)';
          dctx.beginPath();
          dctx.moveTo(gx + step, gy);
          dctx.lineTo(gx + step, gy + step);
          dctx.lineTo(gx + step * 0.5, gy + step);
          dctx.closePath();
          dctx.fill();
        }
      }
    }

    // Veios de refração luminosa e linhas nítidas de lapidação
    dctx.strokeStyle = palette.vein;
    dctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i += 1) {
      dctx.beginPath();
      const x1 = rand() * W;
      const y1 = rand() * W;
      dctx.moveTo(x1, y1);
      dctx.lineTo(x1 + (rand() - 0.5) * 90, y1 + (rand() - 0.5) * 90);
      dctx.stroke();
    }
  }

  const maps: MaterialPBRMaps = {
    map: configureTexture(diff, true),
    bumpMap: configureTexture(bump, false),
    roughnessMap: configureTexture(rough, false),
  };
  MATERIAL_TEXTURE_CACHE.set(tier, maps);
  return maps;
}

function normalizeModelId(id: Trophy3DModelId): TrophyId | 'generic_gray' {
  if (id === 'hardcore_champion_floating') return 'hardcore_best_player';
  return id;
}

function resolveTrophyVisual(rawId: Trophy3DModelId, unlocked: boolean): ResolvedTrophyVisual {
  const canonical = normalizeModelId(rawId);
  const def = canonical === 'generic_gray' ? undefined : getTrophyById(canonical);
  const materialTier: TrophyMaterialTier = def?.material ?? 'silver';
  const detailLevel: 1 | 2 | 3 | 4 | 5 = def?.detailLevel ?? 2;

  if (!unlocked || canonical === 'generic_gray') {
    const isCaramelo = canonical.startsWith('caramelo_');
    return {
      materialTier: 'silver',
      detailLevel,
      cupColor: 0x8e99a8,
      cupEmissive: 0x1e293b,
      cupEmissiveInt: 0.1,
      rimColor: 0xb0bac9,
      handleColor: 0x7b8696,
      baseColor: 0x333c4a,
      plaqueColor: 0x64748b,
      wingColor: 0x64748b,
      gemColor: 0x64748b,
      gemEmissive: 0x0f172a,
      boneColor: 0xcbd5e1,
      boneRibbonColor: 0x475569,
      inkColor: OUTLINE_COLOR_LOCKED,
      metalness: 0.35,
      roughness: 0.58,
      clearcoat: 0.1,
      clearcoatRoughness: 0.6,
      iridescence: 0,
      bumpScale: 0.018,
      radialSegments: materialTier === 'cardboard' ? 8 : materialTier === 'emerald' || materialTier === 'ruby' || materialTier === 'diamond' ? 10 : 20,
      boxyCardboardCup: materialTier === 'cardboard',
      hasWingOrnaments: detailLevel >= 4,
      hasOrbitalHalos: false,
      hasOrbitalCrystals: false,
      orbitalCount: 0,
      badgeType: isCaramelo ? 'bone' : 'lock',
    };
  }

  // Padrões por tier de material
  const tierLook: Record<
    TrophyMaterialTier,
    {
      cupColor: number;
      cupEmissive: number;
      cupEmissiveInt: number;
      rimColor: number;
      handleColor: number;
      baseColor: number;
      plaqueColor: number;
      wingColor: number;
      gemColor: number;
      gemEmissive: number;
      boneColor: number;
      boneRibbonColor: number;
      metalness: number;
      roughness: number;
      clearcoat: number;
      clearcoatRoughness: number;
      iridescence: number;
      bumpScale: number;
      radialSegments: number;
    }
  > = {
    cardboard: {
      cupColor: 0xd9a66c,
      cupEmissive: 0x3f240b,
      cupEmissiveInt: 0.08,
      rimColor: 0xf1d19b,
      handleColor: 0xc28e53,
      baseColor: 0x754b24,
      plaqueColor: 0xf6deab,
      wingColor: 0xd9a66c,
      gemColor: 0xf59e0b,
      gemEmissive: 0x451a03,
      boneColor: 0xe6c396,
      boneRibbonColor: 0xb45309,
      metalness: 0.04,
      roughness: 0.86,
      clearcoat: 0.06,
      clearcoatRoughness: 0.78,
      iridescence: 0,
      bumpScale: 0.042,
      radialSegments: 8,
    },
    wood: {
      cupColor: 0xb8662a,
      cupEmissive: 0x3b1a07,
      cupEmissiveInt: 0.1,
      rimColor: 0xdf9b49,
      handleColor: 0x994b19,
      baseColor: 0x4b2209,
      plaqueColor: 0xf3c65f,
      wingColor: 0xd97706,
      gemColor: 0xf59e0b,
      gemEmissive: 0x78350f,
      boneColor: 0xf6ebd4,
      boneRibbonColor: 0xb91c1c,
      metalness: 0.08,
      roughness: 0.52,
      clearcoat: 0.45,
      clearcoatRoughness: 0.34,
      iridescence: 0,
      bumpScale: 0.036,
      radialSegments: 18,
    },
    bronze: {
      cupColor: 0xe88940,
      cupEmissive: 0x451d06,
      cupEmissiveInt: 0.14,
      rimColor: 0xffc078,
      handleColor: 0xd9772f,
      baseColor: 0x3f1e10,
      plaqueColor: 0xfbbf24,
      wingColor: 0xf59e0b,
      gemColor: 0x06b6d4,
      gemEmissive: 0x0e7490,
      boneColor: 0xfff5db,
      boneRibbonColor: 0x0284c7,
      metalness: 0.78,
      roughness: 0.3,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      iridescence: 0,
      bumpScale: 0.022,
      radialSegments: 22,
    },
    silver: {
      cupColor: 0xe5edf8,
      cupEmissive: 0x1e293b,
      cupEmissiveInt: 0.14,
      rimColor: 0xffffff,
      handleColor: 0xcbd5e1,
      baseColor: 0x1e293b,
      plaqueColor: 0x38bdf8,
      wingColor: 0x93c5fd,
      gemColor: 0x38bdf8,
      gemEmissive: 0x0284c7,
      boneColor: 0xffffff,
      boneRibbonColor: 0x0ea5e9,
      metalness: 0.88,
      roughness: 0.22,
      clearcoat: 0.5,
      clearcoatRoughness: 0.16,
      iridescence: 0.1,
      bumpScale: 0.018,
      radialSegments: 24,
    },
    gold: {
      cupColor: 0xffcf26,
      cupEmissive: 0x6b3f00,
      cupEmissiveInt: 0.18,
      rimColor: 0xfff3a3,
      handleColor: 0xf59e0b,
      baseColor: 0x361407,
      plaqueColor: 0xfef08a,
      wingColor: 0xfacc15,
      gemColor: 0xef4444,
      gemEmissive: 0x991b1b,
      boneColor: 0xfff9e6,
      boneRibbonColor: 0xdc2626,
      metalness: 0.9,
      roughness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      iridescence: 0.12,
      bumpScale: 0.015,
      radialSegments: 26,
    },
    emerald: {
      cupColor: 0x10b981,
      cupEmissive: 0x064e3b,
      cupEmissiveInt: 0.26,
      rimColor: 0xfde047,
      handleColor: 0x34d399,
      baseColor: 0x042f2e,
      plaqueColor: 0xa7f3d0,
      wingColor: 0xfacc15,
      gemColor: 0x6ee7b7,
      gemEmissive: 0x10b981,
      boneColor: 0xecfdf5,
      boneRibbonColor: 0x059669,
      metalness: 0.45,
      roughness: 0.14,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      iridescence: 0.25,
      bumpScale: 0.032,
      radialSegments: 10,
    },
    ruby: {
      cupColor: 0xe11d48,
      cupEmissive: 0x6b0b24,
      cupEmissiveInt: 0.3,
      rimColor: 0xfef08a,
      handleColor: 0xfb7185,
      baseColor: 0x2a0712,
      plaqueColor: 0xfda4af,
      wingColor: 0xf59e0b,
      gemColor: 0xf43f5e,
      gemEmissive: 0xbe123c,
      boneColor: 0xfff1f2,
      boneRibbonColor: 0xbe123c,
      metalness: 0.48,
      roughness: 0.13,
      clearcoat: 0.92,
      clearcoatRoughness: 0.07,
      iridescence: 0.35,
      bumpScale: 0.034,
      radialSegments: 10,
    },
    diamond: {
      cupColor: 0x7df3ff,
      cupEmissive: 0x0891b2,
      cupEmissiveInt: 0.32,
      rimColor: 0xffffff,
      handleColor: 0xa5f3fc,
      baseColor: 0x0a1628,
      plaqueColor: 0xe0f2fe,
      wingColor: 0xfef08a,
      gemColor: 0x22d3ee,
      gemEmissive: 0x06b6d4,
      boneColor: 0xf0fdff,
      boneRibbonColor: 0x0284c7,
      metalness: 0.56,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.78,
      bumpScale: 0.038,
      radialSegments: 10,
    },
  };

  const look = tierLook[materialTier];

  const badgeById: Record<TrophyId, ResolvedTrophyVisual['badgeType']> = {
    hardcore_best_player: 'flame',
    hardcore_immortal: 'flame',
    moto_easy_winner: 'pizzabox',
    moto_medium_winner: 'star',
    moto_first_delivery: 'star',
    moto_combo_master: 'bolt',
    moto_hard_winner: 'crown_star',
    moto_beach_flawless: 'shield',
    moto_no_life_lost: 'shield',
    moto_hard_flawless: 'crown_star',
    caramelo_easy_runner: 'bone',
    caramelo_first_catch: 'paws',
    caramelo_beach_sprinter: 'paws',
    caramelo_bone_collector: 'bone',
    caramelo_pack_hunter: 'fangs',
    caramelo_precision_bite: 'fangs',
    caramelo_medium_no_hit: 'shield',
    caramelo_no_life_lost: 'shield',
    caramelo_marathon_chaser: 'flame',
    caramelo_hard_inferno: 'crown_star',
  };

  // Ajustes exclusivos de personalidade por troféu lendário
  let wingColor = look.wingColor;
  let baseColor = look.baseColor;
  if (canonical === 'caramelo_hard_inferno' || canonical === 'hardcore_immortal') {
    wingColor = 0xfef08a; // Asas dourado-platina alfa sobre pedra preciosa
    baseColor = 0x160b24; // Obsidiana roxo-abissal
  } else if (canonical === 'caramelo_marathon_chaser') {
    wingColor = 0xfb923c;
  }

  return {
    materialTier,
    detailLevel,
    ...look,
    wingColor,
    baseColor,
    inkColor: OUTLINE_COLOR_UNLOCKED,
    boxyCardboardCup: materialTier === 'cardboard',
    hasWingOrnaments: detailLevel >= 4,
    hasOrbitalHalos: detailLevel >= 5,
    hasOrbitalCrystals: detailLevel >= 4,
    orbitalCount: detailLevel === 5 ? (canonical === 'caramelo_hard_inferno' || canonical === 'hardcore_immortal' ? 4 : 3) : detailLevel >= 3 ? 2 : 0,
    badgeType: badgeById[canonical],
  };
}

function getCartoonInkGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const cloned = geo.clone();
  const pos = cloned.attributes.position;
  const norm = cloned.attributes.normal;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const mag = Math.hypot(nx, ny, nz) || 1;
    // Leve deslocamento ao longo da normal para criar borda cartoon nítida
    pos.setXYZ(i, x + (nx / mag) * 0.022, y + (ny / mag) * 0.022, z + (nz / mag) * 0.022);
  }
  pos.needsUpdate = true;
  return cloned;
}

/**
 * Constrói um troféu 3D estilo Cartoon + PBR detalhado para o Menu e Sala de Troféus.
 * - Texturas realistas + cartoon progressivas (Papelão -> Madeira -> Bronze -> Prata -> Ouro -> Esmeralda -> Rubi -> Diamante).
 * - TODOS os 10 troféus do Caramelo recebem um Osso 3D Cartoon no topo (`caramelo-bone-topper`).
 * - Troféus Hardcore exibem Coroa Real / Diamante (`champion-crown-topper`).
 * - Troféus bloqueados preservam silhueta em aço grafite e exibem cadeado 3D (`locked-padlock`).
 */
export function buildCartoon3DTrophy(
  trophyId: Trophy3DModelId,
  unlocked: boolean,
): Built3DTrophy {
  const root = new THREE.Group();
  root.name = `CartoonTrophy3D_${trophyId}`;

  const canonical = normalizeModelId(trophyId);
  const vis = resolveTrophyVisual(trophyId, unlocked);
  const isCaramelo = canonical.startsWith('caramelo_');
  const isHardcoreHero =
    canonical === 'hardcore_best_player' || canonical === 'hardcore_immortal';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const pbrMaps = unlocked ? getProceduralMaterialMaps(vis.materialTier) : null;

  const makeMaterial = (
    color: number,
    options: {
      useTierTexture?: boolean;
      emissive?: number;
      emissiveInt?: number;
      metalness?: number;
      roughness?: number;
      clearcoat?: number;
      clearcoatRoughness?: number;
      iridescence?: number;
      flatShading?: boolean;
      transparent?: boolean;
      opacity?: number;
    } = {},
  ): THREE.MeshPhysicalMaterial => {
    const useTex = Boolean(options.useTierTexture && pbrMaps);
    const mat = new THREE.MeshPhysicalMaterial({
      color: useTex ? 0xffffff : color,
      map: useTex ? pbrMaps!.map : null,
      bumpMap: useTex ? pbrMaps!.bumpMap : null,
      bumpScale: useTex ? vis.bumpScale : 0,
      roughnessMap: useTex ? pbrMaps!.roughnessMap : null,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveInt ?? 0,
      metalness: options.metalness ?? vis.metalness,
      roughness: options.roughness ?? vis.roughness,
      clearcoat: options.clearcoat ?? vis.clearcoat,
      clearcoatRoughness: options.clearcoatRoughness ?? vis.clearcoatRoughness,
      iridescence: options.iridescence ?? vis.iridescence,
      flatShading: options.flatShading ?? (vis.materialTier === 'emerald' || vis.materialTier === 'ruby' || vis.materialTier === 'diamond'),
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
    });
    return trackMat(mat);
  };

  const inkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: vis.inkColor,
      side: THREE.BackSide,
    }),
  );

  const cupMat = makeMaterial(vis.cupColor, {
    useTierTexture: true,
    emissive: vis.cupEmissive,
    emissiveInt: vis.cupEmissiveInt,
  });

  const rimMat = makeMaterial(vis.rimColor, {
    emissive: vis.cupEmissive,
    emissiveInt: vis.cupEmissiveInt * 0.45,
    metalness: vis.materialTier === 'cardboard' ? 0.05 : Math.max(0.65, vis.metalness),
    roughness: vis.materialTier === 'cardboard' ? 0.72 : 0.16,
    flatShading: false,
  });

  const handleMat = makeMaterial(vis.handleColor, {
    useTierTexture: vis.materialTier === 'cardboard' || vis.materialTier === 'wood',
    emissive: vis.cupEmissive,
    emissiveInt: vis.cupEmissiveInt * 0.35,
    flatShading: false,
  });

  const baseMat = makeMaterial(vis.baseColor, {
    metalness: vis.materialTier === 'cardboard' ? 0.04 : 0.35,
    roughness: vis.materialTier === 'cardboard' ? 0.85 : 0.36,
    clearcoat: vis.materialTier === 'cardboard' ? 0.05 : 0.45,
    flatShading: false,
  });

  const plaqueMat = makeMaterial(vis.plaqueColor, {
    metalness: 0.72,
    roughness: 0.22,
    flatShading: false,
  });

  const wingMat = makeMaterial(vis.wingColor, {
    emissive: vis.cupEmissive,
    emissiveInt: 0.2,
    metalness: 0.86,
    roughness: 0.16,
    flatShading: false,
  });

  const gemMat = makeMaterial(vis.gemColor, {
    emissive: vis.gemEmissive,
    emissiveInt: unlocked ? 0.42 : 0.08,
    metalness: 0.22,
    roughness: 0.08,
    clearcoat: 1.0,
    flatShading: true,
  });

  const addCartoonMesh = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
    withOutline = true,
  ): THREE.Mesh => {
    trackGeo(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    parent.add(mesh);

    if (withOutline) {
      const outlineGeo = trackGeo(getCartoonInkGeometry(geometry));
      const outlineMesh = new THREE.Mesh(outlineGeo, inkMat);
      outlineMesh.position.copy(mesh.position);
      outlineMesh.rotation.copy(mesh.rotation);
      outlineMesh.scale.copy(mesh.scale);
      parent.add(outlineMesh);
    }
    return mesh;
  };

  // ==========================================================
  // 1. PEDESTAL ESCALONADO (Papelão -> Madeira -> Pedras Preciosas)
  // ==========================================================
  const baseGroup = new THREE.Group();
  baseGroup.name = 'trophy-base';
  root.add(baseGroup);

  const plinthSegments =
    vis.detailLevel >= 4 ? 8 : vis.boxyCardboardCup ? 4 : vis.detailLevel >= 2 ? 16 : 6;
  const plinthRotY = vis.boxyCardboardCup ? Math.PI / 4 : Math.PI / plinthSegments;

  // Base inferior principal
  addCartoonMesh(
    baseGroup,
    new THREE.CylinderGeometry(0.49, 0.56, 0.19, plinthSegments),
    baseMat,
    [0, -0.78, 0],
    [0, plinthRotY, 0],
  );

  // Degrau superior do pedestal (mais ornamentado nos níveis 2..5)
  addCartoonMesh(
    baseGroup,
    new THREE.CylinderGeometry(
      vis.detailLevel >= 3 ? 0.39 : 0.41,
      vis.detailLevel >= 3 ? 0.46 : 0.47,
      0.13,
      plinthSegments,
    ),
    vis.detailLevel >= 4 ? rimMat : baseMat,
    [0, -0.63, 0],
    [0, plinthRotY, 0],
  );

  // Tira de fita adesiva cartoon no pedestal de papelão OU placa frontal nos demais
  if (vis.boxyCardboardCup) {
    addCartoonMesh(
      baseGroup,
      new THREE.BoxGeometry(0.28, 0.08, 0.045),
      plaqueMat,
      [0, -0.76, 0.41],
      [0, 0, -0.08],
      true,
    );
  } else {
    addCartoonMesh(
      baseGroup,
      new THREE.BoxGeometry(0.38, 0.105, 0.055),
      plaqueMat,
      [0, -0.77, 0.48],
      [-0.14, 0, 0],
      true,
    );
  }

  // Cravos/gemas no pedestal conforme detalhe (3 -> 4 cravos, 5 -> 8 gemas)
  if (vis.detailLevel >= 3) {
    const studCount = vis.detailLevel >= 5 ? 8 : 4;
    for (let i = 0; i < studCount; i += 1) {
      const ang = (i / studCount) * Math.PI * 2 + Math.PI / studCount;
      addCartoonMesh(
        baseGroup,
        vis.detailLevel >= 4
          ? new THREE.OctahedronGeometry(0.042, 0)
          : new THREE.SphereGeometry(0.036, 10, 8),
        vis.detailLevel >= 4 ? gemMat : rimMat,
        [Math.cos(ang) * 0.44, -0.64, Math.sin(ang) * 0.44],
        [0, ang, 0],
        false,
      );
    }
  }

  // Haste + Colarinho central esculpido
  addCartoonMesh(
    baseGroup,
    new THREE.CylinderGeometry(0.115, 0.165, 0.34, Math.max(8, Math.min(20, vis.radialSegments))),
    rimMat,
    [0, -0.4, 0],
  );

  addCartoonMesh(
    baseGroup,
    new THREE.TorusGeometry(0.165, 0.042, 10, 22),
    vis.detailLevel >= 4 ? gemMat : cupMat,
    [0, -0.25, 0],
    [Math.PI / 2, 0, 0],
  );

  if (vis.detailLevel >= 3) {
    addCartoonMesh(
      baseGroup,
      new THREE.TorusGeometry(0.195, 0.032, 8, 22),
      rimMat,
      [0, -0.48, 0],
      [Math.PI / 2, 0, 0],
    );
  }

  // ==========================================================
  // 2. CORPO DA TAÇA (Papelão Caixa -> Madeira Torneada -> Cristal Facetado)
  // ==========================================================
  const cupGroup = new THREE.Group();
  cupGroup.name = 'trophy-cup';
  root.add(cupGroup);

  if (vis.boxyCardboardCup) {
    // Caixa/Taça estilizada de papelão dobrado cartoon
    addCartoonMesh(
      cupGroup,
      new THREE.CylinderGeometry(0.45, 0.28, 0.66, 8),
      cupMat,
      [0, 0.21, 0],
      [0, Math.PI / 8, 0],
    );
    // Abas dobradas na borda da caixa
    for (const side of [-1, 1]) {
      addCartoonMesh(
        cupGroup,
        new THREE.BoxGeometry(0.18, 0.06, 0.34),
        rimMat,
        [side * 0.42, 0.52, 0],
        [0, 0, side * -0.42],
      );
    }
  } else {
    const cupProfile = [
      new THREE.Vector2(0.08, -0.18),
      new THREE.Vector2(0.21, -0.06),
      new THREE.Vector2(0.32, 0.12),
      new THREE.Vector2(0.43, 0.35),
      new THREE.Vector2(0.47, 0.58),
      new THREE.Vector2(0.51, 0.65),
      new THREE.Vector2(0.43, 0.66),
      new THREE.Vector2(0.37, 0.56),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.0, 0.14),
    ];
    addCartoonMesh(
      cupGroup,
      new THREE.LatheGeometry(cupProfile, vis.radialSegments),
      cupMat,
      [0, 0.0, 0],
    );

    // Aro ornamental no lábio da taça
    addCartoonMesh(
      cupGroup,
      new THREE.TorusGeometry(0.48, 0.045, 10, vis.detailLevel >= 4 ? 10 : 28),
      rimMat,
      [0, 0.635, 0],
      [Math.PI / 2, 0, 0],
    );
  }

  // Faixa de coleira especial em todos os troféus do Caramelo!
  if (isCaramelo) {
    const collarMat = makeMaterial(
      unlocked ? vis.boneRibbonColor : 0x52525b,
      { metalness: 0.25, roughness: 0.32, flatShading: false },
    );
    addCartoonMesh(
      cupGroup,
      new THREE.TorusGeometry(0.25, 0.046, 10, 24),
      collarMat,
      [0, -0.02, 0],
      [Math.PI / 2, 0, 0],
    );
    // Pingente dourado da coleira
    addCartoonMesh(
      cupGroup,
      new THREE.SphereGeometry(0.065, 12, 10),
      rimMat,
      [0, -0.06, 0.27],
    );
  }

  // Alças laterais escalonadas: Papelão -> quadradas; Madeira/Bronze/Prata -> S; Esmeralda+ -> duplas/asas!
  for (const side of [-1, 1] as const) {
    if (vis.boxyCardboardCup) {
      addCartoonMesh(
        cupGroup,
        new THREE.BoxGeometry(0.14, 0.36, 0.08),
        handleMat,
        [side * 0.45, 0.24, 0],
        [0, 0, side * 0.14],
      );
    } else {
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.42, 0.5, 0),
        new THREE.Vector3(side * 0.66, 0.53, 0),
        new THREE.Vector3(side * 0.72, 0.26, 0),
        new THREE.Vector3(side * 0.56, 0.08, 0),
        new THREE.Vector3(side * 0.32, 0.07, 0),
      ]);
      addCartoonMesh(
        cupGroup,
        new THREE.TubeGeometry(handleCurve, 18, 0.044, 10, false),
        handleMat,
      );
    }

    // Asas angelicais ou barbatanas radicais nos troféus de alto nível (4 e 5)
    if (vis.hasWingOrnaments) {
      const featherCount = vis.detailLevel >= 5 ? 3 : 2;
      for (let f = 0; f < featherCount; f += 1) {
        const angleZ = side * (0.36 + f * 0.26);
        const yOff = 0.42 - f * 0.11;
        const len = 0.28 - f * 0.04;
        addCartoonMesh(
          cupGroup,
          new THREE.BoxGeometry(len, 0.068, 0.045),
          f % 2 === 0 ? wingMat : rimMat,
          [side * (0.64 + (f === 0 ? 0.08 : 0.02)), yOff, -0.03],
          [0, 0, angleZ],
          true,
        );
      }
    }
  }

  // ==========================================================
  // 3. MEDALHÃO CENTRAL + EMBLEMA TEMÁTICO (ou Cadeado 3D)
  // ==========================================================
  const medallionGroup = new THREE.Group();
  medallionGroup.name = 'trophy-medallion';
  medallionGroup.position.set(0, 0.26, 0.39);
  cupGroup.add(medallionGroup);

  addCartoonMesh(
    medallionGroup,
    new THREE.CylinderGeometry(0.185, 0.185, 0.052, 18),
    rimMat,
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
  );

  const discMat = makeMaterial(unlocked ? vis.baseColor : 0x334155, {
    metalness: 0.35,
    roughness: 0.45,
    flatShading: false,
  });
  addCartoonMesh(
    medallionGroup,
    new THREE.CylinderGeometry(0.142, 0.142, 0.06, 18),
    discMat,
    [0, 0, 0.012],
    [Math.PI / 2, 0, 0],
    false,
  );

  if (!unlocked || canonical === 'generic_gray') {
    const padlockGroup = new THREE.Group();
    padlockGroup.name = 'locked-padlock';
    medallionGroup.add(padlockGroup);

    const lockIronMat = makeMaterial(0x52525b, {
      metalness: 0.55,
      roughness: 0.42,
      flatShading: false,
    });
    const lockArchMat = makeMaterial(0xe4e4e7, {
      metalness: 0.72,
      roughness: 0.26,
      flatShading: false,
    });

    addCartoonMesh(
      padlockGroup,
      new THREE.TorusGeometry(0.055, 0.018, 10, 18, Math.PI),
      lockArchMat,
      [0, 0.036, 0.048],
    );
    addCartoonMesh(
      padlockGroup,
      new THREE.BoxGeometry(0.145, 0.115, 0.048),
      lockIronMat,
      [0, -0.025, 0.048],
    );
    addCartoonMesh(
      padlockGroup,
      new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10),
      lockArchMat,
      [0, -0.024, 0.072],
      [Math.PI / 2, 0, 0],
      false,
    );
  } else if (vis.badgeType === 'pizzabox') {
    addCartoonMesh(
      medallionGroup,
      new THREE.BoxGeometry(0.15, 0.12, 0.038),
      gemMat,
      [0, 0, 0.048],
      [0.12, 0, -0.1],
      false,
    );
  } else if (vis.badgeType === 'bolt') {
    addCartoonMesh(
      medallionGroup,
      new THREE.ConeGeometry(0.052, 0.13, 4),
      gemMat,
      [-0.015, 0.03, 0.05],
      [0, 0, -0.35],
      false,
    );
    addCartoonMesh(
      medallionGroup,
      new THREE.ConeGeometry(0.048, 0.13, 4),
      gemMat,
      [0.02, -0.03, 0.05],
      [Math.PI, 0, -0.35],
      false,
    );
  } else if (vis.badgeType === 'flame') {
    addCartoonMesh(
      medallionGroup,
      new THREE.ConeGeometry(0.068, 0.15, 10),
      gemMat,
      [0, 0.025, 0.05],
      [0, 0, 0],
      false,
    );
    addCartoonMesh(
      medallionGroup,
      new THREE.SphereGeometry(0.064, 12, 10),
      gemMat,
      [0, -0.022, 0.05],
      [0, 0, 0],
      false,
    );
  } else if (vis.badgeType === 'fangs') {
    for (const side of [-1, 1]) {
      addCartoonMesh(
        medallionGroup,
        new THREE.ConeGeometry(0.036, 0.12, 6),
        gemMat,
        [side * 0.046, 0.01, 0.052],
        [Math.PI, 0, side * 0.16],
        false,
      );
    }
  } else if (vis.badgeType === 'paws' || vis.badgeType === 'bone') {
    addCartoonMesh(
      medallionGroup,
      new THREE.SphereGeometry(0.05, 10, 10),
      gemMat,
      [0, -0.026, 0.052],
      [0, 0, 0],
      false,
    );
    for (const [tx, ty] of [
      [-0.055, 0.04],
      [-0.018, 0.062],
      [0.022, 0.062],
      [0.056, 0.04],
    ]) {
      addCartoonMesh(
        medallionGroup,
        new THREE.SphereGeometry(0.021, 8, 8),
        gemMat,
        [tx, ty, 0.052],
        [0, 0, 0],
        false,
      );
    }
  } else if (vis.badgeType === 'shield') {
    addCartoonMesh(
      medallionGroup,
      new THREE.OctahedronGeometry(0.09, 0),
      gemMat,
      [0, 0, 0.05],
      [0, 0, 0],
      false,
    );
  } else {
    // 'star' | 'crown_star'
    addCartoonMesh(
      medallionGroup,
      new THREE.OctahedronGeometry(0.095, 0),
      gemMat,
      [0, 0, 0.052],
      [0, 0, Math.PI / 4],
      false,
    );
  }

  // ==========================================================
  // 4. INTERIOR DO COPO (Ossinhos extras no Faro de Osso / Esfera de Cristal nos épicos)
  // ==========================================================
  if (canonical === 'caramelo_bone_collector' && unlocked) {
    const miniBoneMat = makeMaterial(0xfff5db, { roughness: 0.35, metalness: 0.1 });
    for (let i = 0; i < 3; i += 1) {
      const ang = (i / 3) * Math.PI * 2;
      addCartoonMesh(
        cupGroup,
        new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8),
        miniBoneMat,
        [Math.cos(ang) * 0.14, 0.56, Math.sin(ang) * 0.14],
        [0.45, ang, 0.55],
        false,
      );
    }
  }

  // ==========================================================
  // 5. TOPO TEMÁTICO (OSSO 3D EM TODOS OS CARAMELOS / COROA NO HARDCORE)
  // ==========================================================
  let topperGroup: THREE.Group | null = null;
  let topperBaseY = 0.88;

  if (isCaramelo) {
    // OSSO 3D CARTOON OBRIGATÓRIO NO TOPO DE TODOS OS 10 TROFÉUS DO CARAMELO!
    const boneGroup = new THREE.Group();
    boneGroup.name = 'caramelo-bone-topper';
    topperBaseY = 0.92;
    boneGroup.position.set(0, topperBaseY, 0);
    boneGroup.rotation.set(0.08, 0, -0.06);
    root.add(boneGroup);

    const boneMat = makeMaterial(vis.boneColor, {
      useTierTexture: vis.materialTier === 'cardboard' || vis.materialTier === 'wood',
      emissive: unlocked && vis.detailLevel >= 4 ? vis.cupEmissive : 0x000000,
      emissiveInt: unlocked && vis.detailLevel >= 4 ? 0.16 : 0,
      metalness: vis.detailLevel >= 4 && unlocked ? 0.42 : 0.12,
      roughness: vis.materialTier === 'cardboard' ? 0.8 : 0.28,
      clearcoat: 0.4,
      flatShading: false,
    });

    // Haste central do osso
    addCartoonMesh(
      boneGroup,
      new THREE.CylinderGeometry(0.072, 0.072, 0.42, 14),
      boneMat,
      [0, 0, 0],
      [0, 0, Math.PI / 2],
    );

    // 4 cabeças arredondadas das pontas do osso
    const knobOffsets: Array<[number, number, number]> = [
      [-0.22, 0.058, 0],
      [-0.22, -0.058, 0],
      [0.22, 0.058, 0],
      [0.22, -0.058, 0],
    ];
    for (const pos of knobOffsets) {
      addCartoonMesh(
        boneGroup,
        new THREE.SphereGeometry(0.08, 12, 10),
        boneMat,
        pos,
      );
    }

    // Detalhe de nível crescente no próprio Osso (Papelão sem joia -> Prata/Ouro anéis -> Rubi/Diamante gema cravada)
    const bandMat = makeMaterial(unlocked ? vis.rimColor : 0x52525b, {
      metalness: 0.82,
      roughness: 0.18,
      flatShading: false,
    });
    if (vis.detailLevel >= 2) {
      addCartoonMesh(
        boneGroup,
        new THREE.TorusGeometry(0.082, 0.022, 10, 18),
        bandMat,
        [0, 0, 0],
        [0, Math.PI / 2, 0],
      );
    }
    if (vis.detailLevel >= 4 && unlocked) {
      addCartoonMesh(
        boneGroup,
        new THREE.OctahedronGeometry(0.068, 0),
        gemMat,
        [0, 0.092, 0],
        [0, 0, 0],
        false,
      );
    }
    if (canonical === 'caramelo_hard_inferno' && unlocked) {
      // Mini coroa real dourada repousando acima do osso no Alfa do Caramelo!
      addCartoonMesh(
        boneGroup,
        new THREE.ConeGeometry(0.072, 0.12, 4),
        wingMat,
        [-0.08, 0.14, 0],
        [0, 0, 0.14],
        false,
      );
      addCartoonMesh(
        boneGroup,
        new THREE.ConeGeometry(0.072, 0.12, 4),
        wingMat,
        [0.08, 0.14, 0],
        [0, 0, -0.14],
        false,
      );
    }

    topperGroup = boneGroup;
  } else {
    const crownGroup = new THREE.Group();
    crownGroup.name = isHardcoreHero ? 'champion-crown-topper' : 'trophy-topper-emblem';
    topperBaseY = 0.88;
    crownGroup.position.set(0, topperBaseY, 0);
    root.add(crownGroup);

    if (isHardcoreHero || canonical === 'moto_hard_flawless' || canonical === 'moto_hard_winner') {
      // Coroa Imperial com 3–4 pontas e joia central
      addCartoonMesh(
        crownGroup,
        new THREE.CylinderGeometry(0.24, 0.19, 0.1, 16),
        unlocked ? rimMat : handleMat,
        [0, -0.05, 0],
      );
      const spikes = isHardcoreHero ? 4 : 3;
      for (let i = 0; i < spikes; i += 1) {
        const ang = (i / spikes) * Math.PI * 2;
        addCartoonMesh(
          crownGroup,
          new THREE.ConeGeometry(0.074, 0.19, 6),
          unlocked ? (i % 2 === 0 ? wingMat : cupMat) : handleMat,
          [Math.cos(ang) * 0.16, 0.08, Math.sin(ang) * 0.16],
          [0, ang, 0],
        );
      }
      addCartoonMesh(
        crownGroup,
        new THREE.OctahedronGeometry(0.085, 0),
        unlocked ? gemMat : baseMat,
        [0, 0.15, 0],
        [0, 0, 0],
        false,
      );
    } else if (canonical === 'moto_beach_flawless') {
      // Sol/Escudo Esmeralda flutuante
      addCartoonMesh(
        crownGroup,
        new THREE.OctahedronGeometry(0.15, 0),
        unlocked ? gemMat : handleMat,
        [0, 0.04, 0],
      );
      addCartoonMesh(
        crownGroup,
        new THREE.TorusGeometry(0.21, 0.025, 8, 20),
        unlocked ? wingMat : handleMat,
        [0, 0.04, 0],
        [0.45, 0, 0],
        false,
      );
    } else if (canonical === 'moto_easy_winner') {
      // Mini caixa de pizza cartoon equilibrada no topo do troféu de papelão
      addCartoonMesh(
        crownGroup,
        new THREE.BoxGeometry(0.28, 0.1, 0.24),
        unlocked ? plaqueMat : handleMat,
        [0, 0.03, 0],
        [0.08, 0.22, -0.06],
      );
      addCartoonMesh(
        crownGroup,
        new THREE.SphereGeometry(0.06, 10, 8),
        unlocked ? gemMat : baseMat,
        [0, 0.12, 0],
        [0, 0, 0],
        false,
      );
    } else if (canonical === 'moto_combo_master') {
      // Duplo raio prateado flutuante
      addCartoonMesh(
        crownGroup,
        new THREE.ConeGeometry(0.08, 0.22, 4),
        unlocked ? rimMat : handleMat,
        [-0.06, 0.06, 0],
        [0, 0, 0.25],
      );
      addCartoonMesh(
        crownGroup,
        new THREE.ConeGeometry(0.08, 0.22, 4),
        unlocked ? gemMat : handleMat,
        [0.06, 0.02, 0],
        [Math.PI, 0, 0.25],
      );
    } else {
      // Estrela/Joia de Campeão (Madeira, Bronze, Rubi, Generic)
      addCartoonMesh(
        crownGroup,
        new THREE.OctahedronGeometry(0.16, 0),
        unlocked ? gemMat : handleMat,
        [0, 0.05, 0],
      );
      addCartoonMesh(
        crownGroup,
        new THREE.TorusGeometry(0.2, 0.024, 8, 18),
        unlocked ? rimMat : handleMat,
        [0, 0.04, 0],
        [Math.PI / 2.3, 0, 0],
        false,
      );
    }

    topperGroup = crownGroup;
  }

  // ==========================================================
  // 6. HALOS E CRISTAIS ORBITAIS 3D PARA TROFÉUS DESBLOQUEADOS
  // ==========================================================
  const orbiters: THREE.Mesh[] = [];
  let haloRing: THREE.Mesh | null = null;

  if (unlocked && canonical !== 'generic_gray') {
    if (vis.hasOrbitalHalos) {
      haloRing = addCartoonMesh(
        root,
        new THREE.TorusGeometry(0.66, 0.022, 8, 36),
        wingMat,
        [0, 0.3, 0],
        [Math.PI / 2.6, 0.35, 0],
        false,
      );
    }

    const starMat = makeMaterial(
      vis.materialTier === 'diamond' ? 0x67e8f9 : vis.materialTier === 'ruby' ? 0xfb7185 : vis.materialTier === 'emerald' ? 0x34d399 : 0xfef08a,
      {
        emissive: vis.gemEmissive,
        emissiveInt: 0.72,
        metalness: 0.2,
        roughness: 0.12,
        flatShading: true,
      },
    );

    const orbCount = vis.orbitalCount;
    for (let i = 0; i < orbCount; i += 1) {
      const orb = addCartoonMesh(
        root,
        new THREE.OctahedronGeometry(0.062, 0),
        starMat,
        [0.64, 0.34, 0],
        [0, 0, 0],
        false,
      );
      orbiters.push(orb);
    }
  }

  const update = (_dt: number, elapsed: number, hovered = false) => {
    const hoverMult = hovered ? 1.55 : 1.0;

    if (topperGroup) {
      topperGroup.position.y = topperBaseY + Math.sin(elapsed * 2.7) * 0.04;
      if (isCaramelo) {
        topperGroup.rotation.z = -0.06 + Math.sin(elapsed * 2.1) * 0.08;
        topperGroup.rotation.y = Math.sin(elapsed * 1.45) * 0.2;
      } else {
        topperGroup.rotation.y = elapsed * 0.9 * hoverMult;
      }
    }

    if (haloRing) {
      haloRing.rotation.z = elapsed * 0.85 * hoverMult;
      haloRing.rotation.x = Math.PI / 2.6 + Math.sin(elapsed * 1.6) * 0.14;
    }

    for (let i = 0; i < orbiters.length; i += 1) {
      const orb = orbiters[i];
      const ang = elapsed * (1.85 * hoverMult) + (i * Math.PI * 2) / Math.max(1, orbiters.length);
      orb.position.set(
        Math.cos(ang) * 0.66,
        0.3 + Math.sin(elapsed * 3.1 + i * 2.1) * 0.12,
        Math.sin(ang) * 0.66,
      );
      orb.rotation.y = elapsed * 2.4;
      orb.rotation.x = elapsed * 1.45;
    }
  };

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  };

  return {
    trophyId,
    unlocked,
    root,
    update,
    dispose,
  };
}
