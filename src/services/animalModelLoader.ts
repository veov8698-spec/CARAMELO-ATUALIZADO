import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyWorldCurvatureToMaterial } from '../game/builders';
import { getBrasilToonGradientMap } from '../game/brasil/gfx';

export type AnimalModelKind = 'alligator' | 'buzzard' | 'parrot1' | 'parrot2' | 'lizard';

export interface AnimatedAnimalInstance {
  kind: AnimalModelKind;
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationClip>;
  currentAction: THREE.AnimationAction | null;
  /** Uniformes procedurais exclusivos do jacaré 3D (nado, bote, mordida) */
  gatorUniforms?: {
    uTime: { value: number };
    uSwim: { value: number };
    uBite: { value: number };
    uLunge: { value: number };
  };
  playClip: (nameHint: string, opts?: { loop?: THREE.AnimationActionLoopStyles; timeScale?: number; fade?: number }) => boolean;
  update: (dt: number) => void;
  dispose: () => void;
}

interface AnimalAssetSpec {
  url: string;
  format: 'glb' | 'fbx';
  diffuseUrl?: string;
  opacityUrl?: string;
  /** Comprimento/envergadura alvo normalizada em metros */
  targetExtent: number;
  /** Rotação extra de correção de orientação (para encarar -Z como frente padrão) */
  rotFix: [number, number, number];
  /** Espessura do contorno preto cartoon em fração do tamanho local */
  outlineThickness: number;
  doubleSide?: boolean;
  alphaTest?: number;
}

const ANIMAL_SPECS: Record<AnimalModelKind, AnimalAssetSpec> = {
  alligator: {
    url: '/models/animais/alligator/alligator.glb',
    format: 'glb',
    targetExtent: 4.8,
    rotFix: [0, Math.PI, 0], // focinho para -Z
    outlineThickness: 0.015,
    doubleSide: false,
  },
  buzzard: {
    url: '/models/animais/buzzard/Buzzard_1_0.fbx',
    format: 'fbx',
    diffuseUrl: '/models/animais/buzzard/CH_NPC_MOB_Buzzard_A01_MI_TOM_Diffuse.jpeg',
    opacityUrl: '/models/animais/buzzard/CH_NPC_MOB_Buzzard_A01_MI_TOM_Opacity.jpeg',
    targetExtent: 2.35,
    rotFix: [0, Math.PI, 0],
    outlineThickness: 0.013,
    doubleSide: true,
    alphaTest: 0.42,
  },
  parrot1: {
    url: '/models/animais/parrot1/Parrot_1_0.fbx',
    format: 'fbx',
    diffuseUrl: '/models/animais/parrot1/CH_NPC_MOB_GParrot_A01_MI_ATR_Diffuse.jpeg',
    opacityUrl: '/models/animais/parrot1/CH_NPC_MOB_GParrot_A01_MI_ATR_Opacity.jpeg',
    targetExtent: 1.55,
    rotFix: [0, Math.PI, 0],
    outlineThickness: 0.014,
    doubleSide: true,
    alphaTest: 0.42,
  },
  parrot2: {
    url: '/models/animais/parrot2/Parrot-2_1_0.fbx',
    format: 'fbx',
    diffuseUrl: '/models/animais/parrot2/material_2_Diffuse.jpeg',
    opacityUrl: '/models/animais/parrot2/material_2_Opacity.jpeg',
    targetExtent: 1.5,
    rotFix: [0, Math.PI, 0],
    outlineThickness: 0.014,
    doubleSide: true,
    alphaTest: 0.42,
  },
  lizard: {
    url: '/models/animais/lizard/tuatara.fbx',
    format: 'fbx',
    diffuseUrl: '/models/animais/lizard/tuatara.png',
    targetExtent: 0.56,
    rotFix: [0, 0, 0],
    outlineThickness: 0.018,
    doubleSide: false,
  },
};

interface CachedAnimalTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  diffuseTex: THREE.Texture | null;
  opacityTex: THREE.Texture | null;
  normScale: number;
  centerOffset: THREE.Vector3;
  minY: number;
}

const templateCache = new Map<AnimalModelKind, Promise<CachedAnimalTemplate | null>>();
const smoothAttrPrepared = new WeakSet<THREE.BufferGeometry>();

const canLoadInBrowser = (): boolean =>
  typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch !== 'undefined';

function prepareSmoothOutlineNormal(geo: THREE.BufferGeometry): void {
  if (smoothAttrPrepared.has(geo)) return;
  const pos = geo.getAttribute('position');
  if (!pos) return;
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const norm = geo.getAttribute('normal');
  if (!norm) return;

  const accum = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
    const prev = accum.get(k);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    if (prev) {
      prev[0] += nx;
      prev[1] += ny;
      prev[2] += nz;
    } else {
      accum.set(k, [nx, ny, nz]);
    }
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
    const sum = accum.get(k)!;
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    out[i * 3] = sum[0] / len;
    out[i * 3 + 1] = sum[1] / len;
    out[i * 3 + 2] = sum[2] / len;
  }
  geo.setAttribute('aAnimalOutlineN', new THREE.BufferAttribute(out, 3));
  smoothAttrPrepared.add(geo);
}

function loadTextureSafe(url: string, isSRGB: boolean): Promise<THREE.Texture | null> {
  return new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
}

function loadAnimalTemplate(kind: AnimalModelKind): Promise<CachedAnimalTemplate | null> {
  if (!canLoadInBrowser()) return Promise.resolve(null);
  const existing = templateCache.get(kind);
  if (existing) return existing;

  const spec = ANIMAL_SPECS[kind];
  const prom = (async (): Promise<CachedAnimalTemplate | null> => {
    try {
      const [diffuseTex, opacityTex] = await Promise.all([
        spec.diffuseUrl ? loadTextureSafe(spec.diffuseUrl, true) : Promise.resolve(null),
        spec.opacityUrl ? loadTextureSafe(spec.opacityUrl, false) : Promise.resolve(null),
      ]);

      let rootObj: THREE.Object3D;
      let clips: THREE.AnimationClip[] = [];

      if (spec.format === 'glb') {
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(spec.url);
        rootObj = gltf.scene;
        clips = gltf.animations || [];
      } else {
        const loader = new FBXLoader();
        const fbx = await loader.loadAsync(spec.url);
        rootObj = fbx;
        clips = fbx.animations || [];
      }

      // Aplica primeiro frame de pose limpa (se existir) para medir bounds com precisão
      rootObj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(rootObj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const normScale = spec.targetExtent / maxDim;

      rootObj.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.geometry) {
          prepareSmoothOutlineNormal(obj.geometry);
        }
      });

      return {
        scene: rootObj,
        clips,
        diffuseTex,
        opacityTex,
        normScale,
        centerOffset: center,
        minY: box.min.y,
      };
    } catch (err) {
      console.warn(`[animalModelLoader] Falha ao carregar ${kind}:`, err);
      return null;
    }
  })();

  templateCache.set(kind, prom);
  return prom;
}

/** Pré-carrega em segundo plano os modelos 3D necessários para o mapa ativo. */
export function preloadAnimalsForMap(mapId: string): void {
  if (!canLoadInBrowser()) return;
  if (mapId === 'amazonia') {
    void loadAnimalTemplate('alligator');
    void loadAnimalTemplate('parrot1');
    void loadAnimalTemplate('parrot2');
    void loadAnimalTemplate('lizard');
  } else if (mapId === 'sertao') {
    void loadAnimalTemplate('buzzard');
  } else if (mapId === 'pantanal') {
    void loadAnimalTemplate('alligator');
    void loadAnimalTemplate('parrot1');
  } else if (mapId === 'praia' || mapId === 'floripa') {
    void loadAnimalTemplate('parrot1');
    void loadAnimalTemplate('parrot2');
  }
}

function injectGatorAnimShader(
  mat: THREE.Material,
  uniforms: NonNullable<AnimatedAnimalInstance['gatorUniforms']>,
  zMin: number,
  zMax: number,
  yMin: number,
  yMax: number,
): void {
  const prevCompile = mat.onBeforeCompile;
  const prevCacheKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() : 'std'}_gatorAnim`;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uGatorTime = uniforms.uTime;
    shader.uniforms.uGatorSwim = uniforms.uSwim;
    shader.uniforms.uGatorBite = uniforms.uBite;
    shader.uniforms.uGatorLunge = uniforms.uLunge;
    const zSpan = Math.max(0.01, zMax - zMin);
    const ySpan = Math.max(0.01, yMax - yMin);
    shader.vertexShader =
      `uniform float uGatorTime;\nuniform float uGatorSwim;\nuniform float uGatorBite;\nuniform float uGatorLunge;\n` +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float gNormZ = clamp((transformed.z - (${zMin.toFixed(3)})) / (${zSpan.toFixed(3)}), 0.0, 1.0);
        float gNormY = clamp((transformed.y - (${yMin.toFixed(3)})) / (${ySpan.toFixed(3)}), 0.0, 1.0);
        // Onda S orgânica ao longo da cauda e tronco (cauda em gNormZ baixo ou alto conforme eixo)
        float tailMask = smoothstep(0.35, 1.0, 1.0 - gNormZ);
        float swimWave = sin(uGatorTime * 5.6 - gNormZ * 5.2) * (0.045 + 0.095 * tailMask) * (${zSpan.toFixed(3)}) * uGatorSwim;
        transformed.x += swimWave;
        // Abertura de mandíbula/cabeça e impulso de bote no focinho (gNormZ > 0.68)
        float headMask = smoothstep(0.66, 0.96, gNormZ);
        float upperJaw = smoothstep(0.42, 0.72, gNormY);
        float lowerJaw = 1.0 - upperJaw;
        transformed.y += headMask * upperJaw * uGatorBite * (${ySpan.toFixed(3)}) * 0.42;
        transformed.y -= headMask * lowerJaw * uGatorBite * (${ySpan.toFixed(3)}) * 0.24;
        transformed.z += headMask * uGatorLunge * (${zSpan.toFixed(3)}) * 0.08;
      }`,
    );
  };
  mat.needsUpdate = true;
}

function createAnimalOutlineMaterial(
  extrudeLocal: number,
  curved: boolean,
  alphaMap: THREE.Texture | null,
  alphaTest: number,
  gatorAnim?: {
    uniforms: NonNullable<AnimatedAnimalInstance['gatorUniforms']>;
    zMin: number;
    zMax: number;
    yMin: number;
    yMax: number;
  },
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0b0a0e,
    side: THREE.BackSide,
    alphaMap: alphaMap ?? undefined,
    alphaTest: alphaMap ? alphaTest : 0,
  });
  mat.userData.skipColorGrade = true;
  if (curved) applyWorldCurvatureToMaterial(mat);
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  const extStr = extrudeLocal.toFixed(4);
  mat.customProgramCacheKey = () =>
    `${prevKey ? prevKey() : 'b'}_anmOut_${extStr}_${gatorAnim ? 'g' : 'n'}`;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    if (gatorAnim) {
      shader.uniforms.uGatorTime = gatorAnim.uniforms.uTime;
      shader.uniforms.uGatorSwim = gatorAnim.uniforms.uSwim;
      shader.uniforms.uGatorBite = gatorAnim.uniforms.uBite;
      shader.uniforms.uGatorLunge = gatorAnim.uniforms.uLunge;
      shader.vertexShader =
        `uniform float uGatorTime;\nuniform float uGatorSwim;\nuniform float uGatorBite;\nuniform float uGatorLunge;\n` +
        shader.vertexShader;
    }
    shader.vertexShader = `attribute vec3 aAnimalOutlineN;\n` + shader.vertexShader;
    const gatorChunk = gatorAnim
      ? `{
          float gNormZ = clamp((transformed.z - (${gatorAnim.zMin.toFixed(3)})) / (${Math.max(0.01, gatorAnim.zMax - gatorAnim.zMin).toFixed(3)}), 0.0, 1.0);
          float gNormY = clamp((transformed.y - (${gatorAnim.yMin.toFixed(3)})) / (${Math.max(0.01, gatorAnim.yMax - gatorAnim.yMin).toFixed(3)}), 0.0, 1.0);
          float tailMask = smoothstep(0.35, 1.0, 1.0 - gNormZ);
          transformed.x += sin(uGatorTime * 5.6 - gNormZ * 5.2) * (0.045 + 0.095 * tailMask) * (${Math.max(0.01, gatorAnim.zMax - gatorAnim.zMin).toFixed(3)}) * uGatorSwim;
          float headMask = smoothstep(0.66, 0.96, gNormZ);
          float upperJaw = smoothstep(0.42, 0.72, gNormY);
          transformed.y += headMask * upperJaw * uGatorBite * (${Math.max(0.01, gatorAnim.yMax - gatorAnim.yMin).toFixed(3)}) * 0.42;
          transformed.y -= headMask * (1.0 - upperJaw) * uGatorBite * (${Math.max(0.01, gatorAnim.yMax - gatorAnim.yMin).toFixed(3)}) * 0.24;
          transformed.z += headMask * uGatorLunge * (${Math.max(0.01, gatorAnim.zMax - gatorAnim.zMin).toFixed(3)}) * 0.08;
        }`
      : '';
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      ${gatorChunk}
      {
        vec3 safeN = length(aAnimalOutlineN) > 0.001 ? normalize(aAnimalOutlineN) : normalize(objectNormal);
        transformed += safeN * (${extStr});
      }`,
    );
  };
  mat.needsUpdate = true;
  return mat;
}

/**
 * Instancia um animal 3D com estilo cartoon (MeshToonMaterial) + contorno preto BackSide
 * (suporta SkinnedMesh via SkeletonUtils.clone e curvatura de horizonte do mundo).
 */
export async function createAnimatedAnimal(
  kind: AnimalModelKind,
  opts?: { curved?: boolean; scale?: number },
): Promise<AnimatedAnimalInstance | null> {
  const tpl = await loadAnimalTemplate(kind);
  if (!tpl) return null;

  const spec = ANIMAL_SPECS[kind];
  const curved = opts?.curved !== false;
  const userScale = opts?.scale ?? 1.0;
  const grad = getBrasilToonGradientMap();

  const cloned = SkeletonUtils.clone(tpl.scene);
  const pivot = new THREE.Group();
  const root = new THREE.Group();
  root.name = `animal3d_${kind}`;

  // Centraliza e normaliza escala do modelo para o tamanho físico do mundo
  cloned.scale.setScalar(tpl.normScale * userScale);
  cloned.position.set(
    -tpl.centerOffset.x * tpl.normScale * userScale,
    -tpl.minY * tpl.normScale * userScale,
    -tpl.centerOffset.z * tpl.normScale * userScale,
  );
  pivot.add(cloned);
  pivot.rotation.set(spec.rotFix[0], spec.rotFix[1], spec.rotFix[2]);
  root.add(pivot);

  const gatorUniforms =
    kind === 'alligator'
      ? {
          uTime: { value: 0 },
          uSwim: { value: 1.0 },
          uBite: { value: 0.0 },
          uLunge: { value: 0.0 },
        }
      : undefined;

  const createdMaterials: THREE.Material[] = [];
  const outlineAttachments: Array<{ parent: THREE.Object3D; mesh: THREE.Mesh }> = [];

  cloned.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.isOutlineMesh) return;
    obj.castShadow = curved;
    obj.receiveShadow = curved;
    obj.frustumCulled = false;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const firstSrc = srcMats[0] as THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | undefined;
    const diffuseMap = tpl.diffuseTex ?? firstSrc?.map ?? null;
    if (diffuseMap) diffuseMap.colorSpace = THREE.SRGBColorSpace;
    const alphaMap = tpl.opacityTex ?? firstSrc?.alphaMap ?? null;

    const toonMat = new THREE.MeshToonMaterial({
      color: diffuseMap ? 0xffffff : firstSrc?.color ? firstSrc.color.clone() : new THREE.Color(0x558844),
      map: diffuseMap,
      alphaMap: alphaMap ?? undefined,
      alphaTest: alphaMap ? (spec.alphaTest ?? 0.4) : 0,
      gradientMap: grad,
      side: spec.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (curved) applyWorldCurvatureToMaterial(toonMat);

    // Calcula extensão local da geometria para espessura consistente do contorno preto
    const geo = obj.geometry as THREE.BufferGeometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const gSize = new THREE.Vector3();
    bb.getSize(gSize);
    const maxLocal = Math.max(gSize.x, gSize.y, gSize.z, 0.01);
    const localExtrude = maxLocal * spec.outlineThickness;

    const gatorAnimCfg = gatorUniforms
      ? { uniforms: gatorUniforms, zMin: bb.min.z, zMax: bb.max.z, yMin: bb.min.y, yMax: bb.max.y }
      : undefined;
    if (gatorAnimCfg) {
      injectGatorAnimShader(toonMat, gatorAnimCfg.uniforms, gatorAnimCfg.zMin, gatorAnimCfg.zMax, gatorAnimCfg.yMin, gatorAnimCfg.yMax);
    }

    obj.material = toonMat;
    createdMaterials.push(toonMat);

    // Contorno preto BackSide (SkinnedMesh compartilha exatamente o mesmo skeleton!)
    const outMat = createAnimalOutlineMaterial(localExtrude, curved, alphaMap, spec.alphaTest ?? 0.4, gatorAnimCfg);
    createdMaterials.push(outMat);

    let outMesh: THREE.Mesh;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const srcSkinned = obj as THREE.SkinnedMesh;
      const skOut = new THREE.SkinnedMesh(geo, outMat);
      skOut.bind(srcSkinned.skeleton, srcSkinned.bindMatrix);
      skOut.frustumCulled = false;
      outMesh = skOut;
    } else {
      outMesh = new THREE.Mesh(geo, outMat);
      outMesh.frustumCulled = false;
    }
    outMesh.position.copy(obj.position);
    outMesh.quaternion.copy(obj.quaternion);
    outMesh.scale.copy(obj.scale);
    outMesh.castShadow = false;
    outMesh.receiveShadow = false;
    outMesh.userData.isOutlineMesh = true;
    if (obj.parent) outlineAttachments.push({ parent: obj.parent, mesh: outMesh });
  });

  for (const att of outlineAttachments) {
    att.parent.add(att.mesh);
  }

  const clips = new Map<string, THREE.AnimationClip>();
  for (const c of tpl.clips) clips.set(c.name, c);
  const mixer = tpl.clips.length > 0 ? new THREE.AnimationMixer(cloned) : null;

  let currentAction: THREE.AnimationAction | null = null;
  const playClip: AnimatedAnimalInstance['playClip'] = (nameHint, playOpts) => {
    if (!mixer || clips.size === 0) return false;
    const lower = nameHint.toLowerCase();
    let found: THREE.AnimationClip | undefined;
    for (const [k, v] of clips) {
      if (k.toLowerCase() === lower) {
        found = v;
        break;
      }
    }
    if (!found) {
      for (const [k, v] of clips) {
        if (k.toLowerCase().includes(lower)) {
          found = v;
          break;
        }
      }
    }
    if (!found) return false;
    const next = mixer.clipAction(found);
    next.setLoop(playOpts?.loop ?? THREE.LoopRepeat, Infinity);
    next.timeScale = playOpts?.timeScale ?? 1.0;
    if (currentAction && currentAction !== next) {
      next.reset();
      next.play();
      currentAction.crossFadeTo(next, playOpts?.fade ?? 0.22, false);
    } else if (!currentAction) {
      next.reset().play();
    }
    currentAction = next;
    return true;
  };

  // Inicia clip padrão apropriado por espécie
  if (kind === 'buzzard') playClip('flyloop') || playClip('soaring');
  else if (kind === 'parrot1') playClip('fly') || playClip('circlefly');
  else if (kind === 'parrot2') playClip('idle') || playClip('land');
  else if (kind === 'lizard') playClip('walk') || playClip('idle');

  const inst: AnimatedAnimalInstance = {
    kind,
    root,
    mixer,
    clips,
    get currentAction() {
      return currentAction;
    },
    set currentAction(v) {
      currentAction = v;
    },
    gatorUniforms,
    playClip,
    update: (dt: number) => {
      if (mixer) mixer.update(dt);
      if (gatorUniforms) gatorUniforms.uTime.value += dt;
    },
    dispose: () => {
      mixer?.stopAllAction();
      createdMaterials.forEach((m) => m.dispose());
    },
  };

  return inst;
}
