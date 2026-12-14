import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMotoInstance, type MotoInstance } from '../../services/motoModelLoader';
import {
  MOTOBOYS_CATALOG,
  createMotoboyInstance,
  type MotoboyCharacterId,
  type MotoboyInstance,
} from '../../services/motoboyModelLoader';
import {
  createCarameloInstance,
  type CarameloInstance,
} from '../../services/carameloModelLoader';
import { HOUSE_VARIATIONS } from '../../game/rules';
import { detectDevicePerformanceProfile } from '../../services/devicePerformance';
import {
  createPainterlySkyTexture,
  createSidewalkTexture,
  createStreetRoadBumpTexture,
  createStreetRoadTexture,
  getHandPaintedDoorTexture,
  getHandPaintedGarageGateTexture,
  getHandPaintedRoofTexture,
  getHandPaintedWallTexture,
  getHandPaintedWindowTexture,
} from '../../game/textures';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { sound } from '../../services/soundEffects';
import { useI18n } from '../../i18n';

const MIN_SHOWROOM_ZOOM = 2.25;
const MAX_SHOWROOM_ZOOM = 4.65;
const MIN_FULLSCREEN_ZOOM = 1.55;
const MAX_FULLSCREEN_ZOOM = 5.35;

export type GarageShowroomMode = 'motos' | 'motoboys' | 'caramelos';

interface SharedShowroomTextureCache {
  skyTex: THREE.Texture;
  roadTex: THREE.Texture;
  roadBump: THREE.Texture;
  sidewalkTex: THREE.Texture;
  contactShadowTex: THREE.CanvasTexture;
}

let _sharedShowroomTexCache: SharedShowroomTextureCache | null = null;

function getSharedShowroomTextures(maxAniso: number): SharedShowroomTextureCache {
  if (_sharedShowroomTexCache) return _sharedShowroomTexCache;

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sgrad = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sgrad.addColorStop(0, 'rgba(15, 10, 5, 0.65)');
  sgrad.addColorStop(0.65, 'rgba(15, 10, 5, 0.28)');
  sgrad.addColorStop(1, 'rgba(15, 10, 5, 0.0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);

  _sharedShowroomTexCache = {
    skyTex: createPainterlySkyTexture('sunset_dramatic'),
    roadTex: createStreetRoadTexture(maxAniso),
    roadBump: createStreetRoadBumpTexture(maxAniso),
    sidewalkTex: createSidewalkTexture(maxAniso),
    contactShadowTex: new THREE.CanvasTexture(shadowCanvas),
  };
  return _sharedShowroomTexCache;
}

interface Garage3DShowroomProps {
  motoId: string;
  mode?: GarageShowroomMode;
  selectedMotoboyId?: MotoboyCharacterId;
  selectedCarameloId?: string;
  riderId?: MotoboyCharacterId | null;
  onSelectMotoboy?: (id: MotoboyCharacterId) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  className?: string;
}

interface PooledShowroomWebGL {
  renderer: THREE.WebGLRenderer;
  antialias: boolean;
  envTexture: THREE.Texture | null;
}

let pooledShowroomWebGL: PooledShowroomWebGL | null = null;

function getPooledShowroomWebGL(
  antialias: boolean,
  lowCostMode: boolean
): PooledShowroomWebGL {
  if (pooledShowroomWebGL && pooledShowroomWebGL.antialias === antialias) {
    if (!lowCostMode && !pooledShowroomWebGL.envTexture) {
      const pmrem = new THREE.PMREMGenerator(pooledShowroomWebGL.renderer);
      pooledShowroomWebGL.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }
    return pooledShowroomWebGL;
  }
  if (pooledShowroomWebGL) {
    pooledShowroomWebGL.envTexture?.dispose();
    pooledShowroomWebGL.renderer.dispose();
    pooledShowroomWebGL = null;
  }
  const renderer = new THREE.WebGLRenderer({
    antialias,
    powerPreference: 'high-performance',
  });
  renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let envTexture: THREE.Texture | null = null;
  if (!lowCostMode) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  pooledShowroomWebGL = { renderer, antialias, envTexture };
  return pooledShowroomWebGL;
}

/**
 * Pré-aquece o contexto WebGL e as texturas compartilhadas da Garagem em tempo ocioso do lobby,
 * evitando o travamento (~350-500ms) de criação do contexto no primeiro clique em GARAGEM ou CARAMELOS.
 */
export function prewarmShowroomWebGLIdle(): void {
  if (pooledShowroomWebGL || typeof document === 'undefined') return;
  const deviceProfile = detectDevicePerformanceProfile();
  let storedPreset: string | null = null;
  try {
    storedPreset = localStorage.getItem('caramelo_graphics_preset');
  } catch {}
  const lowCostMode =
    deviceProfile.isMobile || deviceProfile.isSoftwareGl || storedPreset === 'low';
  const pooled = getPooledShowroomWebGL(!lowCostMode, lowCostMode);
  getSharedShowroomTextures(lowCostMode ? 1 : 4);
  if (!deviceProfile.isMobile) {
    try {
      const warmScene = new THREE.Scene();
      const warmCam = new THREE.PerspectiveCamera(38, 1, 0.2, 20);
      warmCam.position.set(0, 0, 2);
      const warmMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.1),
        new THREE.MeshLambertMaterial({ color: 0xf59e0b })
      );
      warmScene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 1));
      warmScene.add(warmMesh);
      pooled.renderer.setSize(32, 32, false);
      pooled.renderer.compile(warmScene, warmCam);
      pooled.renderer.render(warmScene, warmCam);
      warmMesh.geometry.dispose();
      (warmMesh.material as THREE.Material).dispose();
    } catch {}
  }
}

async function compileObjectNonBlocking(
  renderer: THREE.WebGLRenderer,
  object: THREE.Object3D,
  camera: THREE.Camera,
  targetScene?: THREE.Scene
): Promise<void> {
  const maybeAsync = (
    renderer as THREE.WebGLRenderer & {
      compileAsync?: (o: THREE.Object3D, c: THREE.Camera, s?: THREE.Scene) => Promise<void>;
    }
  ).compileAsync;
  if (typeof maybeAsync === 'function') {
    await maybeAsync.call(renderer, object, camera, targetScene);
  }
}

export const Garage3DShowroom: React.FC<Garage3DShowroomProps> = ({
  motoId,
  mode = 'motos',
  selectedMotoboyId = 'motoboy_1',
  selectedCarameloId = 'caramelo_default',
  riderId = null,
  onSelectMotoboy,
  isFullscreen = false,
  onToggleFullscreen,
  className = '',
}) => {
  const { tr } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [loadingMoto, setLoadingMoto] = useState(true);
  const [loadingCaramelo, setLoadingCaramelo] = useState(false);
  const [loadingMotoboys, setLoadingMotoboys] = useState(true);
  const [autoSpin, setAutoSpin] = useState(true);
  const [sceneBootCount, setSceneBootCount] = useState(0);

  const motoTurntableRef = useRef<THREE.Group | null>(null);
  const motoboyStageHolderRef = useRef<THREE.Group | null>(null);
  const carameloStageHolderRef = useRef<THREE.Group | null>(null);
  const activeMotoRef = useRef<MotoInstance | null>(null);
  const activeMotoboyRef = useRef<MotoboyInstance | null>(null);
  const activeCarameloRef = useRef<CarameloInstance | null>(null);
  const motoCacheRef = useRef<Map<string, MotoInstance>>(new Map());
  const motoboyCacheRef = useRef<Map<MotoboyCharacterId, MotoboyInstance>>(new Map());
  const carameloCacheRef = useRef<Map<string, CarameloInstance>>(new Map());
  const showroomRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const showroomSceneRef = useRef<THREE.Scene | null>(null);
  const showroomCameraRef = useRef<THREE.Camera | null>(null);
  const autoSpinRef = useRef(true);
  const modeRef = useRef<GarageShowroomMode>(mode);
  const selectedMotoboyRef = useRef<MotoboyCharacterId>(selectedMotoboyId);
  const selectedCarameloRef = useRef<string>(selectedCarameloId);
  const riderIdRef = useRef<MotoboyCharacterId | null>(riderId);
  const onSelectMotoboyRef = useRef(onSelectMotoboy);
  const turntableAngleRef = useRef(-0.62);
  const pilotAngleRef = useRef(0.0);
  const treadmillAngleRef = useRef(Math.PI * 0.76);
  const targetZoomRef = useRef(3.72);
  const currentZoomRef = useRef(3.72);
  const targetTiltRef = useRef(0.0);
  const currentTiltRef = useRef(0.0);
  const lastTiltDeltaYRef = useRef(0.0);
  const prevDragYRef = useRef<number | null>(null);
  const pinchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);
  const isFullscreenRef = useRef(isFullscreen);
  const popScaleRef = useRef(1.0);
  const motoboyPopScaleRef = useRef(1.0);
  const carameloPopScaleRef = useRef(1.0);

  autoSpinRef.current = autoSpin;
  modeRef.current = mode;
  selectedMotoboyRef.current = selectedMotoboyId;
  selectedCarameloRef.current = selectedCarameloId;
  riderIdRef.current = riderId;
  onSelectMotoboyRef.current = onSelectMotoboy;
  isFullscreenRef.current = isFullscreen;

  // 1. Monta o Cenário 3D Completo da Vila Tropical (adiado por 1 rAF para abrir a Garagem sem congelamento!)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isDisposed = false;
    let bootFrameId = 0;
    let sceneCleanup: (() => void) | null = null;

    const initScene = () => {
      if (isDisposed || !container) return;
      let animId = 0;

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMaterials.push(m);
      return m;
    };

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 360;
    const deviceProfile = detectDevicePerformanceProfile();
    let storedPreset = 'medium';
    try {
      storedPreset = localStorage.getItem('caramelo_graphics_preset') || storedPreset;
    } catch {}
    const lowCostMode =
      deviceProfile.isMobile || deviceProfile.isSoftwareGl || storedPreset === 'low';

    const pooled = getPooledShowroomWebGL(!lowCostMode, lowCostMode);
    const renderer = pooled.renderer;
    const isFirefoxEngine = deviceProfile.engine === 'firefox';
    const maxShowroomDpr = deviceProfile.isMobile
      ? deviceProfile.tier === 'high'
        ? 1.35
        : 1.1
      : storedPreset === 'low'
      ? 1.15
      : isFirefoxEngine
      ? 1.28
      : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxShowroomDpr));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = lowCostMode
      ? 1
      : Math.min(isFirefoxEngine ? 2 : 4, renderer.capabilities.getMaxAnisotropy() || 2);

    const scene = new THREE.Scene();
    scene.environment = !lowCostMode ? pooled.envTexture : null;
    showroomRendererRef.current = renderer;
    showroomSceneRef.current = scene;

    const fogColor = new THREE.Color('#F7C8A0');
    scene.background = fogColor;
    scene.fog = new THREE.Fog(fogColor, 16, 58);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.15, 120);
    camera.position.set(0, 1.18, currentZoomRef.current);
    camera.lookAt(0, 0.76, 0);
    showroomCameraRef.current = camera;

    // Iluminação de Estúdio Cartoon equilibrada (3 luzes para compilar shaders rapidamente sem engasgos)
    const hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x3f6212, 1.52);
    hemiLight.position.set(0, 25, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    sunLight.position.set(7, 13, 9);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 1.12);
    rimLight.position.set(-7, 6.5, -6);
    scene.add(rimLight);

    const inkLineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: 0x1e1b18,
        transparent: true,
        opacity: 0.78,
      })
    );
    const inkHullMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1e1b18,
        side: THREE.BackSide,
      })
    );

    const addBoxCartoonEdges = (mesh: THREE.Mesh, threshold = 24) => {
      const edges = trackGeo(new THREE.EdgesGeometry(mesh.geometry, threshold));
      const lines = new THREE.LineSegments(edges, inkLineMat);
      mesh.add(lines);
    };

    const addSphereCartoonHull = (mesh: THREE.Mesh, scale = 1.05) => {
      const hull = new THREE.Mesh(mesh.geometry, inkHullMat);
      hull.scale.setScalar(scale);
      mesh.add(hull);
    };

    const { skyTex, roadTex, sidewalkTex, contactShadowTex } =
      getSharedShowroomTextures(maxAniso);

    // Domo de Céu Pintado à Mão
    const skyMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
      })
    );
    const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(55, 24, 14)), skyMat);
    skyDome.position.set(0, -4, -10);
    scene.add(skyDome);

    // Rua de Asfalto Brasileiro + Calçada + Meio-Fio (Lambert leve para compilação instantânea)
    const roadMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: roadTex,
      })
    );
    const roadMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 16)), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, 2.2);
    scene.add(roadMesh);

    const sidewalkMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: sidewalkTex,
      })
    );
    const sidewalkMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.16, 10)), sidewalkMat);
    sidewalkMesh.position.set(0, 0.08, -6.2);
    addBoxCartoonEdges(sidewalkMesh);
    scene.add(sidewalkMesh);

    const curbMat = trackMat(
      new THREE.MeshLambertMaterial({
        color: 0xf8fafc,
      })
    );
    const curbMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.19, 0.28)), curbMat);
    curbMesh.position.set(0, 0.095, -1.12);
    addBoxCartoonEdges(curbMesh);
    scene.add(curbMesh);

    // Sombra de contato compartilhada
    const contactShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
      })
    );

    // =========================================================================
    // PALCO 1: PÓDIO GIRATÓRIO EXCLUSIVO DAS MOTOS (SEM PILOTOS POLUINDO!)
    // =========================================================================
    const motoPodiumGroup = new THREE.Group();
    scene.add(motoPodiumGroup);

    const outerPodiumMat = trackMat(new THREE.MeshToonMaterial({ color: 0x9a3412 }));
    const outerPodium = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.28, 1.38, 0.09, 40)),
      outerPodiumMat
    );
    outerPodium.position.set(0, 0.045, 0.18);
    addBoxCartoonEdges(outerPodium, 28);
    motoPodiumGroup.add(outerPodium);

    const goldRingMat = trackMat(new THREE.MeshToonMaterial({ color: 0xfbbf24 }));
    const goldRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.19, 1.22, 0.105, 40)),
      goldRingMat
    );
    goldRing.position.set(0, 0.05, 0.18);
    motoPodiumGroup.add(goldRing);

    const innerStageMat = trackMat(new THREE.MeshToonMaterial({ color: 0x292524 }));
    const innerStage = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 0.115, 40)),
      innerStageMat
    );
    innerStage.position.set(0, 0.055, 0.18);
    motoPodiumGroup.add(innerStage);

    const motoShadowMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.05, 1.05)),
      contactShadowMat
    );
    motoShadowMesh.rotation.x = -Math.PI / 2;
    motoShadowMesh.position.set(0, 0.116, 0.18);
    motoPodiumGroup.add(motoShadowMesh);

    const motoTurntable = new THREE.Group();
    motoTurntable.name = 'MotoTurntable';
    motoTurntable.position.set(0, 0.115, 0.18);
    motoPodiumGroup.add(motoTurntable);
    motoTurntableRef.current = motoTurntable;

    // =========================================================================
    // FACHADA DE FUNDO: OFICINA DA VILA + CASAS COLORIDAS
    // =========================================================================
    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);

    const specCenter = HOUSE_VARIATIONS[0];
    const specLeft = HOUSE_VARIATIONS[2] || HOUSE_VARIATIONS[0];
    const specRight = HOUSE_VARIATIONS[4] || HOUSE_VARIATIONS[1];

    const centerWallMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedWallTexture(specCenter, false, maxAniso),
      })
    );
    const centerBuilding = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.6, 3.6, 2.4)),
      centerWallMat
    );
    centerBuilding.position.set(0, 1.96, -4.6);
    addBoxCartoonEdges(centerBuilding);
    backdropGroup.add(centerBuilding);

    const clayRoofMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedRoofTexture('#C2410C', 'colonial_clay', maxAniso),
      })
    );
    const centerRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.0, 0.34, 2.9)),
      clayRoofMat
    );
    centerRoof.position.set(0, 3.86, -4.5);
    centerRoof.rotation.x = 0.08;
    addBoxCartoonEdges(centerRoof);
    backdropGroup.add(centerRoof);

    const bayInteriorMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x3b1d0a }));
    const bayInterior = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.3, 2.35, 0.12)),
      bayInteriorMat
    );
    bayInterior.position.set(0, 1.32, -3.38);
    addBoxCartoonEdges(bayInterior);
    backdropGroup.add(bayInterior);

    const gateMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedGarageGateTexture('#0284c7'),
      })
    );
    const rolledGate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.42, 0.52, 0.24)),
      gateMat
    );
    rolledGate.position.set(0, 2.42, -3.32);
    addBoxCartoonEdges(rolledGate);
    backdropGroup.add(rolledGate);

    const signBoardMat = trackMat(new THREE.MeshToonMaterial({ color: 0x7c2d12 }));
    const signBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.56, 0.16)),
      signBoardMat
    );
    signBoard.position.set(0, 3.18, -3.32);
    addBoxCartoonEdges(signBoard);
    backdropGroup.add(signBoard);

    const signTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.0, 0.38, 0.18)),
      goldRingMat
    );
    signTrim.position.set(0, 3.18, -3.31);
    backdropGroup.add(signTrim);

    const leftHouseMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedWallTexture(specLeft, false, maxAniso),
      })
    );
    const leftHouse = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.6, 4.4, 2.6)),
      leftHouseMat
    );
    leftHouse.position.set(-5.25, 2.36, -5.0);
    addBoxCartoonEdges(leftHouse);
    backdropGroup.add(leftHouse);

    const leftRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.9, 0.32, 3.0)),
      clayRoofMat
    );
    leftRoof.position.set(-5.25, 4.68, -4.9);
    leftRoof.rotation.x = 0.06;
    addBoxCartoonEdges(leftRoof);
    backdropGroup.add(leftRoof);

    const winMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedWindowTexture('#0284c7', true, false),
      })
    );
    const leftWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.95, 0.12)), winMat);
    leftWin.position.set(-4.3, 2.9, -3.68);
    addBoxCartoonEdges(leftWin);
    backdropGroup.add(leftWin);

    const doorMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedDoorTexture('#b45309'),
      })
    );
    const leftDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.95, 0.12)), doorMat);
    leftDoor.position.set(-4.3, 1.14, -3.68);
    addBoxCartoonEdges(leftDoor);
    backdropGroup.add(leftDoor);

    const rightHouseMat = trackMat(
      new THREE.MeshLambertMaterial({
        map: getHandPaintedWallTexture(specRight, false, maxAniso),
      })
    );
    const rightHouse = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.6, 3.9, 2.6)),
      rightHouseMat
    );
    rightHouse.position.set(5.25, 2.11, -5.0);
    addBoxCartoonEdges(rightHouse);
    backdropGroup.add(rightHouse);

    const rightRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.9, 0.32, 3.0)),
      clayRoofMat
    );
    rightRoof.position.set(5.25, 4.18, -4.9);
    rightRoof.rotation.x = 0.06;
    addBoxCartoonEdges(rightRoof);
    backdropGroup.add(rightRoof);

    const rightWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.95, 0.12)), winMat);
    rightWin.position.set(4.25, 2.25, -3.68);
    addBoxCartoonEdges(rightWin);
    backdropGroup.add(rightWin);

    const foliageMat1 = trackMat(new THREE.MeshToonMaterial({ color: 0x22c55e }));
    const foliageMat2 = trackMat(new THREE.MeshToonMaterial({ color: 0x16a34a }));
    const bushGeo = trackGeo(new THREE.SphereGeometry(0.55, 14, 12));
    const bushCoords: Array<[number, number, number, number, THREE.Material]> = [
      [-2.85, 0.48, -2.95, 1.0, foliageMat1],
      [-3.35, 0.38, -2.75, 0.78, foliageMat2],
      [2.85, 0.48, -2.95, 1.0, foliageMat1],
      [3.35, 0.38, -2.75, 0.78, foliageMat2],
    ];
    for (const [bx, by, bz, bs, bmat] of bushCoords) {
      const bush = new THREE.Mesh(bushGeo, bmat);
      bush.position.set(bx, by, bz);
      bush.scale.setScalar(bs);
      addSphereCartoonHull(bush, 1.055);
      backdropGroup.add(bush);
    }

    // =========================================================================
    // PALCO 2: GARAGEM DOS PILOTOS (SEM MOTO! SELECIONADO À FRENTE, OUTROS DESFOCADOS ATRÁS!)
    // =========================================================================
    const motoboysStageGroup = new THREE.Group();
    motoboysStageGroup.name = 'MotoboysOnlyStage';
    motoboysStageGroup.visible = false;
    scene.add(motoboysStageGroup);

    const frontSpotlightRingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    const frontSpotlightRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.46, 0.58, 36)),
      frontSpotlightRingMat
    );
    frontSpotlightRing.rotation.x = -Math.PI / 2;
    frontSpotlightRing.position.set(0, 0.012, 0.68);
    motoboysStageGroup.add(frontSpotlightRing);

    const frontSpotlightBorderMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x110c08 }));
    const frontSpotlightBorder = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.58, 0.63, 36)),
      frontSpotlightBorderMat
    );
    frontSpotlightBorder.rotation.x = -Math.PI / 2;
    frontSpotlightBorder.position.set(0, 0.013, 0.68);
    motoboysStageGroup.add(frontSpotlightBorder);

    const mbShadowGeo = trackGeo(new THREE.PlaneGeometry(1.1, 1.1));
    const singlePilotShadow = new THREE.Mesh(mbShadowGeo, contactShadowMat);
    singlePilotShadow.rotation.x = -Math.PI / 2;
    singlePilotShadow.position.set(0, 0.006, 0.56);
    motoboysStageGroup.add(singlePilotShadow);

    const motoboyStageHolder = new THREE.Group();
    motoboyStageHolder.position.set(0, 0, 0.56);
    motoboysStageGroup.add(motoboyStageHolder);
    motoboyStageHolderRef.current = motoboyStageHolder;

    // =========================================================================
    // PALCO 3: CHÃO / PÓDIO LIMPO DOS CARAMELOS EM PÉ COM IDLE NATURAL (SEM ESTEIRA!)
    // =========================================================================
    const treadmillStageGroup = new THREE.Group();
    treadmillStageGroup.name = 'CarameloGroundStage';
    treadmillStageGroup.position.set(0, 0.01, 0.22);
    treadmillStageGroup.rotation.y = treadmillAngleRef.current;
    treadmillStageGroup.visible = false;
    scene.add(treadmillStageGroup);

    const dogGroundShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.35, 1.55)),
      contactShadowMat
    );
    dogGroundShadow.rotation.x = -Math.PI / 2;
    dogGroundShadow.position.set(0, 0.008, 0.04);
    treadmillStageGroup.add(dogGroundShadow);

    const carameloStageHolder = new THREE.Group();
    carameloStageHolder.position.set(0, 0.012, 0.04);
    treadmillStageGroup.add(carameloStageHolder);
    carameloStageHolderRef.current = carameloStageHolder;

    // Interação de Rotação Manual + Clique nos Pilotos de Fundo
    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let downClientX = 0;

    // Posições de arco para os 4 pilotos desfocados ao fundo
    const bgSlots: Array<[number, number, number]> = [
      [-1.58, -0.92, 0.28],
      [-0.64, -1.24, 0.12],
      [0.64, -1.24, -0.12],
      [1.58, -0.92, -0.28],
    ];

    let activePointerId: number | null = null;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      activePointerId = e.pointerId;
      dragDistance = 0;
      prevX = e.clientX;
      downClientX = e.clientX;
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // Ignora quando o ponteiro não suporta captura direta
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const dx = e.clientX - prevX;
      dragDistance += Math.abs(dx);
      if (modeRef.current === 'caramelos') {
        treadmillAngleRef.current += dx * 0.013;
      } else if (modeRef.current === 'motoboys') {
        pilotAngleRef.current += dx * 0.014;
      } else {
        turntableAngleRef.current += dx * 0.013;
      }
      prevX = e.clientX;
    };

    const onPointerUp = (e?: PointerEvent) => {
      if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
      if (activePointerId !== null) {
        try {
          if (dom.hasPointerCapture(activePointerId)) {
            dom.releasePointerCapture(activePointerId);
          }
        } catch {
          // Safe fallback
        }
      }
      if (
        isDragging &&
        dragDistance < 6 &&
        modeRef.current === 'motoboys' &&
        onSelectMotoboyRef.current
      ) {
        const rect = dom.getBoundingClientRect();
        const relX = (downClientX - rect.left) / Math.max(1, rect.width);
        const curIdx = MOTOBOYS_CATALOG.findIndex((m) => m.id === selectedMotoboyRef.current);
        if (relX < 0.36) {
          const prevIdx = (curIdx - 1 + MOTOBOYS_CATALOG.length) % MOTOBOYS_CATALOG.length;
          pilotAngleRef.current = 0;
          sound.playUiClick('tab');
          onSelectMotoboyRef.current(MOTOBOYS_CATALOG[prevIdx].id);
        } else if (relX > 0.64) {
          const nextIdx = (curIdx + 1) % MOTOBOYS_CATALOG.length;
          pilotAngleRef.current = 0;
          sound.playUiClick('tab');
          onSelectMotoboyRef.current(MOTOBOYS_CATALOG[nextIdx].id);
        }
      }
      isDragging = false;
      activePointerId = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const minZ = isFullscreenRef.current ? MIN_FULLSCREEN_ZOOM : MIN_SHOWROOM_ZOOM;
      const maxZ = isFullscreenRef.current ? MAX_FULLSCREEN_ZOOM : MAX_SHOWROOM_ZOOM;
      targetZoomRef.current = THREE.MathUtils.clamp(
        targetZoomRef.current + e.deltaY * 0.0022,
        minZ,
        maxZ
      );
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    // Loop de Renderização (Zero GC Alloc)
    let lastTime = performance.now();
    let currentLookY = 0.78;

    let stageShadersReady = false;
    void compileObjectNonBlocking(renderer, scene, camera).finally(() => {
      if (!isDisposed) {
        stageShadersReady = true;
      }
    });

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      if (!stageShadersReady) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const curMode = modeRef.current;
      const isCarameloStage = curMode === 'caramelos';
      const isMotoboyStage = curMode === 'motoboys';
      const isMotoStage = curMode === 'motos';

      // Separação 100% limpa entre os 3 palcos da Garagem!
      motoPodiumGroup.visible = isMotoStage;
      motoboysStageGroup.visible = isMotoboyStage;
      treadmillStageGroup.visible = isCarameloStage;

      if (isCarameloStage) {
        // CARAMELO EM PÉ COM AS 4 PATAS FIRMES NO CHÃO E ANIMAÇÃO NATURAL COMPLETA
        // (respiração, rabo abanando suavemente, cabeça virando esquerda/direita, orelhas e piscar de olhos!)
        treadmillStageGroup.rotation.y = treadmillAngleRef.current;

        carameloPopScaleRef.current = THREE.MathUtils.lerp(
          carameloPopScaleRef.current,
          1.0,
          Math.min(1, 12 * dt)
        );
        const s = carameloPopScaleRef.current;
        carameloStageHolder.scale.set(s, s, s);
        carameloStageHolder.rotation.z = 0;

        if (activeCarameloRef.current) {
          // Idle natural apoiado no chão (speed = 0 ativa respiração, abanar de rabo, cabeça, orelhas e piscar!)
          activeCarameloRef.current.update(dt, 0, 0, 0, false);
        }
      } else if (isMotoboyStage) {
        // PALCO EXCLUSIVO DO PILOTO SELECIONADO (Carregado sob demanda, inteiro e centralizado!)
        motoboyPopScaleRef.current = THREE.MathUtils.lerp(
          motoboyPopScaleRef.current,
          1.0,
          Math.min(1, 12 * dt)
        );
        motoboyStageHolder.scale.setScalar(motoboyPopScaleRef.current);
        motoboyStageHolder.rotation.y = pilotAngleRef.current;
        if (activeMotoboyRef.current) {
          activeMotoboyRef.current.setFocusState(true, dt);
          activeMotoboyRef.current.update(dt);
        }
      } else {
        // PALCO EXCLUSIVO DAS MOTOS
        if (autoSpinRef.current && !isDragging) {
          turntableAngleRef.current += dt * 0.55;
        }
        motoTurntable.rotation.y = turntableAngleRef.current;

        popScaleRef.current = THREE.MathUtils.lerp(popScaleRef.current, 1.0, Math.min(1, 12 * dt));
        motoTurntable.scale.setScalar(popScaleRef.current);

        if (activeMotoRef.current) {
          activeMotoRef.current.update(dt, 0, 0, 0);
        }
      }

      const targetLookY = isCarameloStage
        ? selectedCarameloRef.current === 'caramelo_super'
          ? 0.72
          : 0.62
        : isMotoboyStage
        ? 0.92
        : 0.76;
      currentLookY = THREE.MathUtils.lerp(currentLookY, targetLookY, Math.min(1, 8 * dt));

      currentZoomRef.current = THREE.MathUtils.lerp(
        currentZoomRef.current,
        targetZoomRef.current,
        Math.min(1, 10 * dt)
      );
      currentTiltRef.current = THREE.MathUtils.lerp(
        currentTiltRef.current,
        targetTiltRef.current,
        Math.min(1, 10 * dt)
      );
      const tiltDeltaY = Math.sin(currentTiltRef.current) * currentZoomRef.current * 0.42;
      camera.position.y = camera.position.y - lastTiltDeltaYRef.current + tiltDeltaY;
      lastTiltDeltaYRef.current = tiltDeltaY;
      camera.position.z = Math.cos(currentTiltRef.current) * currentZoomRef.current;
      camera.lookAt(0, currentLookY, 0);

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || isDisposed) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 360;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    sceneCleanup = () => {
      isDisposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);

      const disposedSet = new Set<object>();
      const disposeOnce = (inst: { dispose: () => void } | null) => {
        if (!inst || disposedSet.has(inst)) return;
        disposedSet.add(inst);
        inst.dispose();
      };
      disposeOnce(activeMotoRef.current);
      activeMotoRef.current = null;
      disposeOnce(activeMotoboyRef.current);
      activeMotoboyRef.current = null;
      disposeOnce(activeCarameloRef.current);
      activeCarameloRef.current = null;

      for (const m of motoCacheRef.current.values()) disposeOnce(m);
      motoCacheRef.current.clear();
      for (const mb of motoboyCacheRef.current.values()) disposeOnce(mb);
      motoboyCacheRef.current.clear();
      for (const dog of carameloCacheRef.current.values()) disposeOnce(dog);
      carameloCacheRef.current.clear();

      scene.clear();
      for (const g of disposableGeometries) g.dispose();
      for (const m of disposableMaterials) m.dispose();
      showroomRendererRef.current = null;
      showroomSceneRef.current = null;
      showroomCameraRef.current = null;

      // Mantém o WebGLRenderer em pool para reabrir a Garagem instantaneamente sem recompilar shaders!
      if (dom.parentElement) {
        dom.parentElement.removeChild(dom);
      }
    };

    setSceneBootCount((n) => n + 1);
    };

    bootFrameId = requestAnimationFrame(() => {
      initScene();
    });

    return () => {
      isDisposed = true;
      cancelAnimationFrame(bootFrameId);
      sceneCleanup?.();
    };
  }, []);

  // Ajusta o zoom e ângulo ao alternar entre as 3 abas limpas da Garagem (modelos inteiros, sem cortes na cabeça ou rodas!)
  useEffect(() => {
    if (mode === 'caramelos') {
      treadmillAngleRef.current = Math.PI - 0.36;
      targetZoomRef.current = selectedCarameloRef.current === 'caramelo_super' ? 3.04 : 2.85;
    } else if (mode === 'motoboys') {
      pilotAngleRef.current = 0;
      targetZoomRef.current = 3.28;
    } else {
      targetZoomRef.current = 3.72;
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'caramelos') {
      targetZoomRef.current = selectedCarameloId === 'caramelo_super' ? 3.04 : 2.85;
    }
  }, [selectedCarameloId, mode]);

  useEffect(() => {
    pilotAngleRef.current = 0;
  }, [selectedMotoboyId]);

  const touchLruInstance = <K, V extends { root: THREE.Group; dispose: () => void }>(
    cache: Map<K, V>,
    key: K,
    instance: V,
    maxEntries = 5
  ) => {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, instance);
    while (cache.size > maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = cache.get(oldestKey);
      cache.delete(oldestKey);
      if (oldest) {
        if (oldest.root.parent) oldest.root.parent.remove(oldest.root);
        oldest.dispose();
      }
    }
  };

  // 2. Carregamento Sob Demanda com Cache LRU da Moto (troca instantânea na Garagem!)
  useEffect(() => {
    const turntable = motoTurntableRef.current;
    if (mode !== 'motos') {
      if (activeMotoRef.current && turntable) {
        turntable.remove(activeMotoRef.current.root);
        activeMotoRef.current = null;
      }
      setLoadingMoto(false);
      return;
    }

    const cached = motoCacheRef.current.get(motoId);
    if (cached && turntable) {
      if (activeMotoRef.current && activeMotoRef.current !== cached) {
        turntable.remove(activeMotoRef.current.root);
      }
      touchLruInstance(motoCacheRef.current, motoId, cached, 5);
      activeMotoRef.current = cached;
      cached.root.position.set(0, 0, 0);
      turntable.add(cached.root);
      popScaleRef.current = 0.90;
      setLoadingMoto(false);
      return;
    }

    let cancelled = false;
    setLoadingMoto(true);

    createMotoInstance(motoId, {
      scale: 1.04,
      castShadow: false,
      receiveShadow: false,
      riderId: null,
    })
      .then(async (instance) => {
        if (
          !cancelled &&
          showroomRendererRef.current &&
          showroomCameraRef.current &&
          showroomSceneRef.current
        ) {
          await compileObjectNonBlocking(
            showroomRendererRef.current,
            instance.root,
            showroomCameraRef.current,
            showroomSceneRef.current
          );
        }
        if (cancelled || !motoTurntableRef.current) {
          instance.dispose();
          return;
        }
        const curTable = motoTurntableRef.current;
        if (activeMotoRef.current) {
          curTable.remove(activeMotoRef.current.root);
        }
        touchLruInstance(motoCacheRef.current, motoId, instance, 5);
        activeMotoRef.current = instance;
        instance.root.position.set(0, 0, 0);
        curTable.add(instance.root);
        popScaleRef.current = 0.88;
        setLoadingMoto(false);
      })
      .catch((err) => {
        console.error('[Garage3DShowroom] Erro ao trocar moto:', err);
        if (!cancelled) setLoadingMoto(false);
      });

    return () => {
      cancelled = true;
    };
  }, [motoId, mode, sceneBootCount]);

  // 2B. Carregamento Sob Demanda com Cache LRU do Piloto Selecionado
  useEffect(() => {
    const holder = motoboyStageHolderRef.current;
    if (mode !== 'motoboys') {
      if (activeMotoboyRef.current && holder) {
        holder.remove(activeMotoboyRef.current.root);
        activeMotoboyRef.current = null;
      }
      setLoadingMotoboys(false);
      return;
    }

    const cached = motoboyCacheRef.current.get(selectedMotoboyId);
    if (cached && holder) {
      if (activeMotoboyRef.current && activeMotoboyRef.current !== cached) {
        holder.remove(activeMotoboyRef.current.root);
      }
      touchLruInstance(motoboyCacheRef.current, selectedMotoboyId, cached, 5);
      activeMotoboyRef.current = cached;
      cached.root.position.set(0, 0, 0);
      holder.add(cached.root);
      motoboyPopScaleRef.current = 0.90;
      setLoadingMotoboys(false);
      return;
    }

    let cancelled = false;
    setLoadingMotoboys(true);

    createMotoboyInstance(selectedMotoboyId, { targetHeight: 1.58 })
      .then(async (instance) => {
        if (
          !cancelled &&
          showroomRendererRef.current &&
          showroomCameraRef.current &&
          showroomSceneRef.current
        ) {
          await compileObjectNonBlocking(
            showroomRendererRef.current,
            instance.root,
            showroomCameraRef.current,
            showroomSceneRef.current
          );
        }
        if (cancelled || !motoboyStageHolderRef.current) {
          instance.dispose();
          return;
        }
        const curHolder = motoboyStageHolderRef.current;
        if (activeMotoboyRef.current) {
          curHolder.remove(activeMotoboyRef.current.root);
        }
        touchLruInstance(motoboyCacheRef.current, selectedMotoboyId, instance, 5);
        activeMotoboyRef.current = instance;
        instance.root.position.set(0, 0, 0);
        curHolder.add(instance.root);
        motoboyPopScaleRef.current = 0.88;
        setLoadingMotoboys(false);
      })
      .catch((err) => {
        console.error('[Garage3DShowroom] Erro ao trocar piloto:', err);
        if (!cancelled) setLoadingMotoboys(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMotoboyId, mode, sceneBootCount]);

  // 3. Carregamento Sob Demanda com Cache LRU do Caramelo na Esteira
  useEffect(() => {
    const holder = carameloStageHolderRef.current;
    if (mode !== 'caramelos') {
      if (activeCarameloRef.current && holder) {
        holder.remove(activeCarameloRef.current.root);
        activeCarameloRef.current = null;
      }
      setLoadingCaramelo(false);
      return;
    }

    const cached = carameloCacheRef.current.get(selectedCarameloId);
    if (cached && holder) {
      if (activeCarameloRef.current && activeCarameloRef.current !== cached) {
        holder.remove(activeCarameloRef.current.root);
      }
      touchLruInstance(carameloCacheRef.current, selectedCarameloId, cached, 5);
      activeCarameloRef.current = cached;
      cached.root.position.set(0, 0, 0);
      holder.add(cached.root);
      carameloPopScaleRef.current = 0.90;
      setLoadingCaramelo(false);
      return;
    }

    let cancelled = false;
    setLoadingCaramelo(true);

    createCarameloInstance(selectedCarameloId, { targetHeight: 0.88 })
      .then(async (instance) => {
        if (
          !cancelled &&
          showroomRendererRef.current &&
          showroomCameraRef.current &&
          showroomSceneRef.current
        ) {
          await compileObjectNonBlocking(
            showroomRendererRef.current,
            instance.root,
            showroomCameraRef.current,
            showroomSceneRef.current
          );
        }
        if (cancelled || !carameloStageHolderRef.current) {
          instance.dispose();
          return;
        }
        const curHolder = carameloStageHolderRef.current;
        if (activeCarameloRef.current) {
          curHolder.remove(activeCarameloRef.current.root);
        }
        touchLruInstance(carameloCacheRef.current, selectedCarameloId, instance, 5);
        activeCarameloRef.current = instance;
        instance.root.position.set(0, 0, 0);
        curHolder.add(instance.root);
        carameloPopScaleRef.current = 0.88;
        setLoadingCaramelo(false);
      })
      .catch((err) => {
        console.error('[Garage3DShowroom] Erro ao trocar Caramelo na esteira:', err);
        if (!cancelled) setLoadingCaramelo(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCarameloId, mode, sceneBootCount]);

  const isStageLoading =
    (mode === 'caramelos' && loadingCaramelo) ||
    (mode === 'motoboys' && loadingMotoboys) ||
    (mode === 'motos' && loadingMoto);

  const minZoomBound = isFullscreen ? MIN_FULLSCREEN_ZOOM : MIN_SHOWROOM_ZOOM;
  const maxZoomBound = isFullscreen ? MAX_FULLSCREEN_ZOOM : MAX_SHOWROOM_ZOOM;

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchPointersRef.current.size === 1) {
      prevDragYRef.current = e.clientY;
      prevPinchDistRef.current = null;
    } else if (pinchPointersRef.current.size === 2) {
      const pts = Array.from(pinchPointersRef.current.values());
      prevPinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      prevDragYRef.current = null;
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pinchPointersRef.current.has(e.pointerId)) return;
    pinchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchPointersRef.current.size === 2) {
      const pts = Array.from(pinchPointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevPinchDistRef.current !== null) {
        const delta = prevPinchDistRef.current - dist;
        targetZoomRef.current = THREE.MathUtils.clamp(
          targetZoomRef.current + delta * 0.011,
          minZoomBound,
          maxZoomBound
        );
      }
      prevPinchDistRef.current = dist;
      return;
    }

    if (prevDragYRef.current !== null) {
      const dy = e.clientY - prevDragYRef.current;
      targetTiltRef.current = THREE.MathUtils.clamp(
        targetTiltRef.current + dy * 0.0052,
        -0.24,
        0.54
      );
      prevDragYRef.current = e.clientY;
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchPointersRef.current.delete(e.pointerId);
    if (pinchPointersRef.current.size < 2) {
      prevPinchDistRef.current = null;
    }
    if (pinchPointersRef.current.size === 0) {
      prevDragYRef.current = null;
    }
  };

  return (
    <div className={`relative w-full h-full min-h-[260px] sm:min-h-[330px] select-none touch-none ${className}`}>
      <div
        ref={containerRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerEnd}
        onPointerCancel={handleStagePointerEnd}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Indicador leve apenas durante o carregamento */}
      {isStageLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-amber-950/45 backdrop-blur-[2px] z-10 pointer-events-none">
          <div className="cartoon-wood-plank px-4 py-2 rounded-2xl flex items-center gap-2 shadow-xl">
            <div className="w-4 h-4 border-2 border-amber-300/30 border-t-amber-300 rounded-full animate-spin" />
            <span className="text-[11px] font-black uppercase text-amber-200 tracking-wider cartoon-text-outline">
              {tr('Carregando...')}
            </span>
          </div>
        </div>
      )}

      {/* Selo sutil de instrução 360° */}
      <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-amber-400/35 text-[10px] font-black tracking-wide text-amber-200/95">
        <span>🔄 {tr('ARRASTE PARA GIRAR 360°')}</span>
      </div>

      {/* Controles Limpos de Zoom/Giro/Tela Cheia no Canto Superior Direito */}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playUiClick('tap');
            targetZoomRef.current = Math.max(minZoomBound, targetZoomRef.current - 0.35);
          }}
          title={tr('Aproximar Zoom')}
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl cartoon-btn-wood flex items-center justify-center cursor-pointer shadow-md"
        >
          <ZoomIn className="w-5 h-5 sm:w-4 sm:h-4 text-amber-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playUiClick('tap');
            targetZoomRef.current = Math.min(maxZoomBound, targetZoomRef.current + 0.35);
          }}
          title={tr('Afastar Zoom')}
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl cartoon-btn-wood flex items-center justify-center cursor-pointer shadow-md"
        >
          <ZoomOut className="w-5 h-5 sm:w-4 sm:h-4 text-amber-300" />
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playUiClick('tap');
            targetTiltRef.current = 0.0;
            targetZoomRef.current = 3.72;
            turntableAngleRef.current = -0.62;
            pilotAngleRef.current = 0.0;
            treadmillAngleRef.current = Math.PI * 0.76;
          }}
          title={tr('Centralizar Câmera 360°')}
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl cartoon-btn-wood flex items-center justify-center cursor-pointer shadow-md"
        >
          <RotateCcw className="w-4 h-4 text-amber-200" />
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playUiClick('tap');
            setAutoSpin((prev) => !prev);
          }}
          title={autoSpin ? tr('Pausar Giro') : tr('Girar 360°')}
          className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl cartoon-btn-wood flex items-center justify-center cursor-pointer shadow-md"
        >
          {autoSpin ? (
            <Pause className="w-5 h-5 sm:w-4 sm:h-4 text-amber-300" />
          ) : (
            <Play className="w-5 h-5 sm:w-4 sm:h-4 text-emerald-300 fill-emerald-300" />
          )}
        </button>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={() => {
              sound.playUiClick('tap');
              onToggleFullscreen();
            }}
            title={isFullscreen ? tr('Sair da Tela Cheia 360°') : tr('Expandir Tela Cheia 360°')}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl cartoon-btn-wood flex items-center justify-center cursor-pointer shadow-md"
          >
            {isFullscreen ? (
              <Minimize2 className="w-5 h-5 sm:w-4 sm:h-4 text-amber-200" />
            ) : (
              <Maximize2 className="w-5 h-5 sm:w-4 sm:h-4 text-amber-300" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
