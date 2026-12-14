import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  initMeshSimplifier,
  isMeshSimplifierReady,
  simplifyStaticGeometry,
} from '../game/meshSimplifier';

export type TrafficVehicleKind = 'car' | 'bus';

export interface ProceduralBusStyle {
  kind: 'double_decker' | 'executive_coach';
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  roofHex: number;
  ledSignHex: number;
  glassHex: number;
  width: number;
  length: number;
  height: number;
}

export interface TrafficVehicleDef {
  id: string;
  nodeName: string;
  displayName: string;
  kind: TrafficVehicleKind;
  baseSpeedMs: number;
  wheelRadiusM: number;
  scale: number;
  proceduralBus?: ProceduralBusStyle;
}

/**
 * Catálogo enxuto e ultra-otimizado com 10 veículos brasileiros icônicos (5 carros + 5 ônibus variados,
 * incluindo Double Deckers e Executivo Rodoviário) com geometrias fundidas para máxima taxa de FPS!
 */
export const TRAFFIC_VEHICLES_CATALOG: TrafficVehicleDef[] = [
  {
    id: 'fiat_uno_mille',
    nodeName: 'Obstaculo_Carro_02_fiat_uno_mille',
    displayName: 'Fiat Uno Mille c/ Escada',
    kind: 'car',
    baseSpeedMs: 14.2,
    wheelRadiusM: 0.33,
    scale: 1.46,
  },
  {
    id: 'vw_fusca_1600',
    nodeName: 'Obstaculo_Carro_08_vw_fusca_1600',
    displayName: 'VW Fusca 1600 Clássico',
    kind: 'car',
    baseSpeedMs: 11.6,
    wheelRadiusM: 0.34,
    scale: 1.46,
  },
  {
    id: 'vw_gol_gti_quadrado',
    nodeName: 'Obstaculo_Carro_10_vw_gol_gti_quadrado',
    displayName: 'VW Gol GTI Quadrado',
    kind: 'car',
    baseSpeedMs: 14.6,
    wheelRadiusM: 0.34,
    scale: 1.46,
  },
  {
    id: 'chevrolet_camaro_ss',
    nodeName: 'Obstaculo_Carro_06_chevrolet_camaro_ss',
    displayName: 'Camaro Amarelo SS V8',
    kind: 'car',
    baseSpeedMs: 16.8,
    wheelRadiusM: 0.38,
    scale: 1.46,
  },
  {
    id: 'fiat_strada_endurance',
    nodeName: 'Obstaculo_Carro_05_fiat_strada_endurance',
    displayName: 'Fiat Strada Paredão',
    kind: 'car',
    baseSpeedMs: 13.5,
    wheelRadiusM: 0.36,
    scale: 1.46,
  },
  {
    id: 'urbano_sp_articulado',
    nodeName: 'Obstaculo_Onibus_01_urbano_sp_articulado',
    displayName: 'Ônibus Urbano SPTrans',
    kind: 'bus',
    baseSpeedMs: 10.6,
    wheelRadiusM: 0.56,
    scale: 2.22,
  },
  {
    id: 'escolar_caminho_escola',
    nodeName: 'Obstaculo_Onibus_03_escolar_caminho_escola',
    displayName: 'Ônibus Escolar Amarelinho',
    kind: 'bus',
    baseSpeedMs: 10.2,
    wheelRadiusM: 0.56,
    scale: 2.24,
  },
  {
    id: 'double_decker_azul_preto',
    nodeName: 'Procedural_DoubleDecker_AzulPreto',
    displayName: 'Ônibus Double Decker Azul & Preto',
    kind: 'bus',
    baseSpeedMs: 11.4,
    wheelRadiusM: 0.55,
    scale: 1,
    proceduralBus: {
      kind: 'double_decker',
      primaryHex: 0x0284c7,
      secondaryHex: 0x0f172a,
      accentHex: 0x38bdf8,
      roofHex: 0x0b1324,
      ledSignHex: 0xf59e0b,
      glassHex: 0x162b4d,
      width: 2.34,
      length: 9.4,
      height: 3.92,
    },
  },
  {
    id: 'double_decker_vermelho',
    nodeName: 'Procedural_DoubleDecker_Vermelho',
    displayName: 'Ônibus Double Decker Expresso Vermelho',
    kind: 'bus',
    baseSpeedMs: 11.8,
    wheelRadiusM: 0.55,
    scale: 1,
    proceduralBus: {
      kind: 'double_decker',
      primaryHex: 0xdc2626,
      secondaryHex: 0x18181b,
      accentHex: 0xf8fafc,
      roofHex: 0xf1f5f9,
      ledSignHex: 0xfacc15,
      glassHex: 0x1e293b,
      width: 2.34,
      length: 9.2,
      height: 3.88,
    },
  },
  {
    id: 'onibus_executivo_amarelo',
    nodeName: 'Procedural_Executivo_Amarelo',
    displayName: 'Ônibus Executivo Rodoviário Ouro',
    kind: 'bus',
    baseSpeedMs: 12.2,
    wheelRadiusM: 0.55,
    scale: 1,
    proceduralBus: {
      kind: 'executive_coach',
      primaryHex: 0xeab308,
      secondaryHex: 0x18181b,
      accentHex: 0xffffff,
      roofHex: 0xf8fafc,
      ledSignHex: 0x4ade80,
      glassHex: 0x13243e,
      width: 2.32,
      length: 8.6,
      height: 3.18,
    },
  },
];

export interface PooledTrafficVehicle {
  def: TrafficVehicleDef;
  root: THREE.Group;
  contactShadow: THREE.Mesh;
  wheelPivots: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
  height: number;
  inUse: boolean;
  lane: -1 | 0 | 1;
  x: number;
  z: number;
  speedMs: number;
  wheelAngle: number;
  nearMissAwarded: boolean;
  honked: boolean;
  currentLod: 0 | 1 | 2;
  spinWheels: (dt: number, groundSpeed: number) => void;
  setVehicleLod: (lod: 0 | 1 | 2) => void;
  setHeadlightIntensity: (intensity: number) => void;
  setCharredGrayscale?: (enabled: boolean) => void;
}

interface BakedAxleTemplate {
  geometry: THREE.BufferGeometry;
  y: number;
  z: number;
}

interface BakedSpecialMeshTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrix: THREE.Matrix4;
}

interface BakedVehicleTemplate {
  def: TrafficVehicleDef;
  bodyGeo: THREE.BufferGeometry | null;
  outlineGeo: THREE.BufferGeometry | null;
  axles: BakedAxleTemplate[];
  specials: BakedSpecialMeshTemplate[];
  shadowGeo: THREE.PlaneGeometry;
  headlightGeo: THREE.BufferGeometry;
  width: number;
  length: number;
  height: number;
}

let cachedTemplates: Map<string, BakedVehicleTemplate> | null = null;
let templateBuildPromise: Promise<Map<string, BakedVehicleTemplate>> | null = null;

// Caches globais Cartoon & Bordas Pretas (Zero GC Alloc)
let sharedToonGrad: THREE.DataTexture | null = null;
let sharedVertexColorToonMat: THREE.MeshToonMaterial | null = null;
let sharedCharredToonMat: THREE.MeshToonMaterial | null = null;
let sharedCharredSolidMat: THREE.MeshToonMaterial | null = null;
let sharedTrafficOutlineMat: THREE.MeshBasicMaterial | null = null;
let sharedBusGlassMat: THREE.MeshPhongMaterial | null = null;
let sharedContactShadowMat: THREE.MeshBasicMaterial | null = null;
let sharedHeadlightGlowMat: THREE.MeshBasicMaterial | null = null;
const specialToonMatCache = new WeakMap<THREE.Material, THREE.Material>();

function getTrafficCartoonGradient(): THREE.DataTexture {
  if (sharedToonGrad) return sharedToonGrad;
  const steps = [132, 190, 236, 255];
  const data = new Uint8Array(steps.length * 4);
  for (let i = 0; i < steps.length; i++) {
    const v = steps[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGrad = tex;
  return tex;
}

function getSharedVertexColorToonMat(): THREE.MeshToonMaterial {
  if (sharedVertexColorToonMat) return sharedVertexColorToonMat;
  sharedVertexColorToonMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    gradientMap: getTrafficCartoonGradient(),
  });
  return sharedVertexColorToonMat;
}

function getSharedCharredToonMat(): THREE.MeshToonMaterial {
  if (sharedCharredToonMat) return sharedCharredToonMat;
  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    gradientMap: getTrafficCartoonGradient(),
  });
  mat.customProgramCacheKey = () => 'traffic_charred_grayscale_v2';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCharLocalPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCharLocalPos = position;
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCharLocalPos;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float charLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float sootWaveA = sin(vCharLocalPos.z * 2.4 + vCharLocalPos.y * 3.1) * cos(vCharLocalPos.x * 3.3 - vCharLocalPos.z * 1.4);
        float sootWaveB = sin(vCharLocalPos.z * 6.8 - vCharLocalPos.y * 5.2 + vCharLocalPos.x * 4.5);
        float burnBlotch = smoothstep(-0.35, 0.55, sootWaveA * 0.65 + sootWaveB * 0.35);
        float crackLine = 1.0 - smoothstep(0.0, 0.095, abs(sin(vCharLocalPos.z * 7.5 + vCharLocalPos.y * 4.2 + sin(vCharLocalPos.x * 6.0) * 0.8)));
        float baseAsh = mix(0.075, 0.38, clamp(charLum * 0.88 + 0.10, 0.0, 1.0));
        float charredTone = mix(baseAsh * 0.42, baseAsh * 0.96, burnBlotch);
        charredTone = mix(charredTone, 0.035, crackLine * 0.68);
        diffuseColor.rgb = vec3(charredTone * 1.02, charredTone, charredTone * 0.98);
        `,
      );
  };
  sharedCharredToonMat = mat;
  return sharedCharredToonMat;
}

function getSharedCharredSolidMat(): THREE.MeshToonMaterial {
  if (sharedCharredSolidMat) return sharedCharredSolidMat;
  const mat = new THREE.MeshToonMaterial({
    color: 0x26272c,
    gradientMap: getTrafficCartoonGradient(),
  });
  mat.customProgramCacheKey = () => 'traffic_charred_shattered_glass_v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vShatterPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vShatterPos = position;
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vShatterPos;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float shardA = abs(sin(vShatterPos.z * 8.2 + vShatterPos.y * 6.4));
        float shardB = abs(cos(vShatterPos.z * 5.7 - vShatterPos.y * 9.1 + vShatterPos.x * 4.0));
        float crackMask = 1.0 - smoothstep(0.02, 0.14, min(shardA, shardB));
        float sootPatch = smoothstep(-0.2, 0.7, sin(vShatterPos.z * 2.9 + vShatterPos.y * 3.8));
        vec3 deadGlass = mix(vec3(0.06, 0.06, 0.07), vec3(0.20, 0.21, 0.23), sootPatch);
        diffuseColor.rgb = mix(deadGlass, vec3(0.46, 0.47, 0.50), crackMask * 0.85);
        `,
      );
  };
  sharedCharredSolidMat = mat;
  return sharedCharredSolidMat;
}

function getSharedBusGlassMat(): THREE.MeshPhongMaterial {
  if (sharedBusGlassMat) return sharedBusGlassMat;
  sharedBusGlassMat = new THREE.MeshPhongMaterial({
    color: 0x13243f,
    emissive: 0x0b1f3a,
    emissiveIntensity: 0.45,
    specular: 0xbae6fd,
    shininess: 118,
    reflectivity: 0.92,
  });
  return sharedBusGlassMat;
}

function getTrafficBlackOutlineMat(): THREE.MeshBasicMaterial {
  if (sharedTrafficOutlineMat) return sharedTrafficOutlineMat;
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0d0b0a,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  mat.customProgramCacheKey = () => 'traffic_black_outline_0.008';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec3 safeN = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
      transformed += safeN * 0.008;
      `
    );
  };
  sharedTrafficOutlineMat = mat;
  return mat;
}

function getTrafficContactShadowMat(): THREE.MeshBasicMaterial {
  if (sharedContactShadowMat) return sharedContactShadowMat;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 5, 32, 32, 31);
  grad.addColorStop(0, 'rgba(10, 8, 6, 0.72)');
  grad.addColorStop(0.7, 'rgba(10, 8, 6, 0.32)');
  grad.addColorStop(1, 'rgba(10, 8, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  sharedContactShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  return sharedContactShadowMat;
}

function getHeadlightGlowMat(): THREE.MeshBasicMaterial {
  if (sharedHeadlightGlowMat) return sharedHeadlightGlowMat;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 240, 1.0)');
  grad.addColorStop(0.35, 'rgba(254, 240, 138, 0.85)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  sharedHeadlightGlowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return sharedHeadlightGlowMat;
}

function computeBoostedCartoonColor(sourceMat: THREE.Material): THREE.Color {
  const std = sourceMat as THREE.MeshStandardMaterial;
  const col = std.color ? std.color.clone() : new THREE.Color(0xffffff);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  const metalness = typeof std.metalness === 'number' ? std.metalness : 0;
  if (metalness > 0.35 && hsl.l < 0.26) {
    col.lerp(new THREE.Color(0xcbd5e1), metalness * 0.36);
    col.getHSL(hsl);
  }
  const boostedS = hsl.s > 0.05 ? Math.min(1.0, hsl.s * 1.2) : hsl.s;
  const boostedL = hsl.l < 0.08 ? Math.max(hsl.l, 0.09) : Math.min(0.95, hsl.l * 1.08);
  col.setHSL(hsl.h, boostedS, boostedL);

  if (std.emissive && (std.emissive.r > 0.05 || std.emissive.g > 0.05 || std.emissive.b > 0.05)) {
    col.lerp(std.emissive, 0.55);
  }
  return col;
}

function convertSpecialMaterialToCartoon(sourceMat: THREE.Material): THREE.Material {
  const cached = specialToonMatCache.get(sourceMat);
  if (cached) return cached;

  const std = sourceMat as THREE.MeshStandardMaterial;
  const col = std.color ? std.color.clone() : new THREE.Color(0xffffff);
  if (std.map) {
    std.map.colorSpace = THREE.SRGBColorSpace;
    col.setRGB(Math.max(col.r, 0.96), Math.max(col.g, 0.96), Math.max(col.b, 0.96));
  } else {
    col.copy(computeBoostedCartoonColor(sourceMat));
  }

  const isTransparent = Boolean(std.transparent && (std.opacity ?? 1) < 0.94);

  const toon = new THREE.MeshToonMaterial({
    color: col,
    map: std.map || null,
    gradientMap: getTrafficCartoonGradient(),
    emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: std.emissiveMap || null,
    emissiveIntensity: std.emissiveIntensity ?? 1.0,
    transparent: isTransparent,
    opacity: std.opacity ?? 1.0,
    alphaTest: std.alphaTest ?? 0,
    depthWrite: !isTransparent,
    side: std.side ?? THREE.FrontSide,
  });

  specialToonMatCache.set(sourceMat, toon);
  return toon;
}

/**
 * Converte uma geometria arbitrária do GLB em BufferGeometry limpa não-indexada
 * apenas com (position, normal, color) em Float32 para fusão 100% garantida no mergeGeometries.
 */
function bakeColoredGeometry(
  srcGeo: THREE.BufferGeometry,
  transform: THREE.Matrix4,
  color: THREE.Color
): THREE.BufferGeometry | null {
  let working = srcGeo.clone();
  if (working.index) {
    const nonIdx = working.toNonIndexed();
    working.dispose();
    working = nonIdx;
  }

  const posAttr = working.attributes.position;
  if (!posAttr || posAttr.count === 0) {
    working.dispose();
    return null;
  }

  if (!working.attributes.normal || working.attributes.normal.count !== posAttr.count) {
    working.computeVertexNormals();
  }
  const normAttr = working.attributes.normal;
  const count = posAttr.count;

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const normalMat = new THREE.Matrix3().getNormalMatrix(transform);
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  const r = color.r;
  const g = color.g;
  const b = color.b;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    // Lê via getX/Y/Z antes de transformar para nunca estourar Int16Array de GLBs quantizados
    vPos.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(transform);
    positions[i3] = vPos.x;
    positions[i3 + 1] = vPos.y;
    positions[i3 + 2] = vPos.z;

    if (normAttr) {
      vNorm.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i)).applyMatrix3(normalMat).normalize();
      normals[i3] = vNorm.x;
      normals[i3 + 1] = vNorm.y;
      normals[i3 + 2] = vNorm.z;
    } else {
      normals[i3] = 0;
      normals[i3 + 1] = 1;
      normals[i3 + 2] = 0;
    }

    colors[i3] = r;
    colors[i3 + 1] = g;
    colors[i3 + 2] = b;
  }

  working.dispose();

  const clean = new THREE.BufferGeometry();
  clean.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  clean.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return clean;
}

function getVehicleGeoTriangleCount(geo: THREE.BufferGeometry): number {
  const index = geo.getIndex();
  if (index) return Math.floor(index.count / 3);
  const pos = geo.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

function simplifyVehicleGeo(
  geo: THREE.BufferGeometry | null,
  maxTris: number,
  smoothWeld = false
): THREE.BufferGeometry | null {
  if (!geo || !isMeshSimplifierReady()) return geo;
  const tris = getVehicleGeoTriangleCount(geo);
  if (tris <= maxTris) return geo;
  const targetRatio = Math.max(0.2, Math.min(0.85, maxTris / tris));
  const simplified = simplifyStaticGeometry(geo, {
    targetRatio,
    minTriangles: Math.min(maxTris, Math.max(600, Math.floor(maxTris * 0.72))),
    maxError: smoothWeld ? 0.032 : 0.025,
    lockBorder: false,
    permissive: true,
    allowSmoothWeld: smoothWeld,
  });
  if (simplified !== geo) {
    geo.dispose();
  }
  return simplified;
}

function bakeSpecialPartGeo(
  srcGeo: THREE.BufferGeometry,
  transform: THREE.Matrix4,
  includeUv: boolean
): THREE.BufferGeometry | null {
  let working = srcGeo.clone();
  if (working.index) {
    const nonIdx = working.toNonIndexed();
    working.dispose();
    working = nonIdx;
  }

  const posAttr = working.attributes.position;
  if (!posAttr || posAttr.count === 0) {
    working.dispose();
    return null;
  }

  if (!working.attributes.normal || working.attributes.normal.count !== posAttr.count) {
    working.computeVertexNormals();
  }
  const normAttr = working.attributes.normal;
  const uvAttr = includeUv ? working.attributes.uv : undefined;
  const count = posAttr.count;

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = includeUv ? new Float32Array(count * 2) : null;
  const normalMat = new THREE.Matrix3().getNormalMatrix(transform);
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    vPos.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(transform);
    positions[i3] = vPos.x;
    positions[i3 + 1] = vPos.y;
    positions[i3 + 2] = vPos.z;

    if (normAttr) {
      vNorm.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i)).applyMatrix3(normalMat).normalize();
      normals[i3] = vNorm.x;
      normals[i3 + 1] = vNorm.y;
      normals[i3 + 2] = vNorm.z;
    } else {
      normals[i3] = 0;
      normals[i3 + 1] = 1;
      normals[i3 + 2] = 0;
    }

    if (uvs) {
      const i2 = i * 2;
      uvs[i2] = uvAttr ? uvAttr.getX(i) : 0;
      uvs[i2 + 1] = uvAttr ? uvAttr.getY(i) : 0;
    }
  }

  working.dispose();

  const clean = new THREE.BufferGeometry();
  clean.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  clean.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) {
    clean.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  return clean;
}

function bakeOutlineGeometry(
  srcGeo: THREE.BufferGeometry,
  transform: THREE.Matrix4
): THREE.BufferGeometry | null {
  let working = srcGeo.clone();
  if (working.index) {
    const nonIdx = working.toNonIndexed();
    working.dispose();
    working = nonIdx;
  }

  const posAttr = working.attributes.position;
  if (!posAttr || posAttr.count === 0) {
    working.dispose();
    return null;
  }

  if (!working.attributes.normal || working.attributes.normal.count !== posAttr.count) {
    working.computeVertexNormals();
  }
  const normAttr = working.attributes.normal;
  const count = posAttr.count;

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const normalMat = new THREE.Matrix3().getNormalMatrix(transform);
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    vPos.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(transform);
    positions[i3] = vPos.x;
    positions[i3 + 1] = vPos.y;
    positions[i3 + 2] = vPos.z;

    if (normAttr) {
      vNorm.set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i)).applyMatrix3(normalMat).normalize();
      normals[i3] = vNorm.x;
      normals[i3 + 1] = vNorm.y;
      normals[i3 + 2] = vNorm.z;
    } else {
      normals[i3] = 0;
      normals[i3 + 1] = 1;
      normals[i3 + 2] = 0;
    }
  }

  working.dispose();

  const clean = new THREE.BufferGeometry();
  clean.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  clean.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return clean;
}

function findWheelSpinAncestor(obj: THREE.Object3D, stopAt: THREE.Object3D): THREE.Object3D | null {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (cur.name.toLowerCase().includes('wheelspin')) {
      return cur;
    }
    cur = cur.parent;
  }
  return null;
}

function bakeSingleVehicleTemplate(
  def: TrafficVehicleDef,
  carsScene: THREE.Group,
  busesScene: THREE.Group
): BakedVehicleTemplate | null {
  const master = def.kind === 'bus' ? busesScene : carsScene;
  let sourceNode = master.getObjectByName(def.nodeName);
  if (!sourceNode) {
    master.traverse((obj) => {
      if (!sourceNode && obj.name.toLowerCase().includes(def.id.toLowerCase())) {
        sourceNode = obj;
      }
    });
  }
  if (!sourceNode) return null;

  // Grupo temporário na origem para assar transformações já alinhadas (+Z = frente na contramão, y = 0 no solo)
  const alignHolder = new THREE.Group();
  const clone = sourceNode.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, -Math.PI / 2, 0);
  clone.scale.setScalar(def.scale);
  alignHolder.add(clone);

  alignHolder.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(alignHolder);
  if (Number.isFinite(rawBox.min.y)) {
    clone.position.y -= rawBox.min.y;
  }
  alignHolder.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(alignHolder);

  const width = Math.max(1.3, alignedBox.max.x - alignedBox.min.x);
  const length = Math.max(2.6, alignedBox.max.z - alignedBox.min.z);
  const height = Math.max(1.2, alignedBox.max.y - alignedBox.min.y);

  const bodyGeos: THREE.BufferGeometry[] = [];
  const busGlassGeos: THREE.BufferGeometry[] = [];
  const outlineGeos: THREE.BufferGeometry[] = [];
  const fallbackHullGeos: THREE.BufferGeometry[] = [];
  const axleBuckets = new Map<
    string,
    { wy: number; wz: number; geos: THREE.BufferGeometry[] }
  >();
  const specials: BakedSpecialMeshTemplate[] = [];
  const specialBuckets = new Map<
    string,
    { mat: THREE.Material; includeUv: boolean; geos: THREE.BufferGeometry[] }
  >();

  const localBox = new THREE.Box3();
  const sizeVec = new THREE.Vector3();
  const wheelPos = new THREE.Vector3();
  const shiftMat = new THREE.Matrix4();
  const relMat = new THREE.Matrix4();

  clone.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    if (!mesh.geometry) return;

    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox) {
      localBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      localBox.getSize(sizeVec);
    } else {
      sizeVec.set(1, 1, 1);
    }
    const worldDiag = sizeVec.length();

    // Descarta micro-parafusos e rebites invisíveis (< 4.5cm) para máxima leveza
    if (worldDiag < 0.045) return;

    const lowerName = mesh.name.toLowerCase();
    const parentName = mesh.parent?.name?.toLowerCase() || '';
    const isNativeOutline =
      Boolean(mesh.userData?.isCartoonOutline) || lowerName.includes('outline');

    const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!rawMat && !isNativeOutline) return;
    const matName = rawMat?.name?.toLowerCase() || '';

    // Nos ônibus, descarta completamente qualquer malha do interior (bancos, passageiros, corrimão, volante, painel interno)
    if (def.kind === 'bus') {
      const combinedNames = `${lowerName} ${parentName} ${matName}`;
      const isBusInteriorPart =
        combinedNames.includes('seat') ||
        combinedNames.includes('banco') ||
        combinedNames.includes('assento') ||
        combinedNames.includes('interior') ||
        combinedNames.includes('inside') ||
        combinedNames.includes('inner') ||
        combinedNames.includes('passageir') ||
        combinedNames.includes('passenger') ||
        combinedNames.includes('steering') ||
        combinedNames.includes('volante') ||
        combinedNames.includes('dashboard') ||
        combinedNames.includes('painel_int') ||
        combinedNames.includes('handrail') ||
        combinedNames.includes('corrimao') ||
        combinedNames.includes('balaustre') ||
        combinedNames.includes('catraca') ||
        combinedNames.includes('turnstile') ||
        combinedNames.includes('driver') ||
        combinedNames.includes('motorista') ||
        combinedNames.includes('partition');
      if (isBusInteriorPart) return;

      // Descarta geometrias estritamente enclausuradas dentro do salão interno do ônibus
      const isStrictlyInsideCabin =
        localBox.min.x > -width * 0.37 &&
        localBox.max.x < width * 0.37 &&
        localBox.min.y > 0.58 &&
        localBox.max.y < height * 0.88 &&
        localBox.min.z > -length * 0.42 &&
        localBox.max.z < length * 0.42;
      if (isStrictlyInsideCabin) return;
    }

    if (isNativeOutline) {
      // Mantém contornos apenas de peças relevantes (carroceria, pneus, teto, para-choques)
      if (worldDiag >= 0.18) {
        const outG = bakeOutlineGeometry(mesh.geometry, mesh.matrixWorld);
        if (outG) outlineGeos.push(outG);
      }
      return;
    }

    if (!rawMat) return;
    const std = rawMat as THREE.MeshStandardMaterial;
    const hasTexture = Boolean(std.map || std.emissiveMap);
    const isTransparent = Boolean(std.transparent && (std.opacity ?? 1) < 0.94);
    const isGlassSurface =
      isTransparent ||
      lowerName.includes('glass') ||
      lowerName.includes('window') ||
      lowerName.includes('vidro') ||
      lowerName.includes('janela') ||
      lowerName.includes('windshield') ||
      lowerName.includes('parabrisa') ||
      matName.includes('glass') ||
      matName.includes('window') ||
      matName.includes('vidro') ||
      matName.includes('janela');

    // Nos ônibus, todos os vidros e janelas usam material vítreo reflexivo opaco para vedar o interior e refletir o céu!
    if (def.kind === 'bus' && isGlassSurface) {
      const glassGeo = bakeColoredGeometry(mesh.geometry, mesh.matrixWorld, new THREE.Color(0xffffff));
      if (glassGeo) busGlassGeos.push(glassGeo);
      return;
    }

    // Verifica se pertence a uma roda giratória (*WheelSpin)
    const wheelSpinNode = findWheelSpinAncestor(mesh, clone);
    if (wheelSpinNode && !hasTexture && !isTransparent) {
      wheelPos.setFromMatrixPosition(wheelSpinNode.matrixWorld);
      const axleKey = `${Math.round(wheelPos.z * 8) / 8}`;
      let bucket = axleBuckets.get(axleKey);
      if (!bucket) {
        bucket = { wy: wheelPos.y, wz: wheelPos.z, geos: [] };
        axleBuckets.set(axleKey, bucket);
      }
      shiftMat.makeTranslation(0, -bucket.wy, -bucket.wz);
      relMat.multiplyMatrices(shiftMat, mesh.matrixWorld);
      const col = computeBoostedCartoonColor(rawMat);
      const wg = bakeColoredGeometry(mesh.geometry, relMat, col);
      if (wg) bucket.geos.push(wg);
      return;
    }

    // Vidros translúcidos (apenas carros) ou adesivos/placas com textura — agrupa por material para reduzir draw calls
    if (hasTexture || (isTransparent && def.kind !== 'bus')) {
      const specialMat = convertSpecialMaterialToCartoon(rawMat);
      if (def.kind === 'bus') {
        specialMat.transparent = false;
        specialMat.opacity = 1.0;
        specialMat.depthWrite = true;
      }
      const includeUv = Boolean(hasTexture || mesh.geometry.attributes.uv);
      const bakedSpecial = bakeSpecialPartGeo(mesh.geometry, mesh.matrixWorld, includeUv);
      if (bakedSpecial) {
        const bucketKey = `${specialMat.uuid}_${includeUv ? 'uv' : 'nouv'}`;
        let bucket = specialBuckets.get(bucketKey);
        if (!bucket) {
          bucket = { mat: specialMat, includeUv, geos: [] };
          specialBuckets.set(bucketKey, bucket);
        }
        bucket.geos.push(bakedSpecial);
      }
      return;
    }

    // Peça sólida opaca -> funde tudo em UMA ÚNICA malha com Vertex Colors!
    const col = computeBoostedCartoonColor(rawMat);
    const bg = bakeColoredGeometry(mesh.geometry, mesh.matrixWorld, col);
    if (bg) bodyGeos.push(bg);

    // Guarda contorno reserva para carrocerias grandes caso o ônibus/carro não tenha outline nativo
    if (worldDiag >= 0.48 && !lowerName.includes('glass') && !lowerName.includes('window')) {
      const fg = bakeOutlineGeometry(mesh.geometry, mesh.matrixWorld);
      if (fg) fallbackHullGeos.push(fg);
    }
  });

  const rawMergedBodyGeo =
    bodyGeos.length > 0 ? mergeGeometries(bodyGeos, false) : null;
  for (const g of bodyGeos) g.dispose();
  const mergedBodyGeo = simplifyVehicleGeo(rawMergedBodyGeo, 3200, false);

  for (const bucket of specialBuckets.values()) {
    if (bucket.geos.length === 0) continue;
    const rawSpecial =
      bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    const simplifiedSpecial = simplifyVehicleGeo(rawSpecial, 1600, false);
    if (simplifiedSpecial) {
      specials.push({
        geometry: simplifiedSpecial,
        material: bucket.mat,
        matrix: new THREE.Matrix4(),
      });
    }
  }

  if (busGlassGeos.length > 0) {
    const mergedBusGlass = mergeGeometries(busGlassGeos, false);
    for (const g of busGlassGeos) g.dispose();
    if (mergedBusGlass) {
      mergedBusGlass.deleteAttribute('color');
      specials.push({
        geometry: mergedBusGlass,
        material: getSharedBusGlassMat(),
        matrix: new THREE.Matrix4(),
      });
    }
  }

  const chosenOutlineSource = outlineGeos.length > 0 ? outlineGeos : fallbackHullGeos;
  const rawMergedOutlineGeo =
    chosenOutlineSource.length > 0 ? mergeGeometries(chosenOutlineSource, false) : null;
  for (const g of outlineGeos) g.dispose();
  for (const g of fallbackHullGeos) g.dispose();
  const mergedOutlineGeo = simplifyVehicleGeo(rawMergedOutlineGeo, 1800, true);

  const axles: BakedAxleTemplate[] = [];
  for (const bucket of axleBuckets.values()) {
    if (bucket.geos.length === 0) continue;
    const rawAxle = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    const mergedAxle = simplifyVehicleGeo(rawAxle, 750, false);
    if (mergedAxle) {
      axles.push({
        geometry: mergedAxle,
        y: bucket.wy,
        z: bucket.wz,
      });
    }
  }

  const frontZ = alignedBox.max.z + 0.05;
  const headlightY = def.kind === 'bus' ? 0.62 : 0.52;
  const headlightGeo = buildVehicleHeadlightGeo(frontZ, headlightY, width);
  const shadowGeo = new THREE.PlaneGeometry(width * 1.12, length * 1.08);

  return {
    def,
    bodyGeo: mergedBodyGeo,
    outlineGeo: mergedOutlineGeo,
    axles,
    specials,
    shadowGeo,
    headlightGeo,
    width,
    length,
    height,
  };
}

function buildVehicleHeadlightGeo(
  frontZ: number,
  headlightY: number,
  width: number
): THREE.BufferGeometry {
  const headlightSpreadX = width * 0.34;
  const leftFlare = new THREE.PlaneGeometry(0.68, 0.68);
  leftFlare.translate(-headlightSpreadX, headlightY, frontZ);
  const rightFlare = new THREE.PlaneGeometry(0.68, 0.68);
  rightFlare.translate(headlightSpreadX, headlightY, frontZ);

  // Feixes luminosos projetados à frente dos faróis (no chão / ar à frente do veículo)
  const leftBeam = new THREE.PlaneGeometry(1.15, 5.2);
  leftBeam.rotateX(-Math.PI / 2);
  leftBeam.translate(-headlightSpreadX * 0.95, 0.06, frontZ + 2.65);
  const rightBeam = new THREE.PlaneGeometry(1.15, 5.2);
  rightBeam.rotateX(-Math.PI / 2);
  rightBeam.translate(headlightSpreadX * 0.95, 0.06, frontZ + 2.65);

  const headlightGeo =
    mergeGeometries([leftFlare, rightFlare, leftBeam, rightBeam], false) || leftFlare;
  if (headlightGeo !== leftFlare) leftFlare.dispose();
  rightFlare.dispose();
  leftBeam.dispose();
  rightBeam.dispose();
  return headlightGeo;
}

/**
 * Gera modelos estilizados e variados de ônibus cartoon (Double Decker Azul/Preto, Double Decker Vermelho
 * e Executivo Amarelo) com janelas divididas, reflexos vítreos, letreiro em LED, 2 ou 3 eixos giratórios
 * e caixas de colisão exatas sem adicionar arquivos externos pesados!
 */
function bakeProceduralBusTemplate(def: TrafficVehicleDef): BakedVehicleTemplate | null {
  const cfg = def.proceduralBus;
  if (!cfg) return null;

  const { width, length, height } = cfg;
  const isDD = cfg.kind === 'double_decker';
  const bodyGeos: THREE.BufferGeometry[] = [];
  const outlineGeos: THREE.BufferGeometry[] = [];
  const glassGeos: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3(1, 1, 1);

  const pushGeo = (
    srcGeo: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    colorHex: number,
    options?: { outline?: boolean; targetGlass?: boolean; rx?: number; ry?: number; rz?: number }
  ) => {
    pos.set(px, py, pz);
    euler.set(options?.rx ?? 0, options?.ry ?? 0, options?.rz ?? 0);
    quat.setFromEuler(euler);
    scl.set(1, 1, 1);
    mat4.compose(pos, quat, scl);

    if (options?.targetGlass) {
      const g = bakeColoredGeometry(srcGeo, mat4, new THREE.Color(0xffffff));
      if (g) glassGeos.push(g);
    } else {
      const col = computeBoostedCartoonColor({ color: new THREE.Color(colorHex) } as THREE.MeshStandardMaterial);
      const b = bakeColoredGeometry(srcGeo, mat4, col);
      if (b) bodyGeos.push(b);
    }
    if (options?.outline) {
      const o = bakeOutlineGeometry(srcGeo, mat4);
      if (o) outlineGeos.push(o);
    }
    srcGeo.dispose();
  };

  const cPrimary = cfg.primaryHex;
  const cSecondary = cfg.secondaryHex;
  const cAccent = cfg.accentHex;
  const cRoof = cfg.roofHex;
  const cSlate = 0x1e293b;
  const cChrome = 0xe2e8f0;
  const cMullion = 0x0b0f19;
  const cReflect = 0xcbe8ff;
  const cHeadlight = 0xfef08a;
  const cTail = 0xef4444;
  const cAmber = 0xf59e0b;

  // 1) Chassi, caixas de roda esculpidas e saia lateral coach com bagageiros detalhados
  const chassisBottomY = 0.34;
  const lowerSkirtH = isDD ? 1.18 : 1.15;
  pushGeo(
    new THREE.BoxGeometry(width * 0.98, lowerSkirtH, length * 0.97),
    0,
    chassisBottomY + lowerSkirtH * 0.5,
    0,
    cPrimary,
    { outline: true }
  );

  // Saia lateral inferior preta estilo coach G8 + friso metálico prateado ao longo da carroceria
  pushGeo(
    new THREE.BoxGeometry(width + 0.025, 0.24, length * 0.90),
    0,
    chassisBottomY + 0.12,
    -0.03,
    cSecondary
  );
  pushGeo(
    new THREE.BoxGeometry(width + 0.035, 0.055, length * 0.94),
    0,
    chassisBottomY + 0.28,
    0,
    cChrome
  );
  // Painéis dos bagageiros laterais com frisos, maçanetas cromadas e luzes de posição âmbar
  for (let b = -2; b <= 2; b++) {
    const bz = b * 1.48;
    pushGeo(
      new THREE.BoxGeometry(width + 0.036, 0.045, 1.32),
      0,
      chassisBottomY + 0.62,
      bz,
      cAccent
    );
    // Divisor vertical e maçaneta externa de cada tampa do bagageiro
    pushGeo(
      new THREE.BoxGeometry(width + 0.028, 0.62, 0.04),
      0,
      chassisBottomY + 0.48,
      bz - 0.72,
      cMullion
    );
    pushGeo(
      new THREE.BoxGeometry(width + 0.045, 0.055, 0.14),
      0,
      chassisBottomY + 0.44,
      bz,
      cChrome
    );
    if (b !== 0) {
      pushGeo(
        new THREE.BoxGeometry(width + 0.042, 0.06, 0.14),
        0,
        chassisBottomY + 0.16,
        bz,
        cAmber
      );
    }
  }

  // Arcos externos esculpidos sobre as caixas de roda (sem nada do interior)
  const axleZList = isDD
    ? [length * 0.33, -length * 0.24, -length * 0.39]
    : [length * 0.31, -length * 0.31];
  for (const az of axleZList) {
    pushGeo(
      new THREE.BoxGeometry(width + 0.05, 0.16, def.wheelRadiusM * 2.15),
      0,
      def.wheelRadiusM * 1.56,
      az,
      cMullion
    );
    pushGeo(
      new THREE.BoxGeometry(width + 0.06, 0.05, def.wheelRadiusM * 2.24),
      0,
      def.wheelRadiusM * 1.65,
      az,
      cChrome
    );
  }

  // 2) Faixa intermediária & deck superior (Double Decker vs Executivo)
  const lowerBeltY = chassisBottomY + lowerSkirtH;
  if (isDD) {
    // Faixa panorâmica do salão inferior (com vidros divididos)
    const deck1WinH = 0.72;
    const deck1CenterY = lowerBeltY + deck1WinH * 0.5;
    pushGeo(
      new THREE.BoxGeometry(width * 0.95, deck1WinH, length * 0.94),
      0,
      deck1CenterY,
      0,
      cSecondary,
      { outline: true }
    );
    // Vidro lateral contínuo deck 1
    pushGeo(
      new THREE.BoxGeometry(width * 0.972, deck1WinH * 0.8, length * 0.86),
      0,
      deck1CenterY,
      -0.08,
      cfg.glassHex,
      { targetGlass: true }
    );

    // Arco diagonal lateral colorido (assinatura visual G8 Double Decker Azul/Preto e Vermelho)
    pushGeo(
      new THREE.BoxGeometry(width + 0.04, 0.32, length * 0.62),
      0,
      deck1CenterY + 0.35,
      -length * 0.08,
      cPrimary
    );
    pushGeo(
      new THREE.BoxGeometry(width + 0.05, 0.08, length * 0.64),
      0,
      deck1CenterY + 0.51,
      -length * 0.08,
      cAccent
    );

    // Salão superior + teto panorâmico
    const deck2WinH = 1.12;
    const deck2BaseY = lowerBeltY + deck1WinH + 0.14;
    const deck2CenterY = deck2BaseY + deck2WinH * 0.5;
    pushGeo(
      new THREE.BoxGeometry(width * 0.96, deck2WinH, length * 0.95),
      0,
      deck2CenterY,
      0.02,
      cSecondary,
      { outline: true }
    );
    // Vidro panorâmico deck 2
    pushGeo(
      new THREE.BoxGeometry(width * 0.985, deck2WinH * 0.78, length * 0.91),
      0,
      deck2CenterY + 0.03,
      0.02,
      cfg.glassHex,
      { targetGlass: true }
    );

    // Teto arredondado superior com defletor aerodinâmico dianteiro e luzes de teto
    const roofY = deck2BaseY + deck2WinH + 0.18;
    pushGeo(
      new THREE.BoxGeometry(width * 0.91, 0.32, length * 0.93),
      0,
      roofY,
      0.0,
      cRoof,
      { outline: true }
    );
    // Pala/spoiler aerodinâmico no topo do para-brisa + luzes de posição no teto
    pushGeo(
      new THREE.BoxGeometry(width * 0.88, 0.14, 0.42),
      0,
      roofY + 0.02,
      length * 0.46,
      cPrimary
    );
    for (const sSide of [-1, 1]) {
      pushGeo(new THREE.BoxGeometry(0.16, 0.08, 0.1), sSide * width * 0.38, roofY + 0.12, length * 0.46, cAmber);
      pushGeo(new THREE.BoxGeometry(0.16, 0.08, 0.1), sSide * width * 0.38, roofY + 0.12, -length * 0.45, cTail);
    }

    // Divisórias verticais (mullions) + reflexos diagonais em todas as janelas laterais (deck 1 e 2)
    const sidePaneCount = 6;
    const stepZ = (length * 0.84) / sidePaneCount;
    const startZ = -length * 0.36;
    for (let i = 0; i <= sidePaneCount; i++) {
      const wz = startZ + i * stepZ;
      pushGeo(new THREE.BoxGeometry(width + 0.015, deck1WinH * 0.86, 0.085), 0, deck1CenterY, wz, cMullion);
      pushGeo(new THREE.BoxGeometry(width + 0.025, deck2WinH * 0.84, 0.09), 0, deck2CenterY + 0.03, wz, cMullion);
      if (i < sidePaneCount) {
        const reflZ = wz + stepZ * 0.48;
        pushGeo(
          new THREE.BoxGeometry(width + 0.032, deck2WinH * 0.42, 0.14),
          0,
          deck2CenterY + 0.14,
          reflZ,
          cReflect,
          { rx: 0.42 }
        );
        pushGeo(
          new THREE.BoxGeometry(width + 0.026, deck1WinH * 0.38, 0.12),
          0,
          deck1CenterY + 0.08,
          reflZ,
          cReflect,
          { rx: 0.42 }
        );
      }
    }

    // Parabrisas dianteiros superior e inferior separados + letreiro eletrônico LED âmbar no centro!
    const frontFaceZ = length * 0.478;
    pushGeo(
      new THREE.BoxGeometry(width * 0.84, 0.92, 0.08),
      0,
      deck2CenterY + 0.05,
      frontFaceZ,
      cfg.glassHex,
      { targetGlass: true }
    );
    pushGeo(
      new THREE.BoxGeometry(width * 0.84, 0.96, 0.08),
      0,
      deck1CenterY - 0.12,
      frontFaceZ + 0.02,
      cfg.glassHex,
      { targetGlass: true }
    );
    // Reflexo diagonal no para-brisa superior e inferior
    pushGeo(
      new THREE.BoxGeometry(0.18, 0.82, 0.11),
      -width * 0.2,
      deck2CenterY + 0.06,
      frontFaceZ + 0.01,
      cReflect,
      { rz: -0.45 }
    );
    pushGeo(
      new THREE.BoxGeometry(0.18, 0.82, 0.11),
      width * 0.16,
      deck1CenterY - 0.1,
      frontFaceZ + 0.03,
      cReflect,
      { rz: -0.45 }
    );
    // Painel letreiro LED laranja/amarelo entre os 2 andares
    pushGeo(
      new THREE.BoxGeometry(width * 0.86, 0.24, 0.1),
      0,
      lowerBeltY + deck1WinH + 0.08,
      frontFaceZ + 0.03,
      cMullion
    );
    pushGeo(
      new THREE.BoxGeometry(width * 0.72, 0.13, 0.115),
      0,
      lowerBeltY + deck1WinH + 0.08,
      frontFaceZ + 0.035,
      cfg.ledSignHex
    );

    // 2 Ar-condicionados estilizados no teto
    for (const acZ of [-1.8, 1.9]) {
      pushGeo(new THREE.BoxGeometry(1.42, 0.24, 1.95), 0, roofY + 0.24, acZ, cChrome, { outline: true });
      pushGeo(new THREE.BoxGeometry(1.18, 0.08, 1.55), 0, roofY + 0.36, acZ, cSlate);
    }
  } else {
    // Ônibus Executivo Rodoviário de 1 andar (Amarelo Ouro + Preto + Branco)
    const winH = 1.05;
    const winCenterY = lowerBeltY + winH * 0.5;
    pushGeo(
      new THREE.BoxGeometry(width * 0.96, winH, length * 0.95),
      0,
      winCenterY,
      0,
      cSecondary,
      { outline: true }
    );
    pushGeo(
      new THREE.BoxGeometry(width * 0.982, winH * 0.82, length * 0.89),
      0,
      winCenterY,
      0.02,
      cfg.glassHex,
      { targetGlass: true }
    );
    // Faixa branca & amarela sob a linha de janelas
    pushGeo(
      new THREE.BoxGeometry(width + 0.03, 0.1, length * 0.96),
      0,
      lowerBeltY + 0.02,
      0,
      cAccent
    );
    // Teto alto aerodinâmico + spoiler frontal + luzes de posição + A/C central com grelhas
    const roofY = lowerBeltY + winH + 0.2;
    pushGeo(
      new THREE.BoxGeometry(width * 0.91, 0.34, length * 0.93),
      0,
      roofY,
      0,
      cRoof,
      { outline: true }
    );
    pushGeo(new THREE.BoxGeometry(width * 0.86, 0.12, 0.42), 0, roofY + 0.04, length * 0.45, cPrimary);
    pushGeo(new THREE.BoxGeometry(width + 0.03, 0.055, length * 0.94), 0, roofY - 0.14, 0, cChrome);
    pushGeo(new THREE.BoxGeometry(1.42, 0.24, 2.35), 0, roofY + 0.25, -0.35, cChrome, { outline: true });
    pushGeo(new THREE.BoxGeometry(1.16, 0.08, 1.85), 0, roofY + 0.37, -0.35, cSlate);
    for (const sSide of [-1, 1]) {
      pushGeo(new THREE.BoxGeometry(0.16, 0.08, 0.1), sSide * width * 0.37, roofY + 0.14, length * 0.46, cAmber);
      pushGeo(new THREE.BoxGeometry(0.16, 0.08, 0.1), sSide * width * 0.37, roofY + 0.14, -length * 0.45, cTail);
    }

    const sidePaneCount = 6;
    const stepZ = (length * 0.84) / sidePaneCount;
    const startZ = -length * 0.38;
    for (let i = 0; i <= sidePaneCount; i++) {
      const wz = startZ + i * stepZ;
      pushGeo(new THREE.BoxGeometry(width + 0.024, winH * 0.86, 0.085), 0, winCenterY, wz, cMullion);
      if (i < sidePaneCount) {
        pushGeo(
          new THREE.BoxGeometry(width + 0.032, winH * 0.44, 0.14),
          0,
          winCenterY + 0.12,
          wz + stepZ * 0.45,
          cReflect,
          { rx: 0.44 }
        );
      }
    }
    const frontFaceZ = length * 0.478;
    pushGeo(
      new THREE.BoxGeometry(width * 0.84, 1.05, 0.08),
      0,
      winCenterY - 0.06,
      frontFaceZ,
      cfg.glassHex,
      { targetGlass: true }
    );
    pushGeo(
      new THREE.BoxGeometry(0.18, 0.92, 0.11),
      -width * 0.19,
      winCenterY - 0.05,
      frontFaceZ + 0.015,
      cReflect,
      { rz: -0.45 }
    );
    pushGeo(
      new THREE.BoxGeometry(width * 0.72, 0.14, 0.1),
      0,
      winCenterY + 0.62,
      frontFaceZ + 0.02,
      cfg.ledSignHex
    );
  }

  // 3) Frente & Traseira Detalhadas (Para-choque G8, grade cromada multi-filete, DRLs, retrovisores, grelha traseira)
  const frontZ = length * 0.49;
  const rearZ = -length * 0.49;

  // Para-choque dianteiro envolvente + spoiler inferior + grade multi-friso cromada
  pushGeo(new THREE.BoxGeometry(width + 0.05, 0.46, 0.26), 0, 0.56, frontZ + 0.02, cPrimary, { outline: true });
  pushGeo(new THREE.BoxGeometry(width + 0.03, 0.1, 0.28), 0, 0.32, frontZ + 0.03, cMullion);
  pushGeo(new THREE.BoxGeometry(width * 0.58, 0.26, 0.27), 0, 0.52, frontZ + 0.035, cSlate);
  for (const barY of [0.46, 0.54, 0.62]) {
    pushGeo(new THREE.BoxGeometry(width * 0.50, 0.035, 0.28), 0, barY, frontZ + 0.04, cChrome);
  }
  // Limpadores dianteiros + placa dianteira + conjunto ótico com DRL
  for (const wiperX of [-width * 0.16, width * 0.16]) {
    pushGeo(new THREE.BoxGeometry(0.05, 0.52, 0.06), wiperX, lowerBeltY + 0.38, frontZ - 0.04, cMullion, { rz: 0.48 });
  }
  pushGeo(new THREE.BoxGeometry(0.52, 0.14, 0.05), 0, 0.41, frontZ + 0.16, cChrome);
  for (const side of [-1, 1]) {
    // Farol duplo + barra DRL LED branca/ciano
    pushGeo(new THREE.BoxGeometry(0.48, 0.22, 0.09), side * width * 0.34, 0.63, frontZ + 0.065, cHeadlight);
    pushGeo(new THREE.BoxGeometry(0.50, 0.05, 0.10), side * width * 0.34, 0.50, frontZ + 0.07, cReflect);
    pushGeo(new THREE.BoxGeometry(0.14, 0.12, 0.08), side * width * 0.36, 0.36, frontZ + 0.06, cHeadlight);
    pushGeo(new THREE.BoxGeometry(0.14, 0.15, 0.08), side * width * 0.47, 0.63, frontZ + 0.055, cAmber);
    // Retrovisores externos bi-haste de ônibus rodoviário com capa pintada
    pushGeo(new THREE.BoxGeometry(0.18, 0.06, 0.40), side * (width * 0.55), 2.02, frontZ + 0.18, cSecondary);
    pushGeo(new THREE.BoxGeometry(0.14, 0.40, 0.18), side * (width * 0.61), 1.85, frontZ + 0.33, cPrimary, { outline: true });
    pushGeo(new THREE.BoxGeometry(0.04, 0.34, 0.14), side * (width * 0.64), 1.85, frontZ + 0.33, cChrome);
    // Lanternas traseiras segmentadas em LED + ponteira de escapamento dupla
    pushGeo(new THREE.BoxGeometry(0.36, 0.58, 0.09), side * width * 0.38, 0.94, rearZ - 0.02, cTail);
    pushGeo(new THREE.BoxGeometry(0.26, 0.16, 0.10), side * width * 0.38, 1.18, rearZ - 0.025, cAmber);
    pushGeo(new THREE.BoxGeometry(0.24, 0.10, 0.10), side * width * 0.38, 0.72, rearZ - 0.025, cChrome);
    pushGeo(new THREE.BoxGeometry(0.14, 0.1, 0.18), side * width * 0.32, 0.36, rearZ - 0.06, cChrome);
  }
  // Para-choque traseiro + brake light central + tampa e grelha de refrigeração do motor traseiro
  pushGeo(new THREE.BoxGeometry(width + 0.04, 0.36, 0.22), 0, 0.52, rearZ - 0.02, cSlate, { outline: true });
  pushGeo(new THREE.BoxGeometry(width * 0.68, 0.52, 0.08), 0, 0.92, rearZ - 0.01, cSecondary);
  pushGeo(new THREE.BoxGeometry(width * 0.60, 0.06, 0.10), 0, height - 0.35, rearZ - 0.02, cTail);
  for (let v = 0; v < 4; v++) {
    pushGeo(new THREE.BoxGeometry(width * 0.52, 0.04, 0.10), 0, 0.76 + v * 0.11, rearZ - 0.02, cSlate);
  }

  // 4) Eixos & Rodas Giratórias (3 eixos no Double Decker, 2 no Executivo!)
  const axleZPositions = isDD
    ? [length * 0.33, -length * 0.24, -length * 0.39]
    : [length * 0.31, -length * 0.31];
  const axles: BakedAxleTemplate[] = [];
  const wheelR = def.wheelRadiusM;
  const wheelHalfX = width * 0.46;

  for (const az of axleZPositions) {
    const wheelParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.3, 18);
      tireGeo.rotateZ(Math.PI / 2);
      const tPos = new THREE.Matrix4().makeTranslation(side * wheelHalfX, 0, 0);
      const bakedTire = bakeColoredGeometry(tireGeo, tPos, new THREE.Color(0x18181b));
      tireGeo.dispose();
      if (bakedTire) wheelParts.push(bakedTire);

      const rimGeo = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, 0.32, 14);
      rimGeo.rotateZ(Math.PI / 2);
      const bakedRim = bakeColoredGeometry(rimGeo, tPos, new THREE.Color(0xdbeafe));
      rimGeo.dispose();
      if (bakedRim) wheelParts.push(bakedRim);

      const hubGeo = new THREE.CylinderGeometry(wheelR * 0.2, wheelR * 0.2, 0.34, 10);
      hubGeo.rotateZ(Math.PI / 2);
      const bakedHub = bakeColoredGeometry(hubGeo, tPos, new THREE.Color(0x334155));
      hubGeo.dispose();
      if (bakedHub) wheelParts.push(bakedHub);
    }
    const mergedAxle = mergeGeometries(wheelParts, false);
    for (const wp of wheelParts) wp.dispose();
    if (mergedAxle) {
      axles.push({ geometry: mergedAxle, y: wheelR, z: az });
    }
  }

  const rawMergedBodyGeo = bodyGeos.length > 0 ? mergeGeometries(bodyGeos, false) : null;
  for (const g of bodyGeos) g.dispose();
  const mergedBodyGeo = simplifyVehicleGeo(rawMergedBodyGeo, 4000, false);

  const rawMergedOutlineGeo = outlineGeos.length > 0 ? mergeGeometries(outlineGeos, false) : null;
  for (const g of outlineGeos) g.dispose();
  const mergedOutlineGeo = simplifyVehicleGeo(rawMergedOutlineGeo, 1800, true);

  const specials: BakedSpecialMeshTemplate[] = [];
  const specialBuckets = new Map<
    string,
    { mat: THREE.Material; includeUv: boolean; geos: THREE.BufferGeometry[] }
  >();
  if (glassGeos.length > 0) {
    const mergedGlass = mergeGeometries(glassGeos, false);
    for (const g of glassGeos) g.dispose();
    if (mergedGlass) {
      mergedGlass.deleteAttribute('color');
      specials.push({
        geometry: mergedGlass,
        material: getSharedBusGlassMat(),
        matrix: new THREE.Matrix4(),
      });
    }
  }

  const headlightGeo = buildVehicleHeadlightGeo(frontZ + 0.16, 0.62, width);
  const shadowGeo = new THREE.PlaneGeometry(width * 1.12, length * 1.06);

  return {
    def,
    bodyGeo: mergedBodyGeo,
    outlineGeo: mergedOutlineGeo,
    axles,
    specials,
    shadowGeo,
    headlightGeo,
    width,
    length,
    height,
  };
}

function disposeRawSceneGeometries(root: THREE.Object3D) {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      m.geometry.dispose();
    }
  });
  root.clear();
}

function ensureBakedTemplates(): Promise<Map<string, BakedVehicleTemplate>> {
  if (cachedTemplates) return Promise.resolve(cachedTemplates);
  if (templateBuildPromise) return templateBuildPromise;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const loadOne = (url: string) =>
    new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => reject(err)
      );
    });

  templateBuildPromise = Promise.all([
    loadOne('/assets/traffic/cars_11_cartoon.glb'),
    loadOne('/assets/traffic/buses_3_cartoon.glb'),
    initMeshSimplifier(),
  ])
    .then(([carsScene, busesScene]) => {
      const map = new Map<string, BakedVehicleTemplate>();
      for (const def of TRAFFIC_VEHICLES_CATALOG) {
        const tpl = def.proceduralBus
          ? bakeProceduralBusTemplate(def)
          : bakeSingleVehicleTemplate(def, carsScene, busesScene);
        if (tpl) {
          map.set(def.id, tpl);
        }
      }
      // Descarta imediatamente as cenas brutas dos 14 veículos para liberar RAM e VRAM!
      disposeRawSceneGeometries(carsScene);
      disposeRawSceneGeometries(busesScene);
      cachedTemplates = map;
      return map;
    })
    .catch((err) => {
      templateBuildPromise = null;
      throw err;
    });

  return templateBuildPromise;
}

function instantiateFromTemplate(tpl: BakedVehicleTemplate): PooledTrafficVehicle {
  const { def, width, length, height } = tpl;
  const root = new THREE.Group();
  root.name = `Traffic_${def.id}`;

  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  let bodyMeshRef: THREE.Mesh | null = null;
  if (tpl.bodyGeo) {
    bodyMeshRef = new THREE.Mesh(tpl.bodyGeo, getSharedVertexColorToonMat());
    chassisGroup.add(bodyMeshRef);
  }

  let outlineMeshRef: THREE.Mesh | null = null;
  if (tpl.outlineGeo) {
    outlineMeshRef = new THREE.Mesh(tpl.outlineGeo, getTrafficBlackOutlineMat());
    chassisGroup.add(outlineMeshRef);
  }

  const wheelPivots: THREE.Object3D[] = [];
  const axleMeshes: THREE.Mesh[] = [];
  const toonMat = getSharedVertexColorToonMat();
  for (const axle of tpl.axles) {
    const axleMesh = new THREE.Mesh(axle.geometry, toonMat);
    axleMesh.position.set(0, axle.y, axle.z);
    root.add(axleMesh);
    wheelPivots.push(axleMesh);
    axleMeshes.push(axleMesh);
  }

  const specialMeshes: Array<{ mesh: THREE.Mesh; origMat: THREE.Material }> = [];
  for (const sp of tpl.specials) {
    const sm = new THREE.Mesh(sp.geometry, sp.material);
    sm.matrixAutoUpdate = false;
    sm.matrix.copy(sp.matrix);
    chassisGroup.add(sm);
    specialMeshes.push({ mesh: sm, origMat: sp.material });
  }

  const contactShadow = new THREE.Mesh(tpl.shadowGeo, getTrafficContactShadowMat());
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0);
  root.add(contactShadow);

  const headlightMat = getHeadlightGlowMat().clone();
  headlightMat.opacity = 0.85;
  const headlights = new THREE.Mesh(tpl.headlightGeo, headlightMat);
  chassisGroup.add(headlights);

  root.visible = false;

  const instance: PooledTrafficVehicle = {
    def,
    root,
    contactShadow,
    wheelPivots,
    halfWidth: (width * 0.84) / 2,
    halfLength: (length * 0.86) / 2,
    height,
    inUse: false,
    lane: 0,
    x: 0,
    z: -140,
    speedMs: def.baseSpeedMs,
    wheelAngle: 0,
    nearMissAwarded: false,
    honked: false,
    currentLod: 0,
    spinWheels(dt: number, groundSpeed: number) {
      if (instance.currentLod >= 2) return;
      const omega = (groundSpeed / def.wheelRadiusM) * dt;
      instance.wheelAngle = (instance.wheelAngle + omega) % (Math.PI * 2);
      for (let i = 0; i < wheelPivots.length; i++) {
        // Eixo X gira o pneu para frente (+Z) na direção da moto!
        wheelPivots[i].rotation.x = instance.wheelAngle;
      }
    },
    setVehicleLod(lod: 0 | 1 | 2) {
      if (instance.currentLod === lod) return;
      instance.currentLod = lod;
      if (outlineMeshRef) outlineMeshRef.visible = lod === 0;
      headlights.visible = lod <= 1;
      for (let i = 0; i < specialMeshes.length; i++) {
        specialMeshes[i].mesh.visible = lod <= 1;
      }
    },
    setHeadlightIntensity(intensity: number) {
      const clamped = Math.max(0, Math.min(1, intensity));
      headlightMat.opacity = clamped;
      headlights.visible = instance.currentLod <= 1 && clamped > 0.02;
    },
    setCharredGrayscale(enabled: boolean) {
      const targetBodyMat = enabled ? getSharedCharredToonMat() : getSharedVertexColorToonMat();
      if (bodyMeshRef) bodyMeshRef.material = targetBodyMat;
      for (let i = 0; i < axleMeshes.length; i++) {
        axleMeshes[i].material = targetBodyMat;
      }
      for (let i = 0; i < specialMeshes.length; i++) {
        specialMeshes[i].mesh.material = enabled ? getSharedCharredSolidMat() : specialMeshes[i].origMat;
      }
      if (enabled && def.kind === 'bus') {
        // Inclinação de carcaça destruída e rebaixamento assimétrico para ônibus carbonizados no Hardcore
        chassisGroup.rotation.set(0.016, 0, 0.032);
        chassisGroup.position.set(0, -0.055, 0);
        headlightMat.color.setHex(0x52525b);
        headlightMat.opacity = 0.25;
      } else {
        chassisGroup.rotation.set(0, 0, 0);
        chassisGroup.position.set(0, 0, 0);
        headlightMat.color.setHex(0xffffff);
      }
    },
  };

  return instance;
}

/**
 * Cria o Object Pool enxuto com apenas os 7 veículos diferentes ultra-otimizados.
 * Veículos inativos ficam fora do grafo de renderização (scene) e são removidos assim que passam da câmera!
 */
export async function createTrafficVehiclePool(): Promise<PooledTrafficVehicle[]> {
  const templates = await ensureBakedTemplates();
  const pool: PooledTrafficVehicle[] = [];

  for (const def of TRAFFIC_VEHICLES_CATALOG) {
    const tpl = templates.get(def.id);
    if (tpl) {
      pool.push(instantiateFromTemplate(tpl));
    }
  }

  return pool;
}
