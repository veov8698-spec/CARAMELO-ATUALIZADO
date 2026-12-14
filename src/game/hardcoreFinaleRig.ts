import * as THREE from 'three';
import { buildLiberatedSoulAscensionRig, type LiberatedSoulAscensionRig } from './builders';

export interface MeteorStepFeedback {
  shakeX: number;
  shakeY: number;
  shakeRoll: number;
  flashIntensity: number;
  flashPos: THREE.Vector3;
}

export interface HardcoreEndingFinaleRig {
  root: THREE.Group;
  exitLightGroup: THREE.Group;
  portalClosingGroup: THREE.Group;
  soulsGroup: THREE.Group;
  meteorsGroup: THREE.Group;
  cristoBacklightGroup: THREE.Group;
  bokehMotesGroup: THREE.Group;
  landingDustGroup: THREE.Group;
  reset: () => void;
  updateMeteors: (
    actClock: number,
    active: boolean,
    dt?: number,
    onImpact?: (wx: number, wy: number, wz: number, isHouse: boolean) => void,
  ) => MeteorStepFeedback;
  updateGameplayMeteors: (
    elapsed: number,
    dt: number,
    playerZ: number,
    active: boolean,
    onSideImpact?: (wx: number, wy: number, wz: number, strength: number) => void,
  ) => MeteorStepFeedback;
  updateStatueDestructionMeteors: (
    actClock: number,
    active: boolean,
    dt: number,
    leftSummit: THREE.Vector3,
    rightSummit: THREE.Vector3,
    onSummitImpact?: (side: 'left' | 'right' | 'flank', wx: number, wy: number, wz: number) => void,
  ) => MeteorStepFeedback;
  updateBackdropDestructionMeteors: (
    actClock: number,
    active: boolean,
    dt?: number,
    onImpact?: (wx: number, wy: number, wz: number, isHouse: boolean) => void,
    statueTargets?: [THREE.Vector3, THREE.Vector3] | null,
  ) => MeteorStepFeedback;
  updateExitLight: (elapsed: number, active: boolean, zPos: number, flashMix: number) => void;
  updateExitLightAt: (
    elapsed: number,
    active: boolean,
    posX: number,
    posY: number,
    posZ: number,
    openScale01: number,
    flashMix: number,
    lookAtPos?: THREE.Vector3 | null,
    showBeam?: boolean,
    groundY?: number | null,
  ) => void;
  updateCristoBacklight: (
    elapsed: number,
    active: boolean,
    intensityMix: number,
    cristoWorldPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
  ) => void;
  updateHeavenSouls: (
    mode: 'hidden' | 'heaven_ascend' | 'portal_escape' | 'beach_portal_ascend',
    modeClock: number,
    elapsed: number,
    anchorZ: number,
    portalOrigin?: { x: number; y: number; z: number } | null,
    cameraPos?: THREE.Vector3 | null,
  ) => void;
  updateBokehMotes: (
    elapsed: number,
    active: boolean,
    mix: number,
    cameraPos: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
  ) => void;
  updateClosingPortal: (
    elapsed: number,
    active: boolean,
    openMix: number,
    posX: number,
    posY: number,
    posZ: number,
  ) => void;
  updateLandingDust: (
    impactClock: number,
    active: boolean,
    posX: number,
    posY: number,
    posZ: number,
  ) => void;
  getWarmupTextures: () => THREE.Texture[];
  prepareForShaderWarmup: () => () => void;
  dispose: () => void;
}

interface InfernalMeteorSlot {
  group: THREE.Group;
  rockMesh: THREE.Mesh;
  magmaCore: THREE.Mesh;
  trailA: THREE.Mesh;
  trailB: THREE.Mesh;
  trailUniforms: {
    uTime: { value: number };
    uOpacity: { value: number };
    uSeed: { value: number };
  };
  heatRingMesh: THREE.Mesh;
  heatMat: THREE.MeshBasicMaterial;
  impactRingMesh: THREE.Mesh;
  impactRingMat: THREE.MeshBasicMaterial;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  delay: number;
  duration: number;
  scale: number;
  isHouse: boolean;
  isSkyOnly: boolean;
  impacted: boolean;
  lastSmokeEmitT: number;
  lastSparkEmitT: number;
  cyclePeriod: number;
  lastCycleIndex: number;
  baseRelEndZ: number;
  targetSide: 'left' | 'right' | 'flank' | null;
}

interface SmokePuffSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
}

interface SparkSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
}

interface PurifiedSoulSlot {
  rig: LiberatedSoulAscensionRig;
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  curveX: number;
  curveZ: number;
  waveAmp: number;
  waveFreq: number;
  duration: number;
  delay: number;
  phase: number;
  speedMul: number;
  scale: number;
}

interface SuctionParticleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  isDarkVoid: boolean;
  angle: number;
  radiusFrac: number;
  speed: number;
  zJitter: number;
  baseScale: number;
}

interface EnergyArcSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  baseAngle: number;
  radiusFrac: number;
  speed: number;
  phase: number;
}

interface BokehMoteSlot {
  mesh: THREE.Mesh;
  uniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
  };
  localOffset: THREE.Vector3;
  driftPhase: number;
  driftAmp: number;
  baseScale: number;
}

const _camDir = new THREE.Vector3();
const _worldTmp = new THREE.Vector3();
const _offsetTmp = new THREE.Vector3();

function createDisplacedObsidianGeometry(radius: number, detail: number, seed: number): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 3.7 + seed) * Math.cos(v.y * 4.1 - seed * 0.7);
    const n2 = Math.sin(v.z * 5.2 + v.x * 2.1 + seed * 1.3);
    const factor = 1.0 + n1 * 0.22 + n2 * 0.14;
    v.multiplyScalar(factor);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Conjunto completo AAA da cutscene final do Modo Hardcore (5 atos contínuos):
 * 1) Meteoros infernais preto-rubro com fumaça escura, brasas, distorção térmica e tremor;
 * 2) Portal de luz radiante + contraluz volumétrico (god-rays e névoa) revelando o Cristo Redentor;
 * 3) Bokeh cinematográfico em câmera lenta para enquadramento épico do Motoboy com o Cristo ao fundo;
 * 4) Portal do Inferno fechando atrás do Motoboy com vórtice, sucção preta/vermelha, descargas e fumaça;
 * 5) Poeira de aterrissagem natural na rua da praia antes da caminhada pela areia.
 */
export function buildHardcoreEndingFinaleRig(): HardcoreEndingFinaleRig {
  const root = new THREE.Group();
  root.name = 'Hardcore_Finale_AAA_Rig';

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const trackCachedShader = <T extends THREE.ShaderMaterial>(mat: T, cacheKey: string): T => {
    mat.customProgramCacheKey = () => cacheKey;
    return track(mat);
  };

  // =========================================================================
  // 1. METEOROS INFERNAIS (PRETO OBSIDIANA + VERMELHO ESCARLATE + FUMAÇA + CALOR)
  // =========================================================================
  const meteorsGroup = new THREE.Group();
  meteorsGroup.visible = false;
  root.add(meteorsGroup);

  const meteorRockGeo = track(createDisplacedObsidianGeometry(1.18, 1, 2.4));
  const magmaCoreGeo = track(createDisplacedObsidianGeometry(0.94, 1, 1.1));
  const trailQuadGeo = track(new THREE.PlaneGeometry(24.0, 5.2));
  const heatRingGeo = track(new THREE.PlaneGeometry(7.2, 7.2));
  const impactRingGeo = track(new THREE.RingGeometry(0.9, 2.2, 28));
  impactRingGeo.rotateX(-Math.PI / 2);

  // Textura radial procedural pura (compatível c/ Node e WebGL) para halo térmico circular sem bordas quadradas
  const heatTexSize = 32;
  const heatTexData = new Uint8Array(heatTexSize * heatTexSize * 4);
  for (let py = 0; py < heatTexSize; py++) {
    for (let px = 0; px < heatTexSize; px++) {
      const nx = (px + 0.5) / heatTexSize * 2 - 1;
      const ny = (py + 0.5) / heatTexSize * 2 - 1;
      const rr = Math.min(1, Math.hypot(nx, ny));
      const radial = Math.pow(Math.max(0, 1 - rr), 2.1);
      const idx = (py * heatTexSize + px) * 4;
      heatTexData[idx] = 255;
      heatTexData[idx + 1] = Math.round(90 + 135 * (1 - rr));
      heatTexData[idx + 2] = Math.round(18 + 45 * (1 - rr));
      heatTexData[idx + 3] = Math.round(radial * 255);
    }
  }
  const heatGlowTex = track(new THREE.DataTexture(heatTexData, heatTexSize, heatTexSize, THREE.RGBAFormat));
  heatGlowTex.needsUpdate = true;

  const obsidianRockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0405,
      emissive: 0x9b111e,
      emissiveIntensity: 0.72,
      roughness: 0.92,
      metalness: 0.14,
      flatShading: true,
    }),
  );

  const magmaCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff3b0f,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  interface MeteorSlotOptions {
    sx: number;
    sy: number;
    sz: number;
    ex: number;
    ey: number;
    ez: number;
    delay: number;
    duration: number;
    scale: number;
    isHouse: boolean;
    isSkyOnly?: boolean;
    cyclePeriod?: number;
    baseRelEndZ?: number;
    targetSide?: 'left' | 'right' | 'flank' | null;
    seed: number;
  }

  const createMeteorSlot = (opts: MeteorSlotOptions): InfernalMeteorSlot => {
    const mGroup = new THREE.Group();
    mGroup.visible = false;
    mGroup.scale.setScalar(opts.scale);

    const rockMesh = new THREE.Mesh(meteorRockGeo, obsidianRockMat);
    const magmaCore = new THREE.Mesh(magmaCoreGeo, magmaCoreMat);
    magmaCore.scale.setScalar(1.08);
    mGroup.add(rockMesh);
    mGroup.add(magmaCore);

    const trailUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uSeed: { value: opts.seed },
    };

    const trailMat = trackCachedShader(
      new THREE.ShaderMaterial({
        uniforms: trailUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        fog: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uSeed;
          varying vec2 vUv;
          void main() {
            float u = vUv.x;
            float v = (vUv.y - 0.5) * 2.0;

            float wave = sin(u * 18.0 - uTime * 22.0 + uSeed) * 0.14 * (1.0 - u);
            float halfW = mix(0.68, 0.19, pow(u, 0.68));
            float distRadial = abs(v + wave) / max(0.06, halfW);

            float edgeFade = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.91, u) * smoothstep(1.0, 0.54, abs(v));
            float lenMask = smoothstep(0.0, 0.42, u) * smoothstep(1.0, 0.88, u);
            float radialBody = exp(-distRadial * distRadial * 2.3) * lenMask * edgeFade;

            vec2 headP = vec2((u - 0.87) * 5.2, v * 1.15);
            float headR = length(headP);
            float coreGlow = exp(-headR * headR * 9.5) * edgeFade;
            float headHalo = exp(-headR * 3.4) * edgeFade;

            float sootEnvelope = exp(-distRadial * distRadial * 1.25) * lenMask * smoothstep(0.92, 0.25, u) * edgeFade;
            float flicker = 0.78 + 0.22 * sin(u * 34.0 - uTime * 28.0 + uSeed * 3.0);

            vec3 voidBlack = vec3(0.03, 0.012, 0.015);
            vec3 darkCrimson = vec3(0.66, 0.05, 0.02);
            vec3 infernalRed = vec3(1.0, 0.28, 0.04);
            vec3 incandescentOrange = vec3(1.0, 0.56, 0.10);

            vec3 col = mix(voidBlack, darkCrimson, smoothstep(0.05, 0.52, radialBody * flicker));
            col = mix(col, infernalRed, smoothstep(0.42, 0.86, u) * radialBody);
            col = mix(col, incandescentOrange, clamp(coreGlow * 1.45 + headHalo * 0.68, 0.0, 1.0));

            float alpha = clamp((sootEnvelope * 0.72 + radialBody * 0.85 + coreGlow * 1.2 + headHalo * 0.62) * edgeFade * uOpacity, 0.0, 0.96);
            if (alpha < 0.02) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
      'hardcore-meteor-trail-v1',
    );

    const trailA = new THREE.Mesh(trailQuadGeo, trailMat);
    const trailB = new THREE.Mesh(trailQuadGeo, trailMat);
    trailA.position.set(-8.6, 0, 0);
    trailB.position.set(-8.6, 0, 0);
    trailB.rotation.x = Math.PI * 0.5;
    mGroup.add(trailA);
    mGroup.add(trailB);

    const heatMat = track(
      new THREE.MeshBasicMaterial({
        map: heatGlowTex,
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const heatRingMesh = new THREE.Mesh(heatRingGeo, heatMat);
    heatRingMesh.visible = false;
    mGroup.add(heatRingMesh);

    const impactRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xff450d,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const impactRingMesh = new THREE.Mesh(impactRingGeo, impactRingMat);
    impactRingMesh.visible = false;
    meteorsGroup.add(impactRingMesh);

    meteorsGroup.add(mGroup);
    return {
      group: mGroup,
      rockMesh,
      magmaCore,
      trailA,
      trailB,
      trailUniforms,
      heatRingMesh,
      heatMat,
      impactRingMesh,
      impactRingMat,
      startX: opts.sx,
      startY: opts.sy,
      startZ: opts.sz,
      endX: opts.ex,
      endY: opts.ey,
      endZ: opts.ez,
      delay: opts.delay,
      duration: opts.duration,
      scale: opts.scale,
      isHouse: opts.isHouse,
      isSkyOnly: Boolean(opts.isSkyOnly),
      impacted: false,
      lastSmokeEmitT: -1,
      lastSparkEmitT: -1,
      cyclePeriod: opts.cyclePeriod ?? 4.8,
      lastCycleIndex: -1,
      baseRelEndZ: opts.baseRelEndZ ?? -65,
      targetSide: opts.targetSide ?? null,
    };
  };

  // Meteoros de lateral e céu profundo (nunca na pista central -8.5..+8.5)
  const meteorDefs: Array<[number, number, number, number, number, number, number, number, boolean, number]> = [
    [-28, 42, -26, -15.8, 2.2, -32, 0.04, 1.48, true, 1.15],
    [30, 44, -30, 15.2, 2.6, -38, 0.30, 1.54, true, 1.25],
    [-44, 52, -96, 38, 28, -148, 0.56, 2.15, false, 0.78],
    [42, 48, -108, -32, 26, -162, 0.90, 2.25, false, 0.85],
    [-27, 43, -64, -14.8, 2.4, -58, 1.18, 1.46, true, 1.32],
    [29, 46, -84, 15.4, 2.8, -74, 1.68, 1.44, true, 1.05],
    [-25, 41, -90, -14.2, 2.4, -79, 2.24, 1.38, true, 1.38],
    [26, 42, -104, 14.9, 2.5, -90, 2.86, 1.42, true, 1.2],
  ];

  const meteorSlots: InfernalMeteorSlot[] = meteorDefs.map((def, i) =>
    createMeteorSlot({
      sx: def[0],
      sy: def[1],
      sz: def[2],
      ex: def[3],
      ey: def[4],
      ez: def[5],
      delay: def[6],
      duration: def[7],
      isHouse: def[8],
      isSkyOnly: !def[8],
      scale: def[9],
      seed: i * 1.93 + 0.7,
    }),
  );

  // Pool de 14 meteoros contínuos durante gameplay após 50 pizzas
  // Mistura céu distante (profundidade) + impactos APENAS nas laterais (casas/flancos, abs(x) >= 13.8)
  const gameplayMeteors: InfernalMeteorSlot[] = [];
  for (let i = 0; i < 14; i++) {
    const isSkyOnly = i % 2 === 0 || i === 13;
    const side = i % 2 === 0 ? -1 : 1;
    const scale = isSkyOnly ? 0.58 + (i % 4) * 0.24 : 0.82 + (i % 3) * 0.34;
    const duration = isSkyOnly ? 1.85 + (i % 4) * 0.42 : 1.32 + (i % 3) * 0.28;
    const cyclePeriod = isSkyOnly ? 3.4 + (i % 3) * 0.85 : 3.9 + (i % 4) * 0.75;
    const baseRelEndZ = isSkyOnly ? -135 - i * 11 : -48 - (i % 5) * 16;
    const ex = isSkyOnly ? side * (26 + (i % 4) * 14) : side * (14.4 + (i % 3) * 3.4);
    const ey = isSkyOnly ? 22 + (i % 4) * 8 : 2.2 + (i % 3) * 0.9;
    gameplayMeteors.push(
      createMeteorSlot({
        sx: ex + side * (16 + (i % 3) * 7),
        sy: isSkyOnly ? 64 + (i % 3) * 10 : 44 + (i % 4) * 6,
        sz: baseRelEndZ - 32,
        ex,
        ey,
        ez: baseRelEndZ,
        delay: i * 0.36,
        duration,
        scale,
        isHouse: !isSkyOnly,
        isSkyOnly,
        cyclePeriod,
        baseRelEndZ,
        seed: 12.4 + i * 2.17,
      }),
    );
  }

  // Pool específico para destruição cinematográfica das 2 montanhas com estátuas do diabo
  const statueMeteors: InfernalMeteorSlot[] = [
    // Impacto colossal 1: Montanha Esquerda (t = 1.45s)
    createMeteorSlot({
      sx: -78, sy: 102, sz: -158, ex: -46, ey: 47, ez: -116,
      delay: 0.08, duration: 1.38, scale: 2.35, isHouse: false, targetSide: 'left', seed: 41.2,
    }),
    // Impacto secundário flanco esquerdo (t = 2.35s)
    createMeteorSlot({
      sx: -70, sy: 88, sz: -146, ex: -52, ey: 29, ez: -112,
      delay: 0.95, duration: 1.40, scale: 1.55, isHouse: false, targetSide: 'flank', seed: 44.8,
    }),
    // Impacto colossal 2: Montanha Direita (t = 3.25s)
    createMeteorSlot({
      sx: 80, sy: 105, sz: -162, ex: 46, ey: 47, ez: -118,
      delay: 1.82, duration: 1.44, scale: 2.52, isHouse: false, targetSide: 'right', seed: 48.5,
    }),
    // Impactos extras nos flancos para manter tensão enquanto ruem (t = 4.10s e 4.85s)
    createMeteorSlot({
      sx: 72, sy: 86, sz: -152, ex: 51, ey: 27, ez: -114,
      delay: 2.75, duration: 1.35, scale: 1.65, isHouse: false, targetSide: 'flank', seed: 51.9,
    }),
    createMeteorSlot({
      sx: -64, sy: 90, sz: -148, ex: -41, ey: 33, ez: -115,
      delay: 3.55, duration: 1.30, scale: 1.45, isHouse: false, targetSide: 'flank', seed: 55.1,
    }),
    // Meteoros distantes riscando o céu atrás do Cristo/horizonte (profundidade)
    createMeteorSlot({
      sx: -88, sy: 82, sz: -230, ex: 26, ey: 32, ez: -275,
      delay: 0.35, duration: 2.65, scale: 0.85, isHouse: false, isSkyOnly: true, seed: 60.4,
    }),
    createMeteorSlot({
      sx: 94, sy: 86, sz: -245, ex: -34, ey: 28, ez: -285,
      delay: 2.15, duration: 2.85, scale: 0.92, isHouse: false, isSkyOnly: true, seed: 64.9,
    }),
  ];

  // Pool de destroços incandescentes / pedaços de rocha lançados nos impactos
  const debrisGeo = track(new THREE.DodecahedronGeometry(0.45, 0));
  const debrisPool: SparkSlot[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x241412 : 0x5c2212,
        transparent: true,
        opacity: 0,
      }),
    );
    const mesh = new THREE.Mesh(debrisGeo, mat);
    mesh.visible = false;
    meteorsGroup.add(mesh);
    debrisPool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 1.15,
      vx: 0,
      vy: 0,
      vz: 0,
    });
  }
  let debrisCursor = 0;
  const emitDebris = (x: number, y: number, z: number, vx: number, vy: number, vz: number, scale = 1.0) => {
    const slot = debrisPool[debrisCursor++ % debrisPool.length];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.85 + Math.random() * 0.55;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(scale * 1.15, scale * 0.8, scale);
    slot.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    slot.mesh.visible = true;
    slot.mat.opacity = 0.95;
  };

  // Pool de fumaça escura + brasas incandescentes + shimmer térmico por impacto
  const smokeGeo = track(new THREE.DodecahedronGeometry(0.95, 1));
  const smokePool: SmokePuffSlot[] = [];
  for (let i = 0; i < 64; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x1e090a : 0x0d0607,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(smokeGeo, mat);
    mesh.visible = false;
    meteorsGroup.add(mesh);
    smokePool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 1.2,
      vx: 0,
      vy: 0,
      vz: 0,
      startScale: 0.8,
      endScale: 3.4,
    });
  }

  const sparkGeo = track(new THREE.OctahedronGeometry(0.24, 0));
  const sparkPool: SparkSlot[] = [];
  for (let i = 0; i < 72; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff4d12 : 0xffaa2b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.visible = false;
    meteorsGroup.add(mesh);
    sparkPool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      maxAge: 0.75,
      vx: 0,
      vy: 0,
      vz: 0,
    });
  }

  let smokeCursor = 0;
  let sparkCursor = 0;
  let activeFlashIntensity = 0;
  const activeFlashPos = new THREE.Vector3(0, 12, -50);

  const emitSmokePuff = (x: number, y: number, z: number, startScale: number, endScale: number, vy: number) => {
    const slot = smokePool[smokeCursor++ % smokePool.length];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.85 + Math.random() * 0.55;
    slot.vx = (Math.random() - 0.5) * 1.4;
    slot.vy = vy + Math.random() * 1.2;
    slot.vz = (Math.random() - 0.5) * 1.4;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
    slot.mat.opacity = 0.66;
  };

  const emitSpark = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
    const slot = sparkPool[sparkCursor++ % sparkPool.length];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.45 + Math.random() * 0.48;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.set(0.65, 1.35, 0.65);
    slot.mesh.visible = true;
    slot.mat.opacity = 0.95;
  };

  // =========================================================================
  // 2. PORTAL DIMENSIONAL CINEMATOGRÁFICO (NÚCLEO PRETO/VERMELHO + ANÉIS 3D + RAIOS)
  // =========================================================================
  const exitLightGroup = new THREE.Group();
  exitLightGroup.visible = false;
  root.add(exitLightGroup);

  // Pivot próprio para o núcleo/anéis permitindo posicionamento centralizado em updateExitLight vs updateExitLightAt
  const exitPortalCorePivot = new THREE.Group();
  exitLightGroup.add(exitPortalCorePivot);

  const exitPortalUniforms = {
    uTime: { value: 0 },
    uMix: { value: 1 },
  };

  // Camada 1 (NormalBlending): Vórtice abissal PRETO e VERMELHO de alto contraste
  const exitCoreMat = track(
    new THREE.ShaderMaterial({
      uniforms: exitPortalUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMix;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 0.74) discard;
          float a = atan(p.y, p.x);

          // Braços espirais de alta definição girando rumo à singularidade negra
          float twist1 = sin(a * 4.0 - uTime * 7.2 + pow(r, 0.8) * 16.0) * 0.5 + 0.5;
          float twist2 = cos(a * 6.0 - uTime * 5.1 - r * 12.0) * 0.5 + 0.5;
          float riftCrack = smoothstep(0.55, 0.92, sin(a * 3.0 + uTime * 4.2 + r * 9.0) * 0.5 + 0.5);
          float swirlMix = pow(clamp(twist1 * 0.62 + twist2 * 0.38, 0.0, 1.0), 1.65);

          vec3 abyssBlack = vec3(0.012, 0.002, 0.016);
          vec3 darkCrimson = vec3(0.45, 0.01, 0.03);
          vec3 vividScarlet = vec3(0.96, 0.07, 0.04);
          vec3 moltenEmber = vec3(1.0, 0.42, 0.06);

          float coreVoid = smoothstep(0.28, 0.06, r);
          float armBand = smoothstep(0.08, 0.44, r) * smoothstep(0.73, 0.30, r);
          vec3 col = mix(abyssBlack, darkCrimson, smoothstep(0.22, 0.68, r));
          col = mix(col, vividScarlet, swirlMix * armBand * 1.15);
          col = mix(col, moltenEmber, pow(swirlMix, 3.6) * armBand * (0.45 + 0.55 * riftCrack));
          col = mix(col, abyssBlack, coreVoid * 0.96);

          float rimHot = exp(-pow((r - 0.69) * 18.0, 2.0));
          col += vec3(1.0, 0.25, 0.05) * rimHot * 0.85;

          float coreMask = smoothstep(0.73, 0.54, r);
          float alpha = clamp(coreMask * min(1.0, uMix * 1.25), 0.0, 0.99);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const exitCoreMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(11.4, 11.4)), exitCoreMat);
  exitCoreMesh.position.set(0, 0, -0.04);
  exitCoreMesh.renderOrder = 10;
  exitPortalCorePivot.add(exitCoreMesh);

  // Camada 2 (AdditiveBlending): Anel luminoso nítido sem estouro branco sólido
  const exitPortalMat = track(
    new THREE.ShaderMaterial({
      uniforms: exitPortalUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMix;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);

          // Mantém o miolo preto/vermelho completamente preservado e concentrando a luz na borda r=0.59..0.95
          float centerHollow = smoothstep(0.46, 0.62, r);
          float tightRim = exp(-pow((r - 0.60) * 14.0, 2.0));
          float softHalo = exp(-pow((r - 0.64) * 5.2, 2.0)) * 0.42;

          float rayA = pow(abs(cos(a * 7.0 + uTime * 2.3)), 4.0);
          float rayB = pow(abs(sin(a * 11.0 - uTime * 3.1)), 5.0);
          float rays = (rayA * 0.65 + rayB * 0.55) * exp(-max(0.0, r - 0.58) * 5.8) * smoothstep(0.52, 0.64, r);

          vec3 bloodRim = vec3(1.0, 0.14, 0.04);
          vec3 radiantGold = vec3(1.0, 0.82, 0.28);
          vec3 warmWhite = vec3(1.0, 0.96, 0.82);

          vec3 rimCol = mix(bloodRim, radiantGold, smoothstep(0.54, 0.64, r));
          rimCol = mix(rimCol, warmWhite, clamp(tightRim * 0.65, 0.0, 1.0));

          vec3 col = rimCol * (tightRim * 1.10 + softHalo * 0.62 + rays * 0.72) * centerHollow;
          float alpha = clamp((tightRim * 0.95 + softHalo * 0.48 + rays * 0.55) * centerHollow * smoothstep(1.0, 0.78, r) * min(1.1, uMix), 0.0, 0.92);
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const exitDiscMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(13.8, 13.8)), exitPortalMat);
  exitDiscMesh.position.set(0, 0, 0.02);
  exitDiscMesh.renderOrder = 11;
  exitPortalCorePivot.add(exitDiscMesh);

  // Silhueta escura traseira dando recorte cartoon-cinema contra o céu claro da praia
  const portalDarkBackMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x160306,
      transparent: true,
      opacity: 0.92,
      fog: false,
    }),
  );
  const portalDarkBackTorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.12, 0.20, 10, 64)),
    portalDarkBackMat,
  );
  portalDarkBackTorus.position.set(0, 0, -0.09);
  exitPortalCorePivot.add(portalDarkBackTorus);

  // Anel de energia principal (crimson -> dourado quente)
  const portalRimMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const portalRimTorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.12, 0.13, 12, 64)),
    portalRimMat,
  );
  portalRimTorus.position.set(0, 0, 0.04);
  portalRimTorus.renderOrder = 12;
  exitPortalCorePivot.add(portalRimTorus);

  // Anéis giroscópicos 3D inclinados em paralaxe cinematográfica
  const portalGyroAMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const portalGyroATorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(4.78, 0.085, 10, 64)),
    portalGyroAMat,
  );
  portalGyroATorus.rotation.set(0.46, -0.34, 0);
  portalGyroATorus.renderOrder = 12;
  exitPortalCorePivot.add(portalGyroATorus);

  const portalGyroBMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff2e17,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const portalGyroBTorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(5.18, 0.068, 10, 64)),
    portalGyroBMat,
  );
  portalGyroBTorus.rotation.set(-0.42, 0.50, 0);
  portalGyroBTorus.renderOrder = 12;
  exitPortalCorePivot.add(portalGyroBTorus);

  // 3 Arcos de energia segmentados girando rápido ao redor da borda
  const portalArcSpinner = new THREE.Group();
  const portalArcMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const portalArcGeo = track(new THREE.TorusGeometry(4.42, 0.095, 8, 22, Math.PI * 0.40));
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(portalArcGeo, portalArcMat);
    arc.rotation.z = (i / 3) * Math.PI * 2;
    arc.position.z = 0.06;
    arc.renderOrder = 13;
    portalArcSpinner.add(arc);
  }
  exitPortalCorePivot.add(portalArcSpinner);

  // Feixes volumétricos suaves saindo da boca do portal em perspectiva 3D
  const portalRaysMat = track(
    new THREE.ShaderMaterial({
      uniforms: exitPortalUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMix;
        varying vec2 vUv;
        void main() {
          float axial = 1.0 - vUv.y;
          float radial = abs(vUv.x - 0.5) * 2.0;
          float rimFocus = smoothstep(0.18, 0.65, radial) * smoothstep(1.0, 0.68, radial);
          float shimmer = 0.62 + 0.38 * sin(vUv.x * 22.0 + uTime * 3.8);
          float alpha = pow(axial, 1.55) * (0.28 + 0.72 * rimFocus) * shimmer * 0.22 * min(1.1, uMix);
          if (alpha < 0.004) discard;
          vec3 col = mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.24, 0.08), vUv.y * 0.55);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const exitBeamGeo = track(new THREE.CylinderGeometry(4.05, 6.2, 16.5, 24, 1, true));
  const exitBeamMesh = new THREE.Mesh(exitBeamGeo, portalRaysMat);
  exitBeamMesh.rotation.x = Math.PI * 0.5;
  exitBeamMesh.position.set(0, 0, 8.2);
  exitBeamMesh.renderOrder = 9;
  exitPortalCorePivot.add(exitBeamMesh);

  // 24 faíscas luminosas em espiral 3D orbitando o portal
  interface PortalSparkSlot {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    angleOffset: number;
    radius: number;
    speed: number;
    zAmp: number;
    phase: number;
  }
  const portalSparks: PortalSparkSlot[] = [];
  const portalSparkGeo = track(new THREE.OctahedronGeometry(0.14, 0));
  for (let i = 0; i < 24; i++) {
    const colHex = i % 3 === 0 ? 0xfff3b0 : i % 3 === 1 ? 0xff4518 : 0xfbbf24;
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const mesh = new THREE.Mesh(portalSparkGeo, mat);
    mesh.scale.set(0.75, 1.9, 0.75);
    mesh.renderOrder = 14;
    exitPortalCorePivot.add(mesh);
    portalSparks.push({
      mesh,
      mat,
      angleOffset: (i / 24) * Math.PI * 2,
      radius: 3.7 + (i % 5) * 0.38,
      speed: 2.2 + (i % 4) * 0.75,
      zAmp: 0.35 + (i % 3) * 0.28,
      phase: i * 1.13,
    });
  }

  // Reflexo / onda de luz projetada na areia logo abaixo do portal em Ato 2
  const portalGroundGlowMat = track(
    new THREE.ShaderMaterial({
      uniforms: exitPortalUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uMix;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float pulse = 0.82 + 0.18 * sin(uTime * 6.5 - r * 8.0);
          float core = exp(-r * r * 5.2);
          float ring = exp(-pow((r - 0.62) * 7.0, 2.0)) * 0.75;
          vec3 col = mix(vec3(1.0, 0.20, 0.05), vec3(1.0, 0.78, 0.28), core);
          float alpha = clamp((core * 0.55 + ring * 0.50) * smoothstep(1.0, 0.68, r) * pulse * 0.62 * min(1.0, uMix), 0.0, 0.75);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const portalGroundGlowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(13.0, 13.0)),
    portalGroundGlowMat,
  );
  portalGroundGlowMesh.rotation.x = -Math.PI / 2;
  portalGroundGlowMesh.visible = false;
  portalGroundGlowMesh.renderOrder = 8;
  root.add(portalGroundGlowMesh);

  // =========================================================================
  // 3. CONTRALUZ VOLUMÉTRICO DO CRISTO REDENTOR (SOL DOURADO + GOD-RAYS + NÉVOA)
  // =========================================================================
  const cristoBacklightGroup = new THREE.Group();
  cristoBacklightGroup.visible = false;
  root.add(cristoBacklightGroup);

  const sunCoronaUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const sunCoronaMat = track(
    new THREE.ShaderMaterial({
      uniforms: sunCoronaUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);
          float core = exp(-r * r * 14.0);
          float halo = exp(-r * 2.9);
          float rays = 0.55 + 0.45 * pow(abs(cos(a * 4.0 + uTime * 0.25)), 3.0);
          float beams = exp(-r * 1.95) * rays * 0.72;
          vec3 innerWhite = vec3(1.0, 0.98, 0.88);
          vec3 goldenAmber = vec3(1.0, 0.72, 0.28);
          vec3 col = mix(goldenAmber, innerWhite, clamp(core * 1.4, 0.0, 1.0));
          float alpha = clamp((core * 1.15 + halo * 0.68 + beams) * smoothstep(1.0, 0.55, r) * uIntensity, 0.0, 0.98);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  // O sol artificial sobreposto foi removido para evitar o "sol em cima da luz que aparece no final"
  // cristoBacklightGroup preserva apenas os god-rays celestiais e a névoa atmosférica do vale
  const sunCoronaQuad = new THREE.Mesh(track(new THREE.PlaneGeometry(118, 118)), sunCoronaMat);
  sunCoronaQuad.visible = false;
  cristoBacklightGroup.add(sunCoronaQuad);

  // 7 Raios volumétricos suaves em leque (God-Rays com atenuação suave sem bordas retangulares)
  const godRayGeo = track(new THREE.PlaneGeometry(16, 155));
  const godRays: Array<{
    mesh: THREE.Mesh;
    uniforms: { uTime: { value: number }; uOpacity: { value: number }; uColor: { value: THREE.Color } };
    baseRotZ: number;
    phase: number;
  }> = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6 - 0.5;
    const uniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(i % 2 === 0 ? 0xffdfa0 : 0xffb95c) },
    };
    const mat = trackCachedShader(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float dx = (vUv.x - 0.5) * 2.0;
            float beamX = exp(-dx * dx * 4.5) * smoothstep(1.0, 0.25, abs(dx));
            float dy = (vUv.y - 0.5) * 2.0;
            float beamY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.32, vUv.y) * exp(-dy * dy * 1.4);
            float alpha = clamp(beamX * beamY * uOpacity, 0.0, 0.92);
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
      'hardcore-god-ray-v1',
    );
    const mesh = new THREE.Mesh(godRayGeo, mat);
    const baseRotZ = t * 1.35;
    mesh.position.set(t * 28, 12, -2);
    mesh.rotation.z = baseRotZ;
    cristoBacklightGroup.add(mesh);
    godRays.push({ mesh, uniforms, baseRotZ, phase: i * 1.15 });
  }

  // Névoa suave dourada flutuando no vale abaixo do Corcovado (elipse gaussiana macia, zero bordas planas)
  const mistGeo = track(new THREE.PlaneGeometry(210, 42));
  const mistLayers: Array<{
    mesh: THREE.Mesh;
    uniforms: { uOpacity: { value: number }; uColor: { value: THREE.Color } };
    baseX: number;
    baseY: number;
    phase: number;
  }> = [];
  for (let i = 0; i < 4; i++) {
    const uniforms = {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(i % 2 === 0 ? 0xffe4bd : 0xffcfa0) },
    };
    const mat = trackCachedShader(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * vec2(2.0, 2.0);
            float r = length(p);
            if (r > 1.0) discard;
            float soft = exp(-r * r * 3.1) * smoothstep(1.0, 0.35, r);
            float alpha = clamp(soft * uOpacity, 0.0, 0.85);
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
      'hardcore-mist-layer-v1',
    );
    const mesh = new THREE.Mesh(mistGeo, mat);
    const baseX = (i - 1.5) * 26;
    const baseY = -36 - i * 4.5;
    mesh.position.set(baseX, baseY, 18 + i * 12);
    cristoBacklightGroup.add(mesh);
    mistLayers.push({ mesh, uniforms, baseX, baseY, phase: i * 1.7 });
  }

  // =========================================================================
  // 4. ALMAS PURIFICADAS CARTOON SUAVES SAINDO DO PORTAL EM DIREÇÕES DIFERENTES
  // =========================================================================
  const soulsGroup = new THREE.Group();
  soulsGroup.visible = false;
  root.add(soulsGroup);

  const soulRimPalette = [0x7dd3fc, 0xfef08a, 0xc4b5fd, 0x99f6e4, 0xfbcfe8, 0xbae6fd];
  // 10 corredores celestes distintos (esquerda alta, diagonal direita sobre o mar/sol, centro, frente e horizonte)
  const directionalTrajectories = [
    { dirX: -5.8, dirY: 11.4, dirZ: -7.2, curveX: -1.8, curveZ: -1.6, waveAmp: 0.72 },
    { dirX: 15.2, dirY: 8.6, dirZ: -11.5, curveX: 3.1, curveZ: -2.0, waveAmp: 0.86 },
    { dirX: 7.4, dirY: 12.6, dirZ: -9.2, curveX: -1.5, curveZ: -2.4, waveAmp: 0.65 },
    { dirX: 0.8, dirY: 14.2, dirZ: -5.4, curveX: 1.0, curveZ: -0.9, waveAmp: 0.60 },
    { dirX: 19.6, dirY: 6.4, dirZ: -8.6, curveX: 2.5, curveZ: 1.8, waveAmp: 0.92 },
    { dirX: 10.4, dirY: 7.5, dirZ: 2.1, curveX: 1.6, curveZ: 1.4, waveAmp: 0.58 },
    { dirX: -3.2, dirY: 12.8, dirZ: -11.8, curveX: 2.3, curveZ: -1.8, waveAmp: 0.74 },
    { dirX: 12.8, dirY: 11.0, dirZ: -18.0, curveX: -1.9, curveZ: -3.0, waveAmp: 0.82 },
    { dirX: -7.0, dirY: 7.6, dirZ: 0.9, curveX: -1.4, curveZ: 0.7, waveAmp: 0.54 },
    { dirX: 5.5, dirY: 10.4, dirZ: -3.2, curveX: 1.8, curveZ: 0.9, waveAmp: 0.64 },
  ];

  const soulSlots: PurifiedSoulSlot[] = [];
  for (let i = 0; i < 14; i++) {
    const soulRig = buildLiberatedSoulAscensionRig({
      softMode: true,
      depthTest: true,
      rimHex: soulRimPalette[i % soulRimPalette.length],
      coreHex: 0xf8fafc,
      wingFlapSpeed: 6.2 + (i % 5) * 0.55,
      wingFlapAmp: 0.24,
      opacityScale: 0.76,
      sparkleCount: 2,
      renderOrderBase: 18,
    });
    for (const mat of soulRig.materials) {
      track(mat);
    }
    soulsGroup.add(soulRig.root);

    const traj = directionalTrajectories[i % directionalTrajectories.length];
    const waveTier = Math.floor(i / 10); // 0, 1, 2
    const mirrorOffset = waveTier === 1 ? 1.18 : waveTier === 2 ? 0.84 : 1.0;
    const altShift = waveTier === 1 ? -1.4 : waveTier === 2 ? 1.5 : 0;
    const delay =
      waveTier === 0
        ? i * 0.11
        : waveTier === 1
          ? 0.85 + (i - 10) * 0.15
          : 1.65 + (i - 20) * 0.34;
    const side = i % 2 === 0 ? -1 : 1;

    soulSlots.push({
      rig: soulRig,
      group: soulRig.root,
      baseX: side * (1.2 + (i % 7) * 0.95),
      baseZ: -6.0 - (i % 6) * 4.5,
      dirX: traj.dirX * mirrorOffset + (waveTier === 1 ? (i % 2 === 0 ? 1.6 : -1.6) : 0),
      dirY: traj.dirY + altShift,
      dirZ: traj.dirZ * mirrorOffset,
      curveX: traj.curveX * (waveTier % 2 === 1 ? -0.85 : 1),
      curveZ: traj.curveZ,
      waveAmp: traj.waveAmp,
      waveFreq: 1.35 + (i % 4) * 0.28,
      duration: 4.8 + (i % 5) * 0.45,
      delay,
      phase: i * 0.83,
      speedMul: 0.85 + (i % 5) * 0.14,
      scale: 0.58 + (i % 5) * 0.085,
    });
  }

  // =========================================================================
  // 5. BOKEH CINEMATOGRÁFICO PARA CÂMERA LENTA (ATO 3)
  // =========================================================================
  const bokehMotesGroup = new THREE.Group();
  bokehMotesGroup.visible = false;
  root.add(bokehMotesGroup);

  const bokehGeo = track(new THREE.PlaneGeometry(1.0, 1.0));
  const bokehMotes: BokehMoteSlot[] = [];
  for (let i = 0; i < 16; i++) {
    const uniforms = {
      uColor: { value: new THREE.Color(i % 2 === 0 ? 0xffd78c : 0xa5e8ff) },
      uOpacity: { value: 0 },
    };
    const mat = trackCachedShader(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float r = length((vUv - 0.5) * 2.0);
            if (r > 1.0) discard;
            float ring = smoothstep(0.55, 0.85, r) * smoothstep(1.0, 0.88, r);
            float fill = smoothstep(1.0, 0.15, r) * 0.45;
            float a = (fill + ring * 0.55) * uOpacity;
            gl_FragColor = vec4(uColor, a);
          }
        `,
      }),
      'hardcore-bokeh-mote-v1',
    );
    const mesh = new THREE.Mesh(bokehGeo, mat);
    bokehMotesGroup.add(mesh);
    // Distribui nas bordas do quadro para não tapar o Motoboy nem o Cristo
    const side = i % 2 === 0 ? -1 : 1;
    const edgeX = side * (1.5 + (i % 6) * 0.48);
    const edgeY = -0.8 + ((i * 37) % 10) * 0.24;
    const zDist = -(2.8 + (i % 5) * 0.9);
    bokehMotes.push({
      mesh,
      uniforms,
      localOffset: new THREE.Vector3(edgeX, edgeY, zDist),
      driftPhase: i * 1.4,
      driftAmp: 0.16 + (i % 3) * 0.08,
      baseScale: 0.24 + (i % 5) * 0.14,
    });
  }

  // =========================================================================
  // 6. PORTAL DO INFERNO SE FECHANDO (VÓRTICE PRETO/VERMELHO + SUCÇÃO + ARCOS)
  // =========================================================================
  const portalClosingGroup = new THREE.Group();
  portalClosingGroup.visible = false;
  root.add(portalClosingGroup);

  const vortexUniforms = {
    uTime: { value: 0 },
    uOpenMix: { value: 1 },
  };
  const vortexMat = track(
    new THREE.ShaderMaterial({
      uniforms: vortexUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpenMix;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float a = atan(p.y, p.x);

          // Espiral de sucção para dentro do centro negro
          float spiral1 = sin(a * 5.0 + r * 14.0 + uTime * 9.5);
          float spiral2 = cos(a * 8.0 - r * 19.0 + uTime * 13.0);
          float suctionArms = smoothstep(-0.2, 0.9, spiral1 * 0.65 + spiral2 * 0.35);

          float abyssCore = exp(-r * r * 10.5);
          float rimCrimson = exp(-pow((r - 0.72) * 5.2, 2.0));
          float dimDistort = exp(-pow((r - 0.88) * 9.0, 2.0)) * (0.65 + 0.35 * sin(a * 12.0 - uTime * 18.0));

          vec3 voidBlack = vec3(0.02, 0.005, 0.01);
          vec3 bloodRed = vec3(0.86, 0.04, 0.05);
          vec3 infernalOrange = vec3(1.0, 0.36, 0.08);

          vec3 col = mix(voidBlack, bloodRed, suctionArms * smoothstep(0.14, 0.85, r));
          col = mix(col, infernalOrange, rimCrimson * 0.82 + dimDistort * 0.65);
          // Centro do buraco negro absolutamente sombrio
          col = mix(col, voidBlack, abyssCore * 0.95);

          float outerFade = smoothstep(1.0, 0.82, r);
          float alpha = clamp((abyssCore * 0.98 + suctionArms * 0.78 + rimCrimson * 0.94 + dimDistort * 0.72) * outerFade * uOpenMix, 0.0, 0.98);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const vortexMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(18.5, 18.5)), vortexMat);
  portalClosingGroup.add(vortexMesh);

  // Anel de distorção dimensional externo
  const warpRingUniforms = {
    uTime: { value: 0 },
    uOpenMix: { value: 1 },
  };
  const warpRingMat = track(
    new THREE.ShaderMaterial({
      uniforms: warpRingUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpenMix;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float a = atan(p.y, p.x);
          float wobble = 0.04 * sin(a * 9.0 + uTime * 15.0) + 0.025 * cos(a * 14.0 - uTime * 21.0);
          float ring = exp(-pow(((r + wobble) - 0.78) * 14.0, 2.0));
          float ringInner = exp(-pow(((r - wobble) - 0.52) * 16.0, 2.0)) * 0.55;
          vec3 col = mix(vec3(0.85, 0.05, 0.08), vec3(1.0, 0.45, 0.14), ring);
          float alpha = clamp((ring + ringInner) * smoothstep(1.0, 0.85, r) * uOpenMix, 0.0, 0.92);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  const warpRingMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(23.5, 23.5)), warpRingMat);
  warpRingMesh.position.z = 0.2;
  portalClosingGroup.add(warpRingMesh);

  // 36 Partículas vermelhas e pretas sendo SUGADAS para dentro do portal
  const suctionGeo = track(new THREE.BoxGeometry(0.24, 0.24, 1.35));
  const suctionParticles: SuctionParticleSlot[] = [];
  for (let i = 0; i < 36; i++) {
    const isDarkVoid = i % 3 === 0;
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: isDarkVoid ? 0x090204 : i % 2 === 0 ? 0xd9141e : 0xff4c1a,
        transparent: true,
        opacity: 0.9,
        blending: isDarkVoid ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(suctionGeo, mat);
    portalClosingGroup.add(mesh);
    suctionParticles.push({
      mesh,
      mat,
      isDarkVoid,
      angle: (i / 36) * Math.PI * 2,
      radiusFrac: i / 36,
      speed: 0.65 + (i % 5) * 0.14,
      zJitter: 1.5 + (i % 7) * 1.4,
      baseScale: 0.7 + (i % 4) * 0.35,
    });
  }

  // 10 Descargas / faíscas de energia dimensional crepitando na borda
  const arcGeo = track(new THREE.PlaneGeometry(3.8, 0.32));
  const energyArcs: EnergyArcSlot[] = [];
  for (let i = 0; i < 10; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff2a35 : 0xff9340,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(arcGeo, mat);
    portalClosingGroup.add(mesh);
    energyArcs.push({
      mesh,
      mat,
      baseAngle: (i / 10) * Math.PI * 2,
      radiusFrac: 0.72 + (i % 3) * 0.12,
      speed: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.7),
      phase: i * 1.37,
    });
  }

  // =========================================================================
  // 7. POEIRA DE QUEDA NA ESTRADA PRÓXIMA À PRAIA (ATO 5)
  // =========================================================================
  const landingDustGroup = new THREE.Group();
  landingDustGroup.visible = false;
  root.add(landingDustGroup);

  const dustPuffGeo = track(new THREE.DodecahedronGeometry(0.32, 1));
  const landingDustSlots: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; angle: number; speed: number }> = [];
  for (let i = 0; i < 14; i++) {
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xe7d2af : 0xd6ba8c,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(dustPuffGeo, mat);
    landingDustGroup.add(mesh);
    landingDustSlots.push({
      mesh,
      mat,
      angle: (i / 14) * Math.PI * 2,
      speed: 2.4 + (i % 3) * 0.8,
    });
  }

  // =========================================================================
  // MÉTODOS DE RESET E UPDATE
  // =========================================================================
  const reset = () => {
    meteorsGroup.visible = false;
    exitLightGroup.visible = false;
    portalGroundGlowMesh.visible = false;
    exitLightGroup.position.set(0, 0, 0);
    exitLightGroup.rotation.set(0, 0, 0);
    exitLightGroup.scale.setScalar(1);
    exitPortalCorePivot.position.set(0, 6.4, 0);
    exitBeamMesh.visible = true;
    cristoBacklightGroup.visible = false;
    soulsGroup.visible = false;
    bokehMotesGroup.visible = false;
    portalClosingGroup.visible = false;
    landingDustGroup.visible = false;
    activeFlashIntensity = 0;

    for (const pool of [meteorSlots, gameplayMeteors, statueMeteors]) {
      for (const m of pool) {
        m.impacted = false;
        m.lastSmokeEmitT = -1;
        m.lastSparkEmitT = -1;
        m.lastCycleIndex = -1;
        m.group.visible = false;
        m.heatRingMesh.visible = false;
        m.impactRingMesh.visible = false;
        m.impactRingMat.opacity = 0;
      }
    }
    for (const s of smokePool) {
      s.active = false;
      s.mesh.visible = false;
      s.mat.opacity = 0;
    }
    for (const sp of sparkPool) {
      sp.active = false;
      sp.mesh.visible = false;
      sp.mat.opacity = 0;
    }
    for (const db of debrisPool) {
      db.active = false;
      db.mesh.visible = false;
      db.mat.opacity = 0;
    }
  };

  const feedbackOut: MeteorStepFeedback = {
    shakeX: 0,
    shakeY: 0,
    shakeRoll: 0,
    flashIntensity: 0,
    flashPos: activeFlashPos,
  };

  const stepParticles = (safeDt: number) => {
    for (const s of smokePool) {
      if (!s.active) continue;
      s.age += safeDt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const u = s.age / s.maxAge;
      s.mesh.position.x += s.vx * safeDt;
      s.mesh.position.y += s.vy * safeDt;
      s.mesh.position.z += s.vz * safeDt;
      s.mesh.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.endScale, u));
      s.mesh.rotation.y += safeDt * 1.4;
      s.mat.opacity = 0.50 * (1.0 - u) * (1.0 - u);
    }

    for (const sp of sparkPool) {
      if (!sp.active) continue;
      sp.age += safeDt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      const u = sp.age / sp.maxAge;
      sp.vy -= 14.0 * safeDt;
      sp.mesh.position.x += sp.vx * safeDt;
      sp.mesh.position.y += sp.vy * safeDt;
      sp.mesh.position.z += sp.vz * safeDt;
      sp.mat.opacity = 0.96 * (1.0 - u);
    }

    for (const db of debrisPool) {
      if (!db.active) continue;
      db.age += safeDt;
      if (db.age >= db.maxAge) {
        db.active = false;
        db.mesh.visible = false;
        continue;
      }
      const u = db.age / db.maxAge;
      db.vy -= 22.0 * safeDt;
      db.mesh.position.x += db.vx * safeDt;
      db.mesh.position.y += db.vy * safeDt;
      db.mesh.position.z += db.vz * safeDt;
      db.mesh.rotation.x += safeDt * 4.5;
      db.mesh.rotation.z += safeDt * 3.8;
      db.mat.opacity = 0.92 * (1.0 - u * u);
    }
  };

  const triggerImpactBurst = (
    wx: number,
    wy: number,
    wz: number,
    intensity: number,
    smokeOpacityScale = 1.0,
  ) => {
    activeFlashIntensity = Math.max(activeFlashIntensity, intensity);
    activeFlashPos.set(wx, wy + 2.8, wz);

    const smokeCount = Math.round(3 + 2 * smokeOpacityScale);
    for (let k = 0; k < smokeCount; k++) {
      emitSmokePuff(
        wx + (Math.random() - 0.5) * 2.4 * smokeOpacityScale,
        wy + 0.5,
        wz + (Math.random() - 0.5) * 2.4 * smokeOpacityScale,
        1.1 * smokeOpacityScale,
        3.8 * smokeOpacityScale,
        2.8,
      );
    }
    const sparkCount = intensity >= 1.05 ? 12 : 7;
    for (let k = 0; k < sparkCount; k++) {
      const ang = (k / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (intensity >= 1.05 ? 7.5 : 4.5) + Math.random() * 7.5;
      emitSpark(
        wx,
        wy + 0.7,
        wz,
        Math.cos(ang) * spd,
        4.5 + Math.random() * (intensity >= 1.05 ? 9.5 : 5.8),
        Math.sin(ang) * spd,
      );
    }
    const debrisCount = intensity >= 1.05 ? 8 : 4;
    for (let k = 0; k < debrisCount; k++) {
      const ang = (k / debrisCount) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 4.2 + Math.random() * 6.8;
      emitDebris(
        wx,
        wy + 0.8,
        wz,
        Math.cos(ang) * spd,
        5.5 + Math.random() * 6.5,
        Math.sin(ang) * spd,
        intensity >= 1.05 ? 1.55 : 0.85,
      );
    }
  };

  const animateMeteorMotion = (
    m: InfernalMeteorSlot,
    localT: number,
    postElapsed: number,
    clockForShader: number,
    safeDt: number,
    emitSparseTrail: boolean,
    impactFlashStrength: number,
    smokeScale: number,
    onSlotImpact?: (m: InfernalMeteorSlot) => void,
  ): number => {
    if (localT < 0) {
      m.group.visible = false;
      m.impactRingMesh.visible = false;
      return 0;
    }

    if (localT <= 1.0) {
      m.group.visible = true;
      const p = localT * localT * 0.25 + localT * 0.75;
      const wx = THREE.MathUtils.lerp(m.startX, m.endX, p);
      const wy = THREE.MathUtils.lerp(m.startY, m.endY, p);
      const wz = THREE.MathUtils.lerp(m.startZ, m.endZ, p);

      m.group.position.set(wx, wy, wz);
      const dx = m.endX - m.startX;
      const dy = m.endY - m.startY;
      const dz = m.endZ - m.startZ;
      _offsetTmp.set(wx + dx, wy + dy, wz + dz);
      m.group.lookAt(_offsetTmp);
      m.group.rotateY(-Math.PI * 0.5);

      m.rockMesh.rotation.x += safeDt * 5.2;
      m.rockMesh.rotation.z += safeDt * 3.8;
      m.magmaCore.rotation.y -= safeDt * 4.4;
      const corePulse = 1.04 + 0.14 * Math.sin(clockForShader * 18 + m.delay * 9);
      m.magmaCore.scale.setScalar(corePulse);

      m.trailUniforms.uTime.value = clockForShader;
      m.trailUniforms.uOpacity.value = m.isSkyOnly
        ? Math.sin(Math.min(1, localT) * Math.PI) * 0.88
        : Math.min(1, localT * 6.0);

      m.heatRingMesh.visible = !m.isSkyOnly;
      if (m.heatRingMesh.visible) {
        m.heatRingMesh.scale.setScalar(0.95 + 0.22 * Math.sin(clockForShader * 24 + m.delay));
        m.heatMat.opacity = 0.22 * Math.min(1, localT * 4.0);
      }

      if (emitSparseTrail && !m.isSkyOnly) {
        if (localT - m.lastSmokeEmitT > 0.12) {
          m.lastSmokeEmitT = localT;
          emitSmokePuff(wx - dx * 0.04, wy - dy * 0.04, wz - dz * 0.04, 0.7 * smokeScale, 2.5 * smokeScale, 1.4);
        }
        if (localT - m.lastSparkEmitT > 0.075) {
          m.lastSparkEmitT = localT;
          emitSpark(
            wx + (Math.random() - 0.5) * 1.1,
            wy + (Math.random() - 0.5) * 1.1,
            wz + (Math.random() - 0.5) * 1.1,
            (Math.random() - 0.5) * 4.5,
            2.2 + Math.random() * 3.5,
            (Math.random() - 0.5) * 4.5,
          );
        }
      }

      return wy < 14 && !m.isSkyOnly ? 1.0 - wy / 14 : 0;
    }

    m.group.visible = false;
    if (!m.isSkyOnly && !m.impacted) {
      m.impacted = true;
      triggerImpactBurst(m.endX, m.endY, m.endZ, impactFlashStrength, smokeScale);
      onSlotImpact?.(m);
    }

    if (!m.isSkyOnly) {
      const postT = postElapsed / 0.95;
      if (postT >= 0 && postT <= 1.0) {
        m.impactRingMesh.visible = true;
        m.impactRingMesh.position.set(m.endX, m.endY + 0.14, m.endZ);
        m.impactRingMesh.scale.setScalar((1.0 + postT * 5.2) * m.scale);
        m.impactRingMat.opacity = (1.0 - postT) * 0.72;
      } else {
        m.impactRingMesh.visible = false;
      }
    } else {
      m.impactRingMesh.visible = false;
    }
    return 0;
  };

  const updateMeteors = (
    actClock: number,
    active: boolean,
    dt = 0.016,
    onImpact?: (wx: number, wy: number, wz: number, isHouse: boolean) => void,
  ): MeteorStepFeedback => {
    meteorsGroup.visible = active;
    if (!active) {
      activeFlashIntensity = Math.max(0, activeFlashIntensity - dt * 4);
      feedbackOut.shakeX = 0;
      feedbackOut.shakeY = 0;
      feedbackOut.shakeRoll = 0;
      feedbackOut.flashIntensity = 0;
      return feedbackOut;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    activeFlashIntensity = Math.max(0, activeFlashIntensity - safeDt * 2.2);

    let maxFlybyProximity = 0;
    for (const m of meteorSlots) {
      const localT = (actClock - m.delay) / m.duration;
      const postElapsed = actClock - (m.delay + m.duration);
      const prox = animateMeteorMotion(m, localT, postElapsed, actClock, safeDt, true, 1.0, 1.0, (slot) => {
        onImpact?.(slot.endX, slot.endY, slot.endZ, slot.isHouse);
      });
      maxFlybyProximity = Math.max(maxFlybyProximity, prox);
    }

    stepParticles(safeDt);

    const shakeAmp = Math.min(0.40, activeFlashIntensity * 0.25 + maxFlybyProximity * 0.14);
    feedbackOut.shakeX = Math.sin(actClock * 47.0) * shakeAmp * 0.65;
    feedbackOut.shakeY = Math.cos(actClock * 53.0) * shakeAmp * 0.55;
    feedbackOut.shakeRoll = Math.sin(actClock * 31.0) * shakeAmp * 0.04;
    feedbackOut.flashIntensity = activeFlashIntensity;
    return feedbackOut;
  };

  const updateGameplayMeteors = (
    elapsed: number,
    dt: number,
    playerZ: number,
    active: boolean,
    onSideImpact?: (wx: number, wy: number, wz: number, strength: number) => void,
  ): MeteorStepFeedback => {
    meteorsGroup.visible = active;
    if (!active) {
      activeFlashIntensity = Math.max(0, activeFlashIntensity - dt * 3.5);
      feedbackOut.shakeX = 0;
      feedbackOut.shakeY = 0;
      feedbackOut.shakeRoll = 0;
      feedbackOut.flashIntensity = 0;
      return feedbackOut;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    activeFlashIntensity = Math.max(0, activeFlashIntensity - safeDt * 2.4);

    let maxFlybyProximity = 0;
    for (let i = 0; i < gameplayMeteors.length; i++) {
      const m = gameplayMeteors[i];
      const shifted = Math.max(0, elapsed - m.delay);
      const cycleIdx = Math.floor(shifted / m.cyclePeriod);
      const cycleTime = shifted - cycleIdx * m.cyclePeriod;

      // Novo ciclo: reposiciona em relacao ao playerZ garantindo que NUNCA atinja a pista central (-8.5..+8.5)
      if (cycleIdx !== m.lastCycleIndex) {
        m.lastCycleIndex = cycleIdx;
        m.impacted = false;
        m.lastSmokeEmitT = -1;
        m.lastSparkEmitT = -1;
        const side = (i + cycleIdx) % 2 === 0 ? -1 : 1;
        const hash = Math.sin((cycleIdx + 1) * 19.37 + i * 7.13) * 0.5 + 0.5;
        if (m.isSkyOnly) {
          m.endX = side * (22 + hash * 42);
          m.endY = 20 + hash * 18;
          m.endZ = playerZ - (125 + hash * 125);
          m.startX = m.endX - side * (28 + hash * 22);
          m.startY = 66 + hash * 22;
          m.startZ = m.endZ - 35;
        } else {
          // Lateral de casas/flancos: abs(endX) sempre >= 14.0
          m.endX = side * (14.0 + hash * 8.5);
          m.endY = 2.0 + hash * 2.4;
          m.endZ = playerZ + m.baseRelEndZ - hash * 16;
          m.startX = m.endX + side * (16 + hash * 12);
          m.startY = 44 + hash * 14;
          m.startZ = m.endZ - 26;
        }
      }

      const localT = shifted === 0 ? -1 : cycleTime / m.duration;
      const postElapsed = cycleTime - m.duration;
      const prox = animateMeteorMotion(m, localT, postElapsed, elapsed, safeDt, !m.isSkyOnly, 0.85, 0.85, (slot) => {
        onSideImpact?.(slot.endX, slot.endY, slot.endZ, slot.scale);
      });
      maxFlybyProximity = Math.max(maxFlybyProximity, prox);
    }

    stepParticles(safeDt);

    const shakeAmp = Math.min(0.28, activeFlashIntensity * 0.18 + maxFlybyProximity * 0.08);
    feedbackOut.shakeX = Math.sin(elapsed * 44.0) * shakeAmp * 0.6;
    feedbackOut.shakeY = Math.cos(elapsed * 51.0) * shakeAmp * 0.5;
    feedbackOut.shakeRoll = Math.sin(elapsed * 29.0) * shakeAmp * 0.03;
    feedbackOut.flashIntensity = activeFlashIntensity;
    return feedbackOut;
  };

  const updateStatueDestructionMeteors = (
    actClock: number,
    active: boolean,
    dt: number,
    leftSummit: THREE.Vector3,
    rightSummit: THREE.Vector3,
    onSummitImpact?: (side: 'left' | 'right' | 'flank', wx: number, wy: number, wz: number) => void,
  ): MeteorStepFeedback => {
    meteorsGroup.visible = active;
    if (!active) {
      activeFlashIntensity = Math.max(0, activeFlashIntensity - dt * 3.5);
      feedbackOut.shakeX = 0;
      feedbackOut.shakeY = 0;
      feedbackOut.shakeRoll = 0;
      feedbackOut.flashIntensity = 0;
      return feedbackOut;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    activeFlashIntensity = Math.max(0, activeFlashIntensity - safeDt * 1.9);

    let maxProximity = 0;
    for (const m of statueMeteors) {
      if (m.targetSide === 'left') {
        m.endX = leftSummit.x;
        m.endY = leftSummit.y;
        m.endZ = leftSummit.z;
      } else if (m.targetSide === 'right') {
        m.endX = rightSummit.x;
        m.endY = rightSummit.y;
        m.endZ = rightSummit.z;
      }
      const localT = (actClock - m.delay) / m.duration;
      const postElapsed = actClock - (m.delay + m.duration);
      // Fumaça reduzida (0.48) nos cumes para nunca tapar a destruição visível das estátuas ao longe!
      const prox = animateMeteorMotion(m, localT, postElapsed, actClock, safeDt, true, 1.25, 0.48, (slot) => {
        if (slot.targetSide) {
          onSummitImpact?.(slot.targetSide, slot.endX, slot.endY, slot.endZ);
        }
      });
      maxProximity = Math.max(maxProximity, prox);
    }

    stepParticles(safeDt);

    const shakeAmp = Math.min(0.46, activeFlashIntensity * 0.30 + maxProximity * 0.14);
    feedbackOut.shakeX = Math.sin(actClock * 46.0) * shakeAmp * 0.7;
    feedbackOut.shakeY = Math.cos(actClock * 52.0) * shakeAmp * 0.6;
    feedbackOut.shakeRoll = Math.sin(actClock * 30.0) * shakeAmp * 0.045;
    feedbackOut.flashIntensity = activeFlashIntensity;
    return feedbackOut;
  };

  const updateBackdropDestructionMeteors = (
    actClock: number,
    active: boolean,
    dt = 0.016,
    onImpact?: (wx: number, wy: number, wz: number, isHouse: boolean) => void,
    statueTargets?: [THREE.Vector3, THREE.Vector3] | null,
  ): MeteorStepFeedback => {
    meteorsGroup.visible = active;
    if (!active) {
      activeFlashIntensity = Math.max(0, activeFlashIntensity - dt * 3.5);
      feedbackOut.shakeX = 0;
      feedbackOut.shakeY = 0;
      feedbackOut.shakeRoll = 0;
      feedbackOut.flashIntensity = 0;
      return feedbackOut;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    activeFlashIntensity = Math.max(0, activeFlashIntensity - safeDt * 2.1);

    let maxProximity = 0;
    for (let i = 0; i < gameplayMeteors.length; i++) {
      const m = gameplayMeteors[i];
      const fastPeriod = 1.65 + (i % 4) * 0.28;
      const delayOffset = (i * 0.19) % 1.1;
      const shifted = Math.max(0, actClock - delayOffset);
      const cycleIdx = Math.floor(shifted / fastPeriod);
      const cycleTime = shifted - cycleIdx * fastPeriod;

      if (cycleIdx !== m.lastCycleIndex) {
        m.lastCycleIndex = cycleIdx;
        m.impacted = false;
        m.lastSmokeEmitT = -1;
        m.lastSparkEmitT = -1;
        const side = (i + cycleIdx) % 2 === 0 ? -1 : 1;
        const hash = Math.sin((cycleIdx + 1) * 23.17 + i * 11.43) * 0.5 + 0.5;
        const hitRoad = (i + cycleIdx) % 3 === 0;
        m.isHouse = !hitRoad;
        if (hitRoad) {
          // Atinge a rua atrás do Caramelo do Mal (+Z = 14..58)
          m.endX = (hash - 0.5) * 6.8;
          m.endY = 0.25;
          m.endZ = 14.0 + hash * 44.0;
          m.startX = m.endX + side * (10.0 + hash * 12.0);
          m.startY = 38.0 + hash * 14.0;
          m.startZ = m.endZ + 22.0;
        } else {
          // Atinge diretamente as casas nas laterais da rua (+Z = 16..68)
          m.endX = side * (10.5 + hash * 5.8);
          m.endY = 1.8 + hash * 2.8;
          m.endZ = 16.0 + hash * 52.0;
          m.startX = m.endX + side * (14.0 + hash * 12.0);
          m.startY = 40.0 + hash * 14.0;
          m.startZ = m.endZ + 24.0;
        }
      }

      const dur = 0.72 + (i % 3) * 0.11;
      const localT = shifted <= 0 ? -1 : cycleTime / dur;
      const postElapsed = cycleTime - dur;
      const prox = animateMeteorMotion(m, localT, postElapsed, actClock, safeDt, true, 1.05, 0.92, (slot) => {
        onImpact?.(slot.endX, slot.endY, slot.endZ, slot.isHouse);
      });
      maxProximity = Math.max(maxProximity, prox);
    }

    // Meteoros colossais riscando o céu e atingindo DIRETO as 2 estátuas do diabo nas montanhas
    if (statueTargets) {
      const [leftTarget, rightTarget] = statueTargets;
      for (let sIdx = 0; sIdx < statueMeteors.length; sIdx++) {
        const sm = statueMeteors[sIdx];
        if (!sm.isSkyOnly) {
          const useLeft = sm.targetSide === 'left' || (sm.targetSide === 'flank' && sIdx % 2 === 1);
          const tPos = useLeft ? leftTarget : rightTarget;
          const xOffset = sm.targetSide === 'flank' ? Math.sign(tPos.x || (useLeft ? -1 : 1)) * 4.2 : 0;
          const yOffset = sm.targetSide === 'flank' ? -9.0 : 1.0;
          sm.endX = tPos.x + xOffset;
          sm.endY = tPos.y + yOffset;
          sm.endZ = tPos.z;
          sm.startX = sm.endX - Math.sign(tPos.x || 1) * 14.0;
          sm.startY = sm.endY + 46.0;
          sm.startZ = sm.endZ + 22.0;
        }
        const sDelay = Math.min(2.35, 0.12 + sIdx * 0.36);
        const sDur = 0.92;
        const localT = (actClock - sDelay) / sDur;
        const postElapsed = actClock - (sDelay + sDur);
        const prox = animateMeteorMotion(sm, localT, postElapsed, actClock, safeDt, true, 1.35, 0.62, (slot) => {
          onImpact?.(slot.endX, slot.endY, slot.endZ, true);
        });
        maxProximity = Math.max(maxProximity, prox);
      }
    }

    stepParticles(safeDt);

    const shakeAmp = Math.min(0.32, activeFlashIntensity * 0.22 + maxProximity * 0.11);
    feedbackOut.shakeX = Math.sin(actClock * 46.0) * shakeAmp * 0.65;
    feedbackOut.shakeY = Math.cos(actClock * 54.0) * shakeAmp * 0.55;
    feedbackOut.shakeRoll = Math.sin(actClock * 31.0) * shakeAmp * 0.038;
    feedbackOut.flashIntensity = activeFlashIntensity;
    return feedbackOut;
  };

  const animatePortal3dRig = (elapsed: number, effMix: number, showBeam: boolean) => {
    exitPortalUniforms.uTime.value = elapsed;
    exitPortalUniforms.uMix.value = effMix;
    const clampedMix = Math.min(1.0, effMix);
    portalDarkBackMat.opacity = 0.92 * clampedMix;
    portalRimMat.opacity = 0.94 * clampedMix;
    portalGyroAMat.opacity = 0.78 * clampedMix;
    portalGyroBMat.opacity = 0.74 * clampedMix;
    portalArcMat.opacity = 0.85 * clampedMix;

    portalGyroATorus.rotation.x = 0.46 + Math.sin(elapsed * 1.15) * 0.14;
    portalGyroATorus.rotation.y = -0.34 + elapsed * 1.45;
    portalGyroATorus.rotation.z = elapsed * 0.95;

    portalGyroBTorus.rotation.x = -0.42 + Math.cos(elapsed * 0.95) * 0.14;
    portalGyroBTorus.rotation.y = 0.50 - elapsed * 1.15;
    portalGyroBTorus.rotation.z = -elapsed * 1.25;

    portalArcSpinner.rotation.z = elapsed * 2.35;
    exitBeamMesh.visible = showBeam && effMix > 0.05;

    for (const sp of portalSparks) {
      const a = sp.angleOffset + elapsed * sp.speed;
      const pulseR = sp.radius + Math.sin(elapsed * 3.2 + sp.phase) * 0.25;
      sp.mesh.position.set(
        Math.cos(a) * pulseR,
        Math.sin(a) * pulseR,
        Math.sin(elapsed * 4.5 + sp.phase) * sp.zAmp,
      );
      sp.mesh.rotation.z = a + Math.PI * 0.5;
      const flicker = 0.55 + 0.45 * Math.sin(elapsed * 11.0 + sp.phase);
      sp.mat.opacity = Math.min(0.95, effMix * flicker);
    }
  };

  const updateExitLight = (elapsed: number, active: boolean, zPos: number, flashMix: number) => {
    const vis = active && flashMix > 0.01;
    exitLightGroup.visible = vis;
    portalGroundGlowMesh.visible = false;
    if (!vis) return;
    exitLightGroup.position.set(0, 0, zPos);
    exitLightGroup.rotation.set(0, 0, 0);
    exitLightGroup.scale.setScalar(1);
    exitPortalCorePivot.position.set(0, 6.4, 0);
    animatePortal3dRig(elapsed, Math.min(1, flashMix), true);
  };

  const updateExitLightAt = (
    elapsed: number,
    active: boolean,
    posX: number,
    posY: number,
    posZ: number,
    openScale01: number,
    flashMix: number,
    lookAtPos: THREE.Vector3 | null = null,
    showBeam = false,
    groundY: number | null = null,
  ) => {
    // Efeito de luz piscando e se apagando lentamente sem corte seco
    let effMix = Math.min(1.25, flashMix);
    if (effMix < 0.78) {
      const slowWave = 0.62 + 0.38 * Math.sin(elapsed * 13.5);
      const fineFlicker = 0.80 + 0.20 * Math.cos(elapsed * 29.0);
      effMix *= Math.max(0.06, slowWave * fineFlicker);
    }
    const s = Math.max(0.001, openScale01);
    const vis = active && effMix > 0.003 && openScale01 > 0.003;
    exitLightGroup.visible = vis;
    portalGroundGlowMesh.visible = vis && groundY !== null;
    if (!vis) return;

    exitLightGroup.position.set(posX, posY, posZ);
    exitPortalCorePivot.position.set(0, 0, 0);
    exitLightGroup.scale.setScalar(s);
    if (lookAtPos) {
      exitLightGroup.lookAt(lookAtPos);
    } else {
      exitLightGroup.rotation.set(0, 0, 0);
    }
    if (groundY !== null) {
      portalGroundGlowMesh.position.set(posX, groundY, posZ);
      portalGroundGlowMesh.scale.setScalar(0.45 + 0.75 * Math.min(1.3, s));
    }
    animatePortal3dRig(elapsed, effMix, showBeam);
  };

  const updateCristoBacklight = (
    elapsed: number,
    active: boolean,
    intensityMix: number,
    cristoWorldPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
  ) => {
    cristoBacklightGroup.visible = active && intensityMix > 0.01;
    if (!cristoBacklightGroup.visible) return;

    // Posiciona o disco solar e god-rays diretamente atrás do Cristo na linha de visão da câmera
    _camDir.subVectors(cristoWorldPos, cameraPos).normalize();
    _worldTmp.copy(cristoWorldPos).addScaledVector(_camDir, 18.0);
    _worldTmp.y += 4.5;
    cristoBacklightGroup.position.copy(_worldTmp);
    cristoBacklightGroup.lookAt(cameraPos);

    sunCoronaUniforms.uTime.value = elapsed;
    sunCoronaUniforms.uIntensity.value = THREE.MathUtils.clamp(intensityMix, 0, 1.25);

    for (const gr of godRays) {
      const shimmer = 0.78 + 0.22 * Math.sin(elapsed * 1.45 + gr.phase);
      gr.mesh.rotation.z = gr.baseRotZ + Math.sin(elapsed * 0.35 + gr.phase) * 0.06;
      gr.uniforms.uOpacity.value = 0.20 * intensityMix * shimmer;
    }

    for (const ml of mistLayers) {
      ml.mesh.position.x = ml.baseX + Math.sin(elapsed * 0.28 + ml.phase) * 14.0;
      ml.uniforms.uOpacity.value = 0.26 * Math.min(1, intensityMix);
    }
  };

  const updateHeavenSouls = (
    mode: 'hidden' | 'heaven_ascend' | 'portal_escape' | 'beach_portal_ascend',
    modeClock: number,
    elapsed: number,
    anchorZ: number,
    portalOrigin: { x: number; y: number; z: number } | null = null,
    cameraPos: THREE.Vector3 | null = null,
  ) => {
    soulsGroup.visible = mode !== 'hidden';
    if (!soulsGroup.visible) return;
    soulsGroup.position.set(0, 0, mode === 'beach_portal_ascend' ? 0 : anchorZ);

    const ox = portalOrigin?.x ?? -5.2;
    const oy = portalOrigin?.y ?? 4.55;
    const oz = portalOrigin?.z ?? -2.8;

    for (let idx = 0; idx < soulSlots.length; idx++) {
      const s = soulSlots[idx];
      if (mode === 'beach_portal_ascend') {
        const localT = modeClock - s.delay;
        if (localT <= 0) {
          s.group.visible = false;
          continue;
        }
        s.group.visible = true;
        // Movimento suave em leque tridimensional (cada alma segue uma direção celeste própria)
        const progress = (localT / s.duration) % 1.0;
        const glide = 1.0 - Math.pow(1.0 - progress, 1.35);
        const arcWave = Math.sin(progress * Math.PI);
        const breezeWave = Math.sin(elapsed * s.waveFreq + s.phase) * s.waveAmp * (0.25 + 0.75 * progress);
        const depthWave = Math.cos(elapsed * (s.waveFreq * 0.85) + s.phase) * (s.waveAmp * 0.55) * progress;

        // Nasce suavemente dentro do portal e se espalha em direções variadas pelo céu e mar
        const px = ox + s.dirX * glide + s.curveX * arcWave + breezeWave;
        const py = oy - 0.15 + s.dirY * Math.pow(progress, 0.86) + Math.sin(progress * Math.PI * 1.15) * 0.85;
        const pz = oz + s.dirZ * glide + s.curveZ * arcWave + depthWave;

        s.group.position.set(px, py, pz);

        // Rosto fofo acompanha suavemente a câmera enquanto o corpinho inclina na direção do voo
        const faceYaw = cameraPos ? Math.atan2(cameraPos.x - px, cameraPos.z - pz) : 0.35;
        const travelBank = THREE.MathUtils.clamp(-s.dirX * 0.016, -0.26, 0.26);
        s.group.rotation.set(
          0.08 + Math.sin(elapsed * 1.4 + s.phase) * 0.05,
          faceYaw + Math.sin(elapsed * 1.2 + s.phase) * 0.16,
          travelBank + Math.cos(elapsed * 1.6 + s.phase) * 0.07,
        );

        const fadeIn = THREE.MathUtils.smoothstep(progress, 0.0, 0.18);
        const fadeOut = 1.0 - THREE.MathUtils.smoothstep(progress, 0.58, 1.0);
        const softAlpha = fadeIn * fadeOut;
        const grow = 0.42 + 0.58 * THREE.MathUtils.smoothstep(progress, 0.0, 0.24);
        const scalePulse = s.scale * grow * (0.94 + 0.06 * Math.sin(elapsed * 2.6 + s.phase));
        s.group.scale.setScalar(scalePulse);
        s.rig.update(progress, elapsed + s.phase, softAlpha);
      } else if (mode === 'heaven_ascend') {
        s.group.visible = true;
        const cycle = (modeClock * 0.26 * s.speedMul + s.phase * 0.18) % 1.0;
        const height = 1.6 + cycle * 32.0;
        const spread = 1.0 + cycle * 1.45;
        s.group.position.set(
          s.baseX * spread + Math.sin(elapsed * 2.2 + s.phase) * 0.85,
          height,
          s.baseZ - cycle * 18.0,
        );
        s.group.rotation.set(0, Math.sin(elapsed * 1.6 + s.phase) * 0.22, 0);
        const fadeIn = Math.min(1, cycle * 4.5);
        const fadeOut = Math.min(1, (1.0 - cycle) * 3.0);
        s.group.scale.setScalar(s.scale * (0.85 + cycle * 0.35));
        s.rig.update(cycle, elapsed + s.phase, fadeIn * fadeOut);
      } else {
        s.group.visible = true;
        const cycle = Math.min(1.0, modeClock * 0.55 * s.speedMul + (s.phase % 0.35));
        const tx = Math.sin(cycle * Math.PI * 1.4 + s.phase) * (1.2 + (1 - cycle) * 4.5);
        const ty = THREE.MathUtils.lerp(1.8 + (s.phase % 2), 6.2, cycle);
        const tz = THREE.MathUtils.lerp(s.baseZ + 12.0, -32.0, cycle);
        s.group.position.set(tx, ty, tz);
        const op = (1.0 - Math.pow(cycle, 3)) * 0.92;
        s.group.scale.setScalar(s.scale * (1.0 - cycle * 0.45));
        s.rig.update(cycle, elapsed + s.phase, op);
      }
    }
  };

  const updateBokehMotes = (
    elapsed: number,
    active: boolean,
    mix: number,
    cameraPos: THREE.Vector3,
    cameraQuat: THREE.Quaternion,
  ) => {
    bokehMotesGroup.visible = active && mix > 0.01;
    if (!bokehMotesGroup.visible) return;
    bokehMotesGroup.position.copy(cameraPos);
    bokehMotesGroup.quaternion.copy(cameraQuat);

    for (const bm of bokehMotes) {
      const dx = Math.sin(elapsed * 0.75 + bm.driftPhase) * bm.driftAmp;
      const dy = Math.cos(elapsed * 0.62 + bm.driftPhase) * bm.driftAmp;
      bm.mesh.position.set(bm.localOffset.x + dx, bm.localOffset.y + dy, bm.localOffset.z);
      const pulse = 0.88 + 0.16 * Math.sin(elapsed * 1.8 + bm.driftPhase);
      bm.mesh.scale.setScalar(bm.baseScale * pulse);
      bm.uniforms.uOpacity.value = 0.32 * mix;
    }
  };

  const updateClosingPortal = (
    elapsed: number,
    active: boolean,
    openMix: number,
    posX: number,
    posY: number,
    posZ: number,
  ) => {
    portalClosingGroup.visible = active && openMix > 0.008;
    if (!portalClosingGroup.visible) return;

    const clampedOpen = THREE.MathUtils.clamp(openMix, 0, 1);
    portalClosingGroup.position.set(posX, posY, posZ);
    const shrinkScale = 0.08 + Math.pow(clampedOpen, 0.72) * 1.15;
    vortexMesh.scale.setScalar(shrinkScale);
    warpRingMesh.scale.setScalar(shrinkScale * (1.0 + 0.08 * Math.sin(elapsed * 12)));

    vortexUniforms.uTime.value = elapsed;
    vortexUniforms.uOpenMix.value = clampedOpen;
    warpRingUniforms.uTime.value = elapsed;
    warpRingUniforms.uOpenMix.value = clampedOpen;

    // Partículas vermelhas e pretas espiralando PARA DENTRO do vórtice
    for (const sp of suctionParticles) {
      const progress = (sp.radiusFrac + elapsed * sp.speed * 0.65) % 1.0; // 0 = longe, 1 = sugada no centro
      const radial = (1.0 - progress) * 14.5 * shrinkScale;
      const spinAngle = sp.angle + progress * Math.PI * 3.4 + elapsed * 2.2;
      const px = Math.cos(spinAngle) * radial;
      const py = Math.sin(spinAngle) * radial;
      const pz = (1.0 - progress) * sp.zJitter;
      sp.mesh.position.set(px, py, pz);
      sp.mesh.lookAt(portalClosingGroup.position);
      const stretch = 0.7 + progress * 2.1;
      sp.mesh.scale.set(sp.baseScale * 0.8, sp.baseScale * 0.8, sp.baseScale * stretch);
      sp.mat.opacity = Math.sin(progress * Math.PI) * clampedOpen * (sp.isDarkVoid ? 0.88 : 0.96);
    }

    // Descargas elétricas crepitando
    for (const arc of energyArcs) {
      const flicker = Math.sin(elapsed * 32.0 + arc.phase) * Math.cos(elapsed * 19.0 - arc.phase);
      const visible = flicker > -0.15;
      arc.mesh.visible = visible;
      if (!visible) continue;
      const ang = arc.baseAngle + elapsed * arc.speed;
      const r = 7.4 * arc.radiusFrac * shrinkScale;
      arc.mesh.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0.35);
      arc.mesh.rotation.z = ang + Math.PI * 0.5 + flicker * 0.45;
      arc.mesh.scale.set(shrinkScale * (0.7 + Math.abs(flicker) * 0.8), shrinkScale, 1);
      arc.mat.opacity = clampedOpen * (0.45 + Math.abs(flicker) * 0.55);
    }
  };

  const updateLandingDust = (
    impactClock: number,
    active: boolean,
    posX: number,
    posY: number,
    posZ: number,
  ) => {
    landingDustGroup.visible = active && impactClock >= 0 && impactClock <= 1.25;
    if (!landingDustGroup.visible) return;
    landingDustGroup.position.set(posX, posY + 0.08, posZ);
    const u = Math.min(1, impactClock / 1.25);
    const easeOut = 1 - Math.pow(1 - u, 2.5);
    for (const d of landingDustSlots) {
      const r = 0.25 + easeOut * d.speed;
      d.mesh.position.set(Math.cos(d.angle) * r, easeOut * 0.55, Math.sin(d.angle) * r);
      const s = 0.65 + easeOut * 1.45;
      d.mesh.scale.setScalar(s);
      d.mat.opacity = (1 - u) * 0.62;
    }
  };

  const getWarmupTextures = (): THREE.Texture[] => {
    const set = new Set<THREE.Texture>([heatGlowTex]);
    root.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        const std = m as THREE.MeshBasicMaterial;
        if (std.map) set.add(std.map);
      }
    });
    return Array.from(set);
  };

  const prepareForShaderWarmup = (): (() => void) => {
    const saved: Array<{ obj: THREE.Object3D; vis: boolean }> = [];
    const show = (obj: THREE.Object3D | undefined | null) => {
      if (!obj) return;
      saved.push({ obj, vis: obj.visible });
      obj.visible = true;
    };

    show(root);
    show(meteorsGroup);
    for (const pool of [meteorSlots, gameplayMeteors, statueMeteors]) {
      const slot = pool[0];
      if (slot) {
        show(slot.group);
        show(slot.heatRingMesh);
        show(slot.impactRingMesh);
      }
    }
    show(smokePool[0]?.mesh);
    show(sparkPool[0]?.mesh);
    show(debrisPool[0]?.mesh);
    show(exitLightGroup);
    show(portalGroundGlowMesh);
    show(cristoBacklightGroup);
    show(soulsGroup);
    show(soulSlots[0]?.group);
    show(bokehMotesGroup);
    show(bokehMotes[0]?.mesh);
    show(portalClosingGroup);
    show(suctionParticles[0]?.mesh);
    show(energyArcs[0]?.mesh);
    show(landingDustGroup);
    show(landingDustSlots[0]?.mesh);

    return () => {
      for (let i = saved.length - 1; i >= 0; i--) {
        saved[i].obj.visible = saved[i].vis;
      }
    };
  };

  const dispose = () => {
    reset();
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {}
    }
  };

  return {
    root,
    exitLightGroup,
    portalClosingGroup,
    soulsGroup,
    meteorsGroup,
    cristoBacklightGroup,
    bokehMotesGroup,
    landingDustGroup,
    reset,
    updateMeteors,
    updateGameplayMeteors,
    updateStatueDestructionMeteors,
    updateBackdropDestructionMeteors,
    updateExitLight,
    updateExitLightAt,
    updateCristoBacklight,
    updateHeavenSouls,
    updateBokehMotes,
    updateClosingPortal,
    updateLandingDust,
    getWarmupTextures,
    prepareForShaderWarmup,
    dispose,
  };
}
