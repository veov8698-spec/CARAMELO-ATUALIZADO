import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectDevicePerformanceProfile } from '../../services/devicePerformance';

export interface TrophyStudioContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  envTexture: THREE.Texture;
  dispose: () => void;
}

/**
 * Inicializa um WebGLRenderer transparente + RoomEnvironment PMREM + iluminação cartoon 3 pontos
 * compartilhados entre os componentes de exibição 3D dos troféus.
 */
export function createTrophyStudioContext(opts?: {
  canvas?: HTMLCanvasElement;
  maxDpr?: number;
}): TrophyStudioContext | null {
  try {
    const profile = detectDevicePerformanceProfile();
    const renderer = new THREE.WebGLRenderer({
      canvas: opts?.canvas,
      antialias: !profile.isMobile && !profile.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    const mobileCap = profile.isMobile ? 1.0 : opts?.maxDpr ?? 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(opts?.maxDpr ?? 1.75, mobileCap)));

    const scene = new THREE.Scene();

    let envTexture: THREE.Texture | null = null;
    let useEnv = !profile.isMobile && !profile.isSoftwareGl;
    if (useEnv && typeof window !== 'undefined') {
      try {
        if (window.localStorage.getItem('caramelo_graphics_preset') === 'low') {
          useEnv = false;
        }
      } catch {}
    }
    if (useEnv) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      pmremGenerator.dispose();
    }

    const hemiLight = new THREE.HemisphereLight(0xfffbeb, 0x334155, 1.08);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyLight.position.set(4.5, 8.0, 6.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
    fillLight.position.set(-5.0, 3.5, 5.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 1.35);
    rimLight.position.set(-3.5, 5.5, -6.5);
    scene.add(rimLight);

    const dispose = () => {
      envTexture?.dispose();
      renderer.dispose();
    };

    return { renderer, scene, envTexture: envTexture as THREE.Texture, dispose };
  } catch {
    return null;
  }
}
