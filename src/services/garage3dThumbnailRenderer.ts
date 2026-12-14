import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMotoInstance } from './motoModelLoader';
import { createMotoboyInstance, type MotoboyCharacterId } from './motoboyModelLoader';
import { createCarameloInstance, isDiaboCarameloId } from './carameloModelLoader';
import { detectDevicePerformanceProfile } from './devicePerformance';
import { HOUSE_VARIATIONS } from '../game/rules';
import {
  buildBeachSandAndOceanBackdrop,
  buildBeachfrontPropCluster,
  buildBrazilianHouse,
  buildCartoonCashStackMesh,
  buildCartoonWhiteBoneMesh,
  buildCoastalCoconutPalm,
  buildCoastalCondominiumBuilding,
  buildCoastalHorizonCitySkyline,
  buildCorcovadoAndCristoRedentor,
  buildHillsideFavelaCluster,
  buildHorizonCitySkyline,
  buildInfernoBurningRuinedHouseSlot,
  buildInfernoFlankingVolcanoes,
  buildInfernoFlyingCreatures,
  buildInfernoHorizonExitPortal,
  buildInfernoUpsideDownCeilingMountains,
  buildLeftCoastalRetainingWallSegment,
  buildPerspectiveSkyClouds,
  buildRealisticHorizonSun,
  buildUtilityPoleWithWires,
} from '../game/builders';
import {
  createCopacabanaWaveSidewalkTexture,
  createInfernoCavernSkyTexture,
  createInfernoCrackedSidewalkTexture,
  createInfernoRoadTexture,
  createPainterlySkyTexture,
  createSidewalkTexture,
  createStreetRoadTexture,
} from '../game/textures';

const thumbCache = new Map<string, string>();
const pendingMap = new Map<string, Promise<string>>();

const STORAGE_THUMB_PREFIX = 'caramelo_thumb_v2_';

function readPersistedThumb(cacheKey: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(STORAGE_THUMB_PREFIX + cacheKey);
  } catch {
    return null;
  }
}

function writePersistedThumb(cacheKey: string, dataUrl: string) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_THUMB_PREFIX + cacheKey, dataUrl);
  } catch {
    // Caso o armazenamento atinja o limite, limpa apenas chaves antigas de miniaturas em cache
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(STORAGE_THUMB_PREFIX)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove.slice(0, Math.ceil(toRemove.length / 2))) {
        window.localStorage.removeItem(k);
      }
      window.localStorage.setItem(STORAGE_THUMB_PREFIX + cacheKey, dataUrl);
    } catch {}
  }
}

const STATIC_MOTO_THUMB_IDS = new Set([
  'cg160_titan', 'mottu_sport110', 'factor150_ed', 'pop110i_es', 'nxr160_bros',
  'xre190_adv', 'xtz250_lander', 'fz25_fazer', 'cb300f_twister', 'cbx250_twister_classic',
  'cg125_bolinha_cartoon', 'xre300_sahara', 'dominar400', 'mt03_abs', 'rd350_viuva_negra',
  'cb650r_neo', 'custom_cromada_imperador', 'custom_motoqueiro_fantasma',
  'custom_cyber_neon_br', 'custom_grau_ouro_24k',
]);

const STATIC_MOTOBOY_THUMB_IDS = new Set([
  'motoboy_1', 'motoboy_2', 'motoboy_3', 'motoboy_4', 'motoboy_5', 'motoboy_6', 'motoboy_7',
]);

const STATIC_CARAMELO_THUMB_IDS = new Set([
  'caramelo_default', 'caramelo_style', 'caramelo_praia', 'caramelo_skin1', 'caramelo_samurai',
  'caramelo_novo1', 'caramelo_cyber', 'caramelo_skin2', 'caramelo_diabo', 'caramelo_novo2',
  'caramelo_super', 'caramelo_diabo_abissal',
]);

function getStaticThumbUrl(
  kind: 'motos' | 'motoboys' | 'caramelos',
  id: string,
  highRes: boolean
): string | null {
  if (highRes) return null;
  if (kind === 'motos' && STATIC_MOTO_THUMB_IDS.has(id)) return `/assets/thumbs/motos/${id}.webp`;
  if (kind === 'motoboys' && STATIC_MOTOBOY_THUMB_IDS.has(id)) return `/assets/thumbs/motoboys/${id}.webp`;
  if (kind === 'caramelos' && STATIC_CARAMELO_THUMB_IDS.has(id)) return `/assets/thumbs/caramelos/${id}.webp`;
  return null;
}

export function getCachedMoto3DCardThumb(
  motoId: string,
  highRes = false
): string | null {
  const staticUrl = getStaticThumbUrl('motos', motoId, highRes);
  if (staticUrl) return staticUrl;
  const cacheKey = `moto_3d_clean_v5_${motoId}_${highRes ? 'hd' : 'card'}`;
  const inMem = thumbCache.get(cacheKey);
  if (inMem) return inMem;
  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return persisted;
    }
  }
  return null;
}

export function getCachedCaramelo3DPortrait(
  carameloId: string,
  highRes = false
): string | null {
  const staticUrl = getStaticThumbUrl('caramelos', carameloId, highRes);
  if (staticUrl) return staticUrl;
  const cacheKey = `caramelo_3d_front_v21_${carameloId}_${highRes ? 'hd' : 'card'}`;
  const inMem = thumbCache.get(cacheKey);
  if (inMem) return inMem;
  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return persisted;
    }
  }
  return null;
}

export function getCachedMotoboy3DPortrait(
  motoboyId: MotoboyCharacterId,
  highRes = false
): string | null {
  const staticUrl = getStaticThumbUrl('motoboys', motoboyId, highRes);
  if (staticUrl) return staticUrl;
  const cacheKey = `motoboy_3d_front_v5_${motoboyId}_${highRes ? 'hd' : 'card'}`;
  const inMem = thumbCache.get(cacheKey);
  if (inMem) return inMem;
  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return persisted;
    }
  }
  return null;
}

let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedEnvTexture: THREE.Texture | null = null;
let renderQueue: Promise<void> = Promise.resolve();
let cachedOutCanvas: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
let cachedSilhouetteCanvas: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
let cachedWebpEncodeSupported: boolean | null = null;
let sharedMotoStageAssets: {
  pedestalGeo: THREE.CylinderGeometry;
  pedestalMat: THREE.MeshStandardMaterial;
  ringGeo: THREE.RingGeometry;
  ringMat: THREE.MeshBasicMaterial;
  shadowGeo: THREE.PlaneGeometry;
  shadowMat: THREE.MeshBasicMaterial;
} | null = null;

function getScratchCanvasPair(
  slot: 'out' | 'silhouette',
  width: number,
  height: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  let entry = slot === 'out' ? cachedOutCanvas : cachedSilhouetteCanvas;
  if (!entry) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    entry = { canvas, ctx };
    if (slot === 'out') cachedOutCanvas = entry;
    else cachedSilhouetteCanvas = entry;
  } else if (entry.canvas.width !== width || entry.canvas.height !== height) {
    entry.canvas.width = width;
    entry.canvas.height = height;
  }
  return entry;
}

function encodeThumbDataUrl(canvas: HTMLCanvasElement, highRes: boolean): string {
  if (highRes) {
    return canvas.toDataURL('image/png');
  }
  if (cachedWebpEncodeSupported === null) {
    try {
      const probe = document.createElement('canvas');
      probe.width = 2;
      probe.height = 2;
      cachedWebpEncodeSupported = probe.toDataURL('image/webp', 0.9).startsWith('data:image/webp');
    } catch {
      cachedWebpEncodeSupported = false;
    }
  }
  return cachedWebpEncodeSupported
    ? canvas.toDataURL('image/webp', 0.9)
    : canvas.toDataURL('image/png');
}

function composeSilhouetteOutline(
  outCtx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  fillStyle: string,
  outlineRadius: number
): void {
  const { canvas: silCanvas, ctx: sCtx } = getScratchCanvasPair('silhouette', width, height);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.clearRect(0, 0, width, height);
  sCtx.drawImage(sourceCanvas, 0, 0, width, height);
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = fillStyle;
  sCtx.fillRect(0, 0, width, height);

  // 8 amostras radiais equilibradas garantem contorno nítido sem saturar o rasterizador 2D
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    outCtx.drawImage(silCanvas, Math.cos(angle) * outlineRadius, Math.sin(angle) * outlineRadius);
  }
  outCtx.drawImage(sourceCanvas, 0, 0, width, height);
}

function getSharedMotoStageAssets() {
  if (!sharedMotoStageAssets) {
    sharedMotoStageAssets = {
      pedestalGeo: new THREE.CylinderGeometry(1.08, 1.16, 0.06, 28),
      pedestalMat: new THREE.MeshStandardMaterial({
        color: 0x26211d,
        roughness: 0.65,
        metalness: 0.18,
      }),
      ringGeo: new THREE.RingGeometry(0.98, 1.05, 28),
      ringMat: new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
      shadowGeo: new THREE.PlaneGeometry(1.9, 1.05),
      shadowMat: new THREE.MeshBasicMaterial({
        map: getContactShadowTex(),
        transparent: true,
        depthWrite: false,
      }),
    };
  }
  return sharedMotoStageAssets;
}

function getSharedOffscreenRenderer(width: number, height: number): {
  renderer: THREE.WebGLRenderer;
  envTex: THREE.Texture | null;
} {
  const profile = detectDevicePerformanceProfile();
  let storedPreset = 'medium';
  try {
    storedPreset = window.localStorage.getItem('caramelo_graphics_preset') || storedPreset;
  } catch {}
  const useEnv = !profile.isMobile && !profile.isSoftwareGl && storedPreset !== 'low';

  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({
      antialias: useEnv,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    sharedRenderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
    sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    sharedRenderer.toneMappingExposure = 1.14;
    sharedRenderer.setPixelRatio(1);

    if (useEnv) {
      const pmrem = new THREE.PMREMGenerator(sharedRenderer);
      sharedEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
  }
  sharedRenderer.setSize(width, height, false);
  return { renderer: sharedRenderer, envTex: useEnv ? sharedEnvTexture : null };
}

async function compileAndRenderOffscreenAsync(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera
): Promise<void> {
  const maybeAsync = (
    renderer as THREE.WebGLRenderer & {
      compileAsync?: (o: THREE.Object3D, c: THREE.Camera) => Promise<void>;
    }
  ).compileAsync;
  if (typeof maybeAsync === 'function') {
    await maybeAsync.call(renderer, scene, camera);
  }
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
}

function enqueueRenderTask<T>(task: () => Promise<T>): Promise<T> {
  const isMobile = detectDevicePerformanceProfile().isMobile;
  const next = renderQueue.then(async () => {
    const result = await task();
    // Cede respiro entre capturas offscreen para manter o estúdio 3D e UI da Garagem fluidos
    await new Promise<void>((resolve) => {
      window.setTimeout(() => {
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => resolve());
        } else {
          resolve();
        }
      }, isMobile ? 42 : 24);
    });
    return result;
  }, task);
  renderQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function computeVisibleBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  root.traverse((child) => {
    // Pula subárvores ocultas (ex: sidestand / centerstand / VFX desligados)
    let cur: THREE.Object3D | null = child;
    while (cur) {
      if (!cur.visible) return;
      cur = cur.parent;
    }
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || mesh.userData?.isCartoonOutline) return;
    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox) {
      tmpBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      box.union(tmpBox);
    }
  });
  return box;
}

function createStudioContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(10, 6, 4, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 6, 4, 0.32)');
  grad.addColorStop(1, 'rgba(10, 6, 4, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTex(): THREE.CanvasTexture {
  if (!cachedShadowTex) {
    cachedShadowTex = createStudioContactShadowTexture();
  }
  return cachedShadowTex;
}

/**
 * Renderiza o modelo 3D real de cada motocicleta em um pequeno estúdio individual bem iluminado,
 * centralizado e com sombra de contato no piso.
 */
export function getOrRenderMoto3DCardThumb(
  motoId: string,
  options?: { highRes?: boolean }
): Promise<string> {
  const highRes = Boolean(options?.highRes);
  const staticUrl = getStaticThumbUrl('motos', motoId, highRes);
  if (staticUrl) return Promise.resolve(staticUrl);
  const cacheKey = `moto_3d_clean_v5_${motoId}_${highRes ? 'hd' : 'card'}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return Promise.resolve(persisted);
    }
  }

  const pending = pendingMap.get(cacheKey);
  if (pending) return pending;

  const job = enqueueRenderTask(async () => {
    const existing = thumbCache.get(cacheKey);
    if (existing) return existing;

    const W = highRes ? 760 : 280;
    const H = highRes ? 516 : 190;
    const { renderer, envTex } = getSharedOffscreenRenderer(W, H);

    const scene = new THREE.Scene();
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 40);

    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 1.05);
    fillLight.position.set(-4.0, 3.2, 4.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfbbf24, 1.45);
    rimLight.position.set(-3.5, 4.8, -5.0);
    scene.add(rimLight);

    // Piso individual discreto de estúdio reutilizado entre motos + sombra de contato
    const stageAssets = getSharedMotoStageAssets();
    const pedestal = new THREE.Mesh(stageAssets.pedestalGeo, stageAssets.pedestalMat);
    pedestal.position.set(0, -0.03, 0);
    scene.add(pedestal);

    const ring = new THREE.Mesh(stageAssets.ringGeo, stageAssets.ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.002, 0);
    scene.add(ring);

    const shadowMesh = new THREE.Mesh(stageAssets.shadowGeo, stageAssets.shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, 0.004, 0);
    scene.add(shadowMesh);

    const motoInstance = await createMotoInstance(motoId, {
      scale: 1.0,
      castShadow: false,
      receiveShadow: false,
      riderId: null,
    });

    // Ângulo 3/4 lateral-frontal clássico de showroom valorizando toda a silhueta 3D da moto
    motoInstance.root.rotation.set(0, -1.04, 0);
    scene.add(motoInstance.root);
    motoInstance.root.updateMatrixWorld(true);

    const visibleBox = computeVisibleBounds(motoInstance.root);
    const box = visibleBox.isEmpty() ? new THREE.Box3().setFromObject(motoInstance.root) : visibleBox;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    motoInstance.root.position.x -= center.x;
    motoInstance.root.position.z -= center.z;
    motoInstance.root.position.y -= box.min.y;
    shadowMesh.rotation.order = 'YXZ';
    shadowMesh.rotation.y = -1.04;

    const maxSpan = Math.max(size.x, size.y * 1.35, size.z, 1.1);
    const dist = maxSpan * 1.48;
    camera.position.set(0, size.y * 0.62 + 0.16, dist);
    camera.lookAt(0, size.y * 0.45, 0);

    await compileAndRenderOffscreenAsync(renderer, scene, camera);

    // Compõe sobre fundo de estúdio cinematográfico individual reutilizando scratch canvas acelerado
    const { canvas: outCanvas, ctx } = getScratchCanvasPair('out', W, H);
    try {
      ctx.clearRect(0, 0, W, H);

      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.48, 12, W * 0.5, H * 0.52, W * 0.65);
      bgGrad.addColorStop(0, '#3b2314');
      bgGrad.addColorStop(0.58, '#1f130c');
      bgGrad.addColorStop(1, '#110a06');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Luz suave de horizonte no fundo do mini-estúdio
      const floorGlow = ctx.createLinearGradient(0, H * 0.55, 0, H);
      floorGlow.addColorStop(0, 'rgba(245, 158, 11, 0.0)');
      floorGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.10)');
      floorGlow.addColorStop(1, 'rgba(10, 6, 4, 0.65)');
      ctx.fillStyle = floorGlow;
      ctx.fillRect(0, H * 0.55, W, H * 0.45);

      ctx.drawImage(renderer.domElement, 0, 0, W, H);

      scene.clear();
      motoInstance.dispose();

      const dataUrl = encodeThumbDataUrl(outCanvas, highRes);
      thumbCache.set(cacheKey, dataUrl);
      if (!highRes) {
        writePersistedThumb(cacheKey, dataUrl);
      }
      return dataUrl;
    } finally {
      pendingMap.delete(cacheKey);
    }
  });

  pendingMap.set(cacheKey, job);
  return job;
}

/**
 * Renderiza retrato de perfil diretamente do modelo 3D real do personagem (Piloto Motoboy),
 * centralizado no busto/rosto com iluminação de estúdio.
 */
export function getOrRenderMotoboy3DPortrait(
  motoboyId: MotoboyCharacterId,
  options?: { highRes?: boolean }
): Promise<string> {
  const highRes = Boolean(options?.highRes);
  const staticUrl = getStaticThumbUrl('motoboys', motoboyId, highRes);
  if (staticUrl) return Promise.resolve(staticUrl);
  const cacheKey = `motoboy_3d_front_v5_${motoboyId}_${highRes ? 'hd' : 'card'}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return Promise.resolve(persisted);
    }
  }

  const pending = pendingMap.get(cacheKey);
  if (pending) return pending;

  const job = enqueueRenderTask(async () => {
    const existing = thumbCache.get(cacheKey);
    if (existing) return existing;

    const W = highRes ? 560 : 240;
    const H = highRes ? 560 : 240;
    const { renderer, envTex } = getSharedOffscreenRenderer(W, H);

    const scene = new THREE.Scene();
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(26, W / H, 0.1, 30);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x334155, 1.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.35);
    keyLight.position.set(2.8, 4.2, 4.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 1.25);
    fillLight.position.set(-3.0, 2.5, 3.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 1.35);
    rimLight.position.set(0, 3.8, -3.5);
    scene.add(rimLight);

    const instance = await createMotoboyInstance(motoboyId, {
      targetHeight: 1.58,
    });

    instance.update(0.15);
    // Personagem virado de frente/3/4 suave para a câmera
    instance.root.rotation.set(0, 0.16, 0);
    scene.add(instance.root);
    instance.root.updateMatrixWorld(true);

    const bodyNode = instance.root.children[0] ?? instance.root;
    const box = new THREE.Box3().setFromObject(bodyNode);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    instance.root.position.x -= center.x;
    instance.root.position.z -= center.z;
    instance.root.position.y -= box.min.y;

    // Enquadramento de retrato completo (cabeça inteira, ombros e jaqueta com folga natural)
    const bodyH = Math.min(1.62, Math.max(1.35, size.y));
    const bustTargetY = bodyH * 0.72;
    const camY = bodyH * 0.76;
    const camDist = Math.max(1.24, bodyH * 0.86);
    camera.position.set(0, camY, camDist);
    camera.lookAt(0, bustTargetY, 0);

    await compileAndRenderOffscreenAsync(renderer, scene, camera);

    const { canvas: outCanvas, ctx } = getScratchCanvasPair('out', W, H);

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.5, W * 0.62);
    bgGrad.addColorStop(0, '#452715');
    bgGrad.addColorStop(0.6, '#23140b');
    bgGrad.addColorStop(1, '#120a06');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Contorno suave proporcional na silhueta do retrato 3D
    composeSilhouetteOutline(ctx, renderer.domElement, W, H, '#080503', 1.8 * (W / 240));

    scene.clear();
    instance.dispose();

    const dataUrl = encodeThumbDataUrl(outCanvas, highRes);
    thumbCache.set(cacheKey, dataUrl);
    if (!highRes) {
      writePersistedThumb(cacheKey, dataUrl);
    }
    pendingMap.delete(cacheKey);
    return dataUrl;
  });

  pendingMap.set(cacheKey, job);
  return job;
}

/**
 * Renderiza retrato de perfil diretamente do modelo 3D real de cada cachorro Caramelo,
 * preservando todos os detalhes originais e adicionando um contorno preto bem definido ao redor da silhueta.
 */
export function getOrRenderCaramelo3DPortrait(
  carameloId: string,
  options?: { highRes?: boolean }
): Promise<string> {
  const highRes = Boolean(options?.highRes);
  const staticUrl = getStaticThumbUrl('caramelos', carameloId, highRes);
  if (staticUrl) return Promise.resolve(staticUrl);
  const cacheKey = `caramelo_3d_front_v21_${carameloId}_${highRes ? 'hd' : 'card'}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  if (!highRes) {
    const persisted = readPersistedThumb(cacheKey);
    if (persisted) {
      thumbCache.set(cacheKey, persisted);
      return Promise.resolve(persisted);
    }
  }

  const pending = pendingMap.get(cacheKey);
  if (pending) return pending;

  const job = enqueueRenderTask(async () => {
    const existing = thumbCache.get(cacheKey);
    if (existing) return existing;

    const W = highRes ? 600 : 260;
    const H = highRes ? 600 : 260;
    const { renderer, envTex } = getSharedOffscreenRenderer(W, H);

    const scene = new THREE.Scene();
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 30);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x3f6212, 1.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.45);
    keyLight.position.set(3.2, 4.5, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfef08a, 1.25);
    fillLight.position.set(-3.2, 2.4, 3.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfbbf24, 1.45);
    rimLight.position.set(-2.0, 3.8, -3.5);
    scene.add(rimLight);

    const instance = await createCarameloInstance(carameloId, {
      targetHeight: 0.94,
      castShadow: false,
      receiveShadow: false,
    });

    // Rotação frontal 3/4 (Math.PI compensa o orientationPivot de -Z para que o cachorro fique SEMPRE de frente para a câmera!)
    if (isDiaboCarameloId(carameloId)) {
      for (let t = 0; t < 4; t++) {
        instance.update(0.09, 0, 0, 0, false);
      }
    } else {
      instance.update(0.18, 0, 0, 0, false);
    }
    instance.root.rotation.set(0, Math.PI - 0.38, 0);
    scene.add(instance.root);
    instance.root.updateMatrixWorld(true);

    // Calcula o bounding box exclusivamente da malha do corpo do cachorro (ignorando VFX invisíveis de mordida/fogo e drones externos)
    const bodyMeshRoot = instance.root.getObjectByName(`CarameloMesh_${carameloId}`) || instance.root;
    const box = new THREE.Box3().setFromObject(bodyMeshRoot);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    instance.root.position.x -= center.x;
    instance.root.position.z -= center.z;
    instance.root.position.y -= box.min.y;

    const clampedH = Math.min(1.08, Math.max(0.82, size.y));
    const focusY = clampedH * 0.50;
    const maxSpan = Math.max(Math.min(1.18, size.x), clampedH, Math.min(1.18, size.z), 0.84);
    const camDist = maxSpan * 1.78;
    camera.position.set(0, clampedH * 0.58, camDist);
    camera.lookAt(0, focusY, 0);

    await compileAndRenderOffscreenAsync(renderer, scene, camera);

    const { canvas: outCanvas, ctx } = getScratchCanvasPair('out', W, H);
    ctx.clearRect(0, 0, W, H);

    // Fundo transparente para integrar perfeitamente às auras douradas/lendárias da Loja e Home, mantendo contorno preto definido na silhueta 3D
    composeSilhouetteOutline(ctx, renderer.domElement, W, H, '#040201', 3.0 * (W / 260));

    scene.clear();
    instance.dispose();

    const dataUrl = encodeThumbDataUrl(outCanvas, highRes);
    thumbCache.set(cacheKey, dataUrl);
    if (!highRes) {
      writePersistedThumb(cacheKey, dataUrl);
    }
    pendingMap.delete(cacheKey);
    return dataUrl;
  });

  pendingMap.set(cacheKey, job);
  return job;
}

/**
 * Renderiza uma captura real 3D da gameplay de cada cenário usando os construtores,
 * materiais, iluminação, construções e vegetação autênticos do jogo.
 */
export function getOrRenderMapGameplayCapture(
  mapKey: string,
  options?: { highRes?: boolean }
): Promise<string> {
  // Capas ilustradas oficiais em alta qualidade (Nano Banana)
  if (mapKey === 'favela') {
    return Promise.resolve('/images/maps/capa_favela.jpg');
  }
  if (mapKey === 'praia') {
    return Promise.resolve('/images/maps/capa_praia.jpg');
  }
  if (mapKey === 'inferno') {
    return Promise.resolve('/images/maps/capa_inferno.jpg');
  }

  const highRes = Boolean(options?.highRes);
  const cacheKey = `map_capture_3d_v5_${mapKey}_${highRes ? 'hd' : 'card'}`;
  const cached = thumbCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const pending = pendingMap.get(cacheKey);
  if (pending) return pending;

  const job = enqueueRenderTask(async () => {
    const existing = thumbCache.get(cacheKey);
    if (existing) return existing;

    const W = highRes ? 960 : 480;
    const H = highRes ? 540 : 270;
    const { renderer, envTex } = getSharedOffscreenRenderer(W, H);

    const scene = new THREE.Scene();
    scene.environment = envTex;
    const localGeosToDispose: THREE.BufferGeometry[] = [];
    const localMatsToDispose: THREE.Material[] = [];

    const isInfernoScene = mapKey === 'inferno';
    const isPraiaScene =
      mapKey === 'praia' || mapKey === 'pelourinho' || mapKey === 'ponte_rio';
    const skyPreset =
      isInfernoScene
        ? 'sunset_dramatic'
        : mapKey === 'centro_sp' || mapKey === 'curitiba'
        ? 'violet_dusk'
        : mapKey === 'sertanejo' || mapKey === 'pantanal' || mapKey === 'brasilia'
        ? 'sunset_dramatic'
        : 'tropical_morning';

    const fogHex =
      isInfernoScene
        ? '#260606'
        : skyPreset === 'violet_dusk'
        ? '#1E293B'
        : skyPreset === 'sunset_dramatic'
        ? '#F79E6B'
        : isPraiaScene
        ? '#BAE6FD'
        : '#D8F3DC';
    const fogColor = new THREE.Color(fogHex);
    scene.background = fogColor;
    scene.fog = new THREE.Fog(fogColor, isInfernoScene ? 34 : 58, isInfernoScene ? 185 : 240);

    const camera = new THREE.PerspectiveCamera(54, W / H, 0.35, 290);
    if (mapKey === 'praia') {
      camera.position.set(1.5, 3.45, 5.2);
      camera.lookAt(2.2, 1.55, -36);
    } else if (isInfernoScene) {
      camera.position.set(1.15, 2.95, 5.4);
      camera.lookAt(0, 2.0, -38);
    } else if (mapKey === 'favela') {
      camera.position.set(1.35, 2.8, 5.1);
      camera.lookAt(-0.1, 1.9, -34);
    } else {
      const seedIdx = mapKey.charCodeAt(0) % 5;
      camera.position.set((seedIdx - 2) * 0.85 + 0.9, 3.0 + (seedIdx % 2) * 0.5, 5.4);
      camera.lookAt((seedIdx - 2) * 0.4, 1.9, -38);
    }

    const hemi = new THREE.HemisphereLight(
      isInfernoScene ? 0xff5a1f : skyPreset === 'violet_dusk' ? 0x7dd3fc : 0xfff8e6,
      isInfernoScene ? 0x260404 : 0x4d7c0f,
      isInfernoScene ? 1.65 : 1.38,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      isInfernoScene ? 0xff7b2e : skyPreset === 'sunset_dramatic' ? 0xffedd5 : 0xfff6d8,
      isInfernoScene ? 2.45 : 2.1,
    );
    sun.position.set(-18, 56, -48);
    scene.add(sun);

    const skyTex = isInfernoScene
      ? createInfernoCavernSkyTexture()
      : createPainterlySkyTexture(skyPreset);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    const skyGeo = new THREE.SphereGeometry(245, 20, 14);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.position.set(0, -10, -45);
    scene.add(skyDome);

    if (!isInfernoScene) {
      const horizonSun = buildRealisticHorizonSun(isPraiaScene);
      horizonSun.group.position.set(isPraiaScene ? 28 : 22, isPraiaScene ? 34 : 38, -145);
      horizonSun.group.scale.setScalar(1.35);
      scene.add(horizonSun.group);

      const clouds = buildPerspectiveSkyClouds(4);
      clouds.group.position.y += 2;
      clouds.update(0.016, 2.4, 0, false, 0.15, 0);
      scene.add(clouds.group);
    }

    const roadTex = isInfernoScene
      ? createInfernoRoadTexture(4)
      : createStreetRoadTexture(4);
    roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 16);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      color: 0xffffff,
      emissive: isInfernoScene ? new THREE.Color(0x4a0b04) : new THREE.Color(0x000000),
      roughness: isInfernoScene ? 0.8 : 0.76,
      metalness: 0.06,
    });
    const roadGeo = new THREE.PlaneGeometry(11.6, 150);
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, -65);
    scene.add(roadMesh);

    const sidewalkTex = isInfernoScene
      ? createInfernoCrackedSidewalkTexture(4)
      : createSidewalkTexture(4);
    sidewalkTex.wrapS = sidewalkTex.wrapT = THREE.RepeatWrapping;
    sidewalkTex.repeat.set(2.5, 16);
    const swMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      color: 0xffffff,
      roughness: 0.84,
    });

    if (isInfernoScene) {
      const ceilingMountains = buildInfernoUpsideDownCeilingMountains();
      ceilingMountains.update(1.4);
      scene.add(ceilingMountains.group);

      const volcanoes = buildInfernoFlankingVolcanoes();
      volcanoes.update(1.4);
      scene.add(volcanoes.group);

      const exitPortal = buildInfernoHorizonExitPortal();
      exitPortal.update(2.2);
      exitPortal.group.position.z = -92;
      scene.add(exitPortal.group);

      const creatures = buildInfernoFlyingCreatures();
      creatures.update(1.8);
      scene.add(creatures.group);

      // Meteoros flamejantes cruzando o céu apocalíptico do Hardcore
      const meteorCoreGeo = new THREE.DodecahedronGeometry(0.9, 0);
      const meteorTailGeo = new THREE.ConeGeometry(0.85, 6.2, 8);
      const meteorCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
      const meteorTailMat = new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.86,
      });
      localGeosToDispose.push(meteorCoreGeo, meteorTailGeo);
      localMatsToDispose.push(meteorCoreMat, meteorTailMat);

      const meteorSpots: Array<[number, number, number, number]> = [
        [-11, 14, -36, 1.05],
        [9.5, 15.5, -46, 0.92],
        [-5.5, 19, -62, 1.3],
        [14, 11.5, -28, 0.78],
        [3.2, 17, -76, 1.2],
      ];
      for (const [mx, my, mz, mScale] of meteorSpots) {
        const mGrp = new THREE.Group();
        mGrp.position.set(mx, my, mz);
        mGrp.scale.setScalar(mScale);
        mGrp.rotation.set(0.35, 0, -0.58);
        const core = new THREE.Mesh(meteorCoreGeo, meteorCoreMat);
        const tail = new THREE.Mesh(meteorTailGeo, meteorTailMat);
        tail.position.set(0, 3.0, 0);
        mGrp.add(core, tail);
        scene.add(mGrp);
      }
    } else {
      const corcovado = buildCorcovadoAndCristoRedentor();
      corcovado.scale.setScalar(1.42);
      corcovado.position.set(-18, isPraiaScene ? 3.6 : 1.8, -172);
      corcovado.rotation.y = 0.14;
      scene.add(corcovado);

      const skyline = isPraiaScene
        ? buildCoastalHorizonCitySkyline(4)
        : buildHorizonCitySkyline(4);
      scene.add(skyline.group);
    }

    let copaTex: THREE.CanvasTexture | null = null;
    if (isPraiaScene) {
      const leftSwGeo = new THREE.BoxGeometry(22, 0.22, 150);
      localGeosToDispose.push(leftSwGeo);
      const leftSw = new THREE.Mesh(leftSwGeo, swMat);
      leftSw.position.set(-17.15, 0.11, -65);
      scene.add(leftSw);

      copaTex = createCopacabanaWaveSidewalkTexture(4);
      const rightSwGeo = new THREE.BoxGeometry(3.85, 0.22, 150);
      const rightSwMat = new THREE.MeshStandardMaterial({ map: copaTex, roughness: 0.8 });
      localGeosToDispose.push(rightSwGeo);
      localMatsToDispose.push(rightSwMat);
      const rightSw = new THREE.Mesh(rightSwGeo, rightSwMat);
      rightSw.position.set(8.05, 0.11, -65);
      scene.add(rightSw);

      const beachAndOcean = buildBeachSandAndOceanBackdrop(4);
      beachAndOcean.update(1.4, 0);
      scene.add(beachAndOcean.group);

      for (let i = 0; i < 3; i++) {
        const z = -6 - i * 24;
        const lH = buildBrazilianHouse(HOUSE_VARIATIONS[(i * 3) % HOUSE_VARIATIONS.length], 'left', 4);
        lH.position.set(-14.6, 2.38, z);
        scene.add(lH);

        const lW = buildLeftCoastalRetainingWallSegment(i % 4, 4);
        lW.position.set(-8.65, 0.22, z);
        scene.add(lW);

        const rB = buildBeachfrontPropCluster(i % 6, 4);
        rB.position.set(0, 0, z);
        scene.add(rB);

        const palm = buildCoastalCoconutPalm(4);
        palm.position.set(6.9, 0.22, z - 8);
        scene.add(palm);

        const condo = buildCoastalCondominiumBuilding(i, 4);
        condo.position.set(-25.5, 2.2, z - 8);
        scene.add(condo);
      }
    } else if (isInfernoScene) {
      const swGeo = new THREE.BoxGeometry(22, 0.22, 150);
      localGeosToDispose.push(swGeo);
      for (const sideSign of [-1, 1]) {
        const sw = new THREE.Mesh(swGeo, swMat);
        sw.position.set(sideSign * 17.15, 0.11, -65);
        scene.add(sw);
      }

      for (let i = 0; i < 3; i++) {
        const z = -4 - i * 24;
        const lRuins = buildInfernoBurningRuinedHouseSlot(i * 2, 'left', 4);
        const rRuins = buildInfernoBurningRuinedHouseSlot(i * 2 + 1, 'right', 4);
        lRuins.position.set(-12.0, 0.22, z);
        rRuins.position.set(12.0, 0.22, z);
        scene.add(lRuins, rRuins);
      }

      const lavaCrackGeo = new THREE.PlaneGeometry(0.45, 14);
      const lavaCrackMat = new THREE.MeshBasicMaterial({ color: 0xff6b21 });
      localGeosToDispose.push(lavaCrackGeo);
      localMatsToDispose.push(lavaCrackMat);
      for (let i = 0; i < 6; i++) {
        const crack = new THREE.Mesh(lavaCrackGeo, lavaCrackMat);
        crack.rotation.x = -Math.PI / 2;
        crack.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
        crack.position.set((i % 2 === 0 ? -1 : 1) * 2.45, 0.03, -6 - i * 14);
        scene.add(crack);
      }
    } else {
      const swGeo = new THREE.BoxGeometry(22, 0.22, 150);
      localGeosToDispose.push(swGeo);
      for (const sideSign of [-1, 1]) {
        const sw = new THREE.Mesh(swGeo, swMat);
        sw.position.set(sideSign * 17.15, 0.11, -65);
        scene.add(sw);
      }

      const varOffset =
        mapKey === 'favela'
          ? 0
          : (mapKey.charCodeAt(0) + mapKey.charCodeAt(mapKey.length - 1)) % 12;

      for (let i = 0; i < 4; i++) {
        const z = -4 - i * 21;
        const leftSpec = HOUSE_VARIATIONS[(varOffset + i * 2) % HOUSE_VARIATIONS.length];
        const rightSpec = HOUSE_VARIATIONS[(varOffset + i * 2 + 1) % HOUSE_VARIATIONS.length];
        const lH = buildBrazilianHouse(leftSpec, 'left', 4);
        const rH = buildBrazilianHouse(rightSpec, 'right', 4);
        lH.position.set(-12.0, 0.22, z);
        rH.position.set(12.0, 0.22, z);
        scene.add(lH, rH);

        if (i < 2) {
          const lFav = buildHillsideFavelaCluster(i * 2 + varOffset, 'left', 4);
          const rFav = buildHillsideFavelaCluster(i * 2 + 1 + varOffset, 'right', 4);
          lFav.position.set(-15.2, 1.8, z - 6);
          rFav.position.set(15.2, 1.8, z - 6);
          scene.add(lFav, rFav);
        }

        const lPole = buildUtilityPoleWithWires('left', 21, i % 2 === 0, true);
        const rPole = buildUtilityPoleWithWires('right', 21, false, true);
        lPole.position.set(-6.45, 0.22, z);
        rPole.position.set(6.45, 0.22, z);
        scene.add(lPole, rPole);
      }

      // Colecionáveis dourados e ossinhos pela pista
      for (let c = 0; c < 3; c += 1) {
        const cash = buildCartoonCashStackMesh(50);
        cash.position.set(-2.4, 0.72, -9 - c * 6);
        scene.add(cash);

        const bone = buildCartoonWhiteBoneMesh();
        bone.root.position.set(2.3, 0.72, -10 - c * 6);
        scene.add(bone.root);
      }
    }

    // Personagens principais reais em cena de ação na pista da capa!
    let heroMoto: Awaited<ReturnType<typeof createMotoInstance>> | null = null;
    let heroDog: Awaited<ReturnType<typeof createCarameloInstance>> | null = null;
    try {
      heroMoto = await createMotoInstance('cg160_titan', {
        scale: 1.05,
        castShadow: false,
        receiveShadow: false,
        riderId: 'motoboy_1',
      });
      heroMoto.setPizzaBoxCount(3);
      heroMoto.root.position.set(-1.35, 0.02, -3.9);
      heroMoto.root.rotation.set(0.14, Math.PI - 0.24, 0.08);
      heroMoto.update(0.05, 18, -0.18, 0.16);
      scene.add(heroMoto.root);

      const dogSkin = isInfernoScene ? 'caramelo_diabo' : 'caramelo_default';
      heroDog = await createCarameloInstance(dogSkin, {
        targetHeight: isInfernoScene ? 1.18 : 0.96,
        castShadow: false,
        receiveShadow: false,
      });
      for (let step = 0; step < 3; step += 1) {
        heroDog.update(0.08, 16, 0, 0, false);
      }
      heroDog.root.position.set(1.55, 0.06, -2.5);
      heroDog.root.rotation.set(0.06, Math.PI + 0.18, 0);
      scene.add(heroDog.root);
    } catch {
      // Silencioso caso um modelo GLTF ainda esteja aquecendo
    }

    renderer.setClearColor(fogColor, 1);
    renderer.clear();
    renderer.render(scene, camera);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = W;
    outCanvas.height = H;
    const ctx = (outCanvas.getContext('2d', { willReadFrequently: true }) ?? outCanvas.getContext('2d'))!;
    ctx.drawImage(renderer.domElement, 0, 0, W, H);

    // Pós-processamento atmosférico cinematográfico (Lens Flare Solar na Favela/Praia / Brilho Infernal + Meteoros no Inferno)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (isInfernoScene) {
      const portalGlow = ctx.createRadialGradient(W * 0.5, H * 0.42, 4, W * 0.5, H * 0.42, W * 0.42);
      portalGlow.addColorStop(0, 'rgba(255, 225, 165, 0.48)');
      portalGlow.addColorStop(0.28, 'rgba(255, 80, 20, 0.34)');
      portalGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = portalGlow;
      ctx.fillRect(0, 0, W, H);
    } else {
      const sx = W * 0.67;
      const sy = H * 0.22;
      const sunGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, W * 0.36);
      sunGlow.addColorStop(0, 'rgba(255, 252, 220, 0.72)');
      sunGlow.addColorStop(0.2, 'rgba(253, 224, 71, 0.32)');
      sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, W, H);

      // Eixo suave de Lens Flare cinematográfico
      for (const ghost of [
        { t: 0.35, r: W * 0.035, color: 'rgba(253, 224, 71, 0.22)' },
        { t: 0.68, r: W * 0.055, color: 'rgba(56, 189, 248, 0.16)' },
        { t: 1.05, r: W * 0.04, color: 'rgba(244, 114, 182, 0.14)' },
      ]) {
        const gx = sx + (W * 0.5 - sx) * ghost.t;
        const gy = sy + (H * 0.52 - sy) * ghost.t;
        const fg = ctx.createRadialGradient(gx, gy, 1, gx, gy, ghost.r);
        fg.addColorStop(0, ghost.color);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(gx, gy, ghost.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    if (heroMoto) heroMoto.dispose();
    if (heroDog) heroDog.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    skyTex.dispose();
    roadGeo.dispose();
    roadMat.dispose();
    roadTex.dispose();
    swMat.dispose();
    sidewalkTex.dispose();
    if (copaTex) copaTex.dispose();
    for (const g of localGeosToDispose) g.dispose();
    for (const m of localMatsToDispose) m.dispose();
    scene.clear();

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.9);
    thumbCache.set(cacheKey, dataUrl);
    pendingMap.delete(cacheKey);
    return dataUrl;
  });

  pendingMap.set(cacheKey, job);
  return job;
}
