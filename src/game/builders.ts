import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  freezeStaticSubtreeMatrices,
  mergeStaticMeshesInGroup,
  stripHiddenCorridorFacesFromGroup,
} from './staticMeshBatcher';
import {
  initMeshSimplifier,
  isMeshSimplifierReady,
  simplifyStaticGeometry,
} from './meshSimplifier';
import {
  DEFAULT_WORLD_CURVE_Y,
  WORLD_CURVE_START_Z,
  type HouseVariationSpec,
  type TreeType,
  computeBannerAirplanePose,
  computeBeachKitePose,
  computeCelestialSunMoonDiagonalPose,
  computeMercadinhoSignLayout,
  computeSmoothLodTierOpacities,
  computeInfernoAscendingRoadHeight,
  computeInfernoFlyingCreaturePose,
  computeInfernoMeteorPose,
  isMercadinhoOrBarSpec,
} from './rules';
import {
  getHandPaintedWallTexture,
  getHandPaintedRoofTexture,
  getHandPaintedDoorTexture,
  getHandPaintedWindowTexture,
  getHandPaintedGarageGateTexture,
  createBrazilFlagTexture,
  createBillboardAdTexture,
  createMercadinhoSignTexture,
  createFloralGardenCutoutTexture,
  createFloralGardenCutoutAtlasTexture,
  getFloralAtlasUvBounds,
  createBuildingGraffitiMuralTexture,
  getRioBuildingFacadeTexture,
  getFavelaHouseTexture,
  createFavelaAtlasTexture,
  getFavelaAtlasUvBounds,
  resolveFavelaAtlasSlot,
  createRioWallGraffitiTexture,
  getCoastalCondoFacadeTexture,
  createGoldenBeachSandTexture,
  createAirplaneBannerTexture,
  createBlownSandRoadDriftTexture,
  createCartoonKiteTexture,
  createKiteRabiolaTexture,
  createMountainTreeFoliageCutoutTexture,
  createPainterlyCloudPanoramaTexture,
  getInfernoRuinedWallTexture,
  getInfernoWoodenBillboardTexture,
} from './textures';

export interface HorizonDepthFogConfig {
  minFog: number;
  maxFog: number;
  clearHeightY: number;
}

/**
 * Shared uniforms driving the dynamic downward horizon curvature ("efeito de curva pra baixo lá no horizonte")
 * and the Dynamic Atmospheric Depth Fog on distant buildings and mountains.
 */
export const worldCurveUniforms = {
  uWorldCurveY: { value: DEFAULT_WORLD_CURVE_Y },
  uWorldCurveX: { value: 0.0 },
  uCurveStartZ: { value: WORLD_CURVE_START_Z },
  uLadeiraSlope: { value: 0.0 },
  uRoadWindPhase: { value: 0.0 },
  uPalmWindTime: { value: 0.0 },
  uSunsetOrangeMix: { value: 0.0 },
  uNightDarknessMix: { value: 0.0 },
  uInfernoMapMix: { value: 0.0 },
  uWindowEmissiveIntensity: { value: 0.0 },
  uLampGlowOpacity: { value: 0.0 },
  uSunWorldPos: { value: new THREE.Vector3(-102.0, 99.0, -252.0) },
  uSunActiveOpacity: { value: 1.0 },
  uHorizonFogColor: { value: new THREE.Color('#F1D4B8') },
  uHorizonFogSkyTint: { value: new THREE.Color('#C8BFE7') },
  uHorizonFogPulse: { value: 0.0 },
};

const curvedMaterialInstances = new WeakSet<THREE.Material>();

export const GLSL_TROPICAL_CINEMATIC_GRADE = `
uniform float uSunsetOrangeMix;
uniform float uNightDarknessMix;
uniform float uInfernoMapMix;

vec3 applyTropicalCinematicGrade(vec3 rawCol) {
  vec3 c = clamp(rawCol, 0.0, 1.0);
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float shadowMask = 1.0 - smoothstep(0.0, 0.48, luma);
  float highlightMask = smoothstep(0.45, 0.96, luma);

  // 1. Sombras levemente azuladas e profundas (Deep Cool-Azure Shadow Split-Toning)
  vec3 coolShadowTint = vec3(0.055, 0.125, 0.245);
  c = mix(c, mix(c * vec3(0.86, 0.93, 1.12), coolShadowTint, 0.24), shadowMask * 0.68);

  // 2. Iluminação solar quente e dourada + Realces luminosos (Warm Golden Solar Highlights)
  vec3 warmSunMultiplier = vec3(1.06, 1.01, 0.91);
  c = mix(c, c * warmSunMultiplier + vec3(0.028, 0.020, 0.004), highlightMask * 0.65);

  // 3. Contraste Médio-Alto (Smooth S-Curve Contrast)
  vec3 sCurve = smoothstep(0.0, 1.0, c);
  c = mix(c, sCurve, 0.22);

  // 4. Cores tropicais intensas e saturadas sem exageros (Smart Vibrance Boost)
  float newLuma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float maxChan = max(c.r, max(c.g, c.b));
  float minChan = min(c.r, min(c.g, c.b));
  float sat = maxChan - minChan;
  float vibranceBoost = 1.0 + 0.24 * (1.0 - sat * 0.75);
  c = mix(vec3(newLuma), c, vibranceBoost);

  // 5. Luz Dourada Suave de Fim de Tarde (sem deixar os modos normais vermelhos!):
  if (uSunsetOrangeMix > 0.001) {
    vec3 goldenHourTint = c * vec3(1.05, 1.00, 0.91) + vec3(0.022, 0.015, -0.004);
    vec3 goldenShadow = mix(goldenHourTint, vec3(0.10, 0.14, 0.24), shadowMask * 0.22);
    c = mix(c, clamp(goldenShadow, 0.0, 1.0), uSunsetOrangeMix * 0.58);
  }

  // 6. Noite Tropical ("sistema de dia e noite tambem"):
  if (uNightDarknessMix > 0.001) {
    float warmLightPreserve = smoothstep(0.62, 0.92, c.r) * smoothstep(0.45, 0.85, c.g);
    vec3 nightCol = c * vec3(0.36, 0.48, 0.78) + vec3(0.01, 0.025, 0.065);
    nightCol = mix(nightCol, c * vec3(1.08, 0.96, 0.76), warmLightPreserve * 0.85);
    c = mix(c, clamp(nightCol, 0.0, 1.0), uNightDarknessMix * 0.86);
  }

  // 6b. Apocalyptic Inferno Controlled Crimson-Amber Grading
  if (uInfernoMapMix > 0.001) {
    float firePreserve = smoothstep(0.65, 0.94, rawCol.r) * smoothstep(0.35, 0.88, rawCol.g);
    vec3 infernoMid = rawCol * vec3(1.16, 0.58, 0.44) + vec3(0.075, 0.014, 0.006);
    vec3 infernoShadow = mix(infernoMid, vec3(0.11, 0.018, 0.020), shadowMask * 0.38);
    vec3 infernoCol = mix(infernoShadow, rawCol * vec3(1.08, 0.98, 0.76), firePreserve * 0.88);
    c = mix(c, clamp(infernoCol, 0.0, 1.0), uInfernoMapMix * 0.88);
  }

  // 7. Pretos suaves & Anti-glare highlight shoulder (Soft Blacks + Preserved Readability)
  vec3 softBlackFloor = mix(vec3(0.022, 0.032, 0.056), vec3(0.038, 0.010, 0.012), uInfernoMapMix);
  c = softBlackFloor + c * (vec3(0.985) - softBlackFloor);
  return clamp(c, 0.0, 1.0);
}
`;

function glslSmoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evalRoadCurveOffsetsAtZ(worldZ: number): { xOffset: number; yOffset: number } {
  const curveStartZ = worldCurveUniforms.uCurveStartZ.value;
  if (worldCurveUniforms.uInfernoMapMix.value > 0.5) {
    return {
      xOffset: 0,
      yOffset: computeInfernoAscendingRoadHeight(worldZ, curveStartZ),
    };
  }
  const curveY = worldCurveUniforms.uWorldCurveY.value;
  const curveX = worldCurveUniforms.uWorldCurveX.value;
  const ladeiraSlope = worldCurveUniforms.uLadeiraSlope.value;
  const windPhase = worldCurveUniforms.uRoadWindPhase.value;

  const curveDist = Math.max(0, -(worldZ - curveStartZ));
  const curveDistSq = curveDist * curveDist;

  const ladeiraBowl =
    4.2 *
    glslSmoothstep(14.0, 108.0, curveDist) *
    (1.0 - 0.14 * glslSmoothstep(108.0, 175.0, curveDist));
  const sCurveNear =
    Math.sin(curveDist * 0.032 + windPhase) *
    1.95 *
    glslSmoothstep(16.0, 78.0, curveDist) *
    ladeiraSlope;
  const sCurveFar =
    Math.cos(curveDist * 0.016 - windPhase * 0.65) *
    1.45 *
    glslSmoothstep(48.0, 165.0, curveDist) *
    ladeiraSlope;

  const yOffset = -(curveY * curveDistSq * 0.16 + ladeiraBowl * ladeiraSlope);
  const xOffset = curveX * curveDistSq + sCurveNear + sCurveFar;
  return { xOffset, yOffset };
}

/**
 * Calcula exatamente a altura (yOffset), deslocamento lateral da curva (xOffset),
 * inclinação longitudinal da ladeira (pitchX) e alinhamento direcional da curva (yawY)
 * para manter todos os pneus dos veículos 100% colados no asfalto em qualquer ponto Z.
 */
export function sampleRoadSurfaceTransform(worldZ: number): {
  xOffset: number;
  yOffset: number;
  pitchX: number;
  yawY: number;
} {
  const center = evalRoadCurveOffsetsAtZ(worldZ);
  const dz = 1.25;
  const aheadTowardsCam = evalRoadCurveOffsetsAtZ(worldZ + dz);
  const behindIntoHorizon = evalRoadCurveOffsetsAtZ(worldZ - dz);

  const dy = aheadTowardsCam.yOffset - behindIntoHorizon.yOffset;
  const dx = aheadTowardsCam.xOffset - behindIntoHorizon.xOffset;
  const span = 2 * dz;

  const pitchX = -Math.atan2(dy, span);
  const yawY = Math.atan2(dx, span);

  return {
    xOffset: center.xOffset,
    yOffset: center.yOffset,
    pitchX,
    yawY,
  };
}

/**
 * Injects the world-space downward horizon curvature into any Three.js material vertex shader,
 * plus optional Dynamic Atmospheric Depth Fog and Tropical Cinematic Color Grading.
 * Uses a WeakSet per Material instance so cloned materials (.clone()) always receive their own
 * onBeforeCompile curvature hook even when userData is shallow-copied!
 */
export function applyWorldCurvatureToMaterial(mat: THREE.Material): void {
  if (!mat || curvedMaterialInstances.has(mat)) return;
  if (
    mat.userData?.isStandardWorldCurvatureOnly &&
    mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile
  ) {
    curvedMaterialInstances.add(mat);
    return;
  }
  curvedMaterialInstances.add(mat);
  mat.userData.hasWorldCurvature = true;

  const fogCfg = mat.userData.horizonDepthFog as HorizonDepthFogConfig | undefined;
  const skipColorGrade = Boolean(mat.userData.skipColorGrade);
  const isPalmFrondMat = Boolean(mat.userData.isPalmFrondMat);

  const prevCompile = mat.onBeforeCompile;
  const isPureCurvatureHook =
    prevCompile === THREE.Material.prototype.onBeforeCompile || !prevCompile;
  if (isPureCurvatureHook) {
    mat.userData.isStandardWorldCurvatureOnly = true;
  }

  const prevCacheKey =
    typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
  const fogCacheKey = fogCfg
    ? `${fogCfg.minFog.toFixed(3)}_${fogCfg.maxFog.toFixed(3)}_${fogCfg.clearHeightY.toFixed(1)}`
    : 'nofog';
  mat.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey() : '';
    return `${base}|wc_${skipColorGrade ? 0 : 1}_${isPalmFrondMat ? 1 : 0}_${fogCacheKey}`;
  };

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile && prevCompile !== THREE.Material.prototype.onBeforeCompile) {
      prevCompile(shader, renderer);
    }
    shader.uniforms.uWorldCurveY = worldCurveUniforms.uWorldCurveY;
    shader.uniforms.uWorldCurveX = worldCurveUniforms.uWorldCurveX;
    shader.uniforms.uCurveStartZ = worldCurveUniforms.uCurveStartZ;
    shader.uniforms.uLadeiraSlope = worldCurveUniforms.uLadeiraSlope;
    shader.uniforms.uRoadWindPhase = worldCurveUniforms.uRoadWindPhase;
    shader.uniforms.uPalmWindTime = worldCurveUniforms.uPalmWindTime;
    shader.uniforms.uSunsetOrangeMix = worldCurveUniforms.uSunsetOrangeMix;
    shader.uniforms.uNightDarknessMix = worldCurveUniforms.uNightDarknessMix;
    shader.uniforms.uInfernoMapMix = worldCurveUniforms.uInfernoMapMix;
    shader.uniforms.uHorizonFogColor = worldCurveUniforms.uHorizonFogColor;
    shader.uniforms.uHorizonFogSkyTint = worldCurveUniforms.uHorizonFogSkyTint;
    shader.uniforms.uHorizonFogPulse = worldCurveUniforms.uHorizonFogPulse;

    if (!shader.vertexShader.includes('uniform float uWorldCurveY;')) {
      shader.vertexShader =
        `uniform float uWorldCurveY;\nuniform float uWorldCurveX;\nuniform float uCurveStartZ;\nuniform float uLadeiraSlope;\nuniform float uRoadWindPhase;\nuniform float uPalmWindTime;\nuniform float uInfernoMapMix;\nvarying vec3 vCurvedWorldPos;\nvarying float vCameraDepth;\n` +
        shader.vertexShader;
    }

    const palmWindSnippet = isPalmFrondMat
      ? `float palmFlutter = sin(uPalmWindTime * 3.4 + wp.z * 0.42 + wp.x * 0.58) * 0.22 + cos(uPalmWindTime * 5.2 - wp.z * 0.75) * 0.09;
      wp.y += palmFlutter * 0.68;
      wp.x += palmFlutter * 0.54;`
      : '';

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 wp = modelMatrix * mvPosition;
      ${palmWindSnippet}
      float curveDist = max(0.0, -(wp.z - uCurveStartZ));
      float curveDistSq = curveDist * curveDist;
      float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
      float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
      float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
      float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);
      float beachShiftX = uWorldCurveX * curveDistSq + sCurveNear + sCurveFar;

      float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
      float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
      float infernoSkyClimb = pow(infernoClimbDist / 165.0, 1.72) * 34.5;
      float infernoY = infernoDip + infernoSkyClimb;
      float roadCorridorMask = 1.0 - smoothstep(14.0, 32.0, abs(wp.x));
      float horizonPastPortal = smoothstep(162.0, 172.0, curveDist);
      float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, horizonPastPortal);
      float effectivePinch = pinchFactor * mix(0.22, 1.0, roadCorridorMask);
      float infernoPinchX = wp.x * effectivePinch;

      wp.y *= mix(1.0, max(0.04, 1.0 + effectivePinch), uInfernoMapMix);
      wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
      wp.x += mix(beachShiftX, infernoPinchX, uInfernoMapMix);
      vCurvedWorldPos = wp.xyz;
      mvPosition = viewMatrix * wp;
      vCameraDepth = -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;`,
    );

    if (!skipColorGrade && !shader.fragmentShader.includes('applyTropicalCinematicGrade')) {
      shader.fragmentShader =
        `uniform vec3 uHorizonFogColor;\nuniform vec3 uHorizonFogSkyTint;\nuniform float uHorizonFogPulse;\nvarying vec3 vCurvedWorldPos;\nvarying float vCameraDepth;\n` +
        GLSL_TROPICAL_CINEMATIC_GRADE +
        shader.fragmentShader;

      if (fogCfg) {
        const minF = fogCfg.minFog.toFixed(3);
        const maxF = fogCfg.maxFog.toFixed(3);
        const clearY = fogCfg.clearHeightY.toFixed(1);

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          gl_FragColor.rgb = applyTropicalCinematicGrade(gl_FragColor.rgb);
          float distDepthRatio = smoothstep(55.0, 155.0, vCameraDepth);
          float verticalHaze = 1.0 - smoothstep(2.0, ${clearY}, vCurvedWorldPos.y);
          float dynamicPulse = 0.045 * sin(vCurvedWorldPos.x * 0.06 + uHorizonFogPulse) + 0.03 * cos(vCurvedWorldPos.y * 0.08 - uHorizonFogPulse * 0.7);
          float rawFogMix = mix(${minF}, ${maxF}, clamp(verticalHaze * 0.68 + distDepthRatio * 0.32 + dynamicPulse, 0.0, 1.0));
          float finalDepthFog = clamp(rawFogMix * smoothstep(45.0, 85.0, vCameraDepth), 0.0, ${maxF});
          vec3 atmosphericTint = mix(uHorizonFogColor, uHorizonFogSkyTint, clamp((vCurvedWorldPos.y - 4.0) / 38.0, 0.0, 0.65));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, atmosphericTint, finalDepthFog);`,
        );
      } else {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          gl_FragColor.rgb = applyTropicalCinematicGrade(gl_FragColor.rgb);`,
        );
      }
    } else if (fogCfg && !shader.fragmentShader.includes('uniform vec3 uHorizonFogColor;')) {
      shader.fragmentShader =
        `uniform vec3 uHorizonFogColor;\nuniform vec3 uHorizonFogSkyTint;\nuniform float uHorizonFogPulse;\nvarying vec3 vCurvedWorldPos;\nvarying float vCameraDepth;\n` +
        shader.fragmentShader;

      const minF = fogCfg.minFog.toFixed(3);
      const maxF = fogCfg.maxFog.toFixed(3);
      const clearY = fogCfg.clearHeightY.toFixed(1);

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        float distDepthRatio = smoothstep(55.0, 155.0, vCameraDepth);
        float verticalHaze = 1.0 - smoothstep(2.0, ${clearY}, vCurvedWorldPos.y);
        float dynamicPulse = 0.045 * sin(vCurvedWorldPos.x * 0.06 + uHorizonFogPulse) + 0.03 * cos(vCurvedWorldPos.y * 0.08 - uHorizonFogPulse * 0.7);
        float rawFogMix = mix(${minF}, ${maxF}, clamp(verticalHaze * 0.68 + distDepthRatio * 0.32 + dynamicPulse, 0.0, 1.0));
        float finalDepthFog = clamp(rawFogMix * smoothstep(45.0, 85.0, vCameraDepth), 0.0, ${maxF});
        vec3 atmosphericTint = mix(uHorizonFogColor, uHorizonFogSkyTint, clamp((vCurvedWorldPos.y - 4.0) / 38.0, 0.0, 0.65));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, atmosphericTint, finalDepthFog);`,
      );
    }
  };
}

export function applyWorldCurvatureToGroup(
  root: THREE.Object3D,
  horizonDepthFog?: HorizonDepthFogConfig,
): void {
  root.traverse((obj) => {
    if ((obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) && obj.material) {
      const applyMat = (m: THREE.Material) => {
        if (horizonDepthFog && !m.userData.horizonDepthFog) {
          m.userData.horizonDepthFog = horizonDepthFog;
        }
        applyWorldCurvatureToMaterial(m);
      };
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) applyMat(m);
      } else {
        applyMat(obj.material);
      }
    }
  });
}

const cartoonInkLineMat = new THREE.LineBasicMaterial({
  color: 0x1e1b18,
  transparent: true,
  opacity: 0.72,
});
cartoonInkLineMat.userData.skipColorGrade = true;
applyWorldCurvatureToMaterial(cartoonInkLineMat);

const cartoonInkHullMat = new THREE.MeshBasicMaterial({
  color: 0x1e1b18,
  side: THREE.BackSide,
});
cartoonInkHullMat.userData.skipColorGrade = true;
applyWorldCurvatureToMaterial(cartoonInkHullMat);

const smoothOutlineGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/**
 * Computes averaged vertex normals across shared spatial vertices so backface ink hulls
 * extrude seamlessly without splitting on sharp cylinder/cone/box seams.
 */
function getSmoothOutlineGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cached = smoothOutlineGeoCache.get(geo);
  if (cached) return cached;

  const posAttr = geo.getAttribute('position');
  if (!posAttr) return geo;

  const cloned = geo.clone();
  if (!cloned.getAttribute('normal')) {
    cloned.computeVertexNormals();
  }
  const cPos = cloned.getAttribute('position');
  const cNorm = cloned.getAttribute('normal');
  if (!cNorm) {
    smoothOutlineGeoCache.set(geo, cloned);
    return cloned;
  }

  const accum = new Map<string, [number, number, number]>();
  for (let i = 0; i < cPos.count; i++) {
    const k = `${Math.round(cPos.getX(i) * 1000)},${Math.round(cPos.getY(i) * 1000)},${Math.round(cPos.getZ(i) * 1000)}`;
    const nx = cNorm.getX(i);
    const ny = cNorm.getY(i);
    const nz = cNorm.getZ(i);
    const prev = accum.get(k);
    if (prev) {
      prev[0] += nx;
      prev[1] += ny;
      prev[2] += nz;
    } else {
      accum.set(k, [nx, ny, nz]);
    }
  }

  for (let i = 0; i < cPos.count; i++) {
    const k = `${Math.round(cPos.getX(i) * 1000)},${Math.round(cPos.getY(i) * 1000)},${Math.round(cPos.getZ(i) * 1000)}`;
    const sum = accum.get(k)!;
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    cNorm.setXYZ(i, sum[0] / len, sum[1] / len, sum[2] / len);
  }
  cNorm.needsUpdate = true;
  smoothOutlineGeoCache.set(geo, cloned);
  return cloned;
}

/**
 * Aspect-compensated screen-consistent black cartoon ink outline material.
 * Works identically on curved world maps (including palm wind flutter) and non-curved panorama scenes.
 */
function createCartoonInkOutlineMat(opts: {
  curved: boolean;
  palmWind: boolean;
  outlineSizeNdc?: number;
  inkHex?: number;
}): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: { value: new THREE.Color(opts.inkHex ?? 0x111014) },
      uOutlineSize: { value: opts.outlineSizeNdc ?? 0.0052 },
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
        float distScale = clamp(21.0 / max(4.0, -mvPosition.z), 0.44, 1.12);
        float ndcThick = uOutlineSize * distScale;
        if (gl_Position.w > 0.05) {
          gl_Position.xy += vec2(viewDir.x * aspectInv, viewDir.y) * ndcThick * gl_Position.w;
          gl_Position.z += 0.00022 * gl_Position.w;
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
  if (opts.palmWind) {
    mat.userData.isPalmFrondMat = true;
  }
  if (opts.curved) {
    applyWorldCurvatureToMaterial(mat);
  }
  return mat;
}

const curvedTreeInkHullMat = createCartoonInkOutlineMat({
  curved: true,
  palmWind: false,
  outlineSizeNdc: 0.0054,
});
const curvedPalmFrondInkHullMat = createCartoonInkOutlineMat({
  curved: true,
  palmWind: true,
  outlineSizeNdc: 0.0050,
});
const flatBeachTreeInkHullMat = createCartoonInkOutlineMat({
  curved: false,
  palmWind: false,
  outlineSizeNdc: 0.0058,
});
const flatBeachPropInkHullMat = createCartoonInkOutlineMat({
  curved: false,
  palmWind: false,
  outlineSizeNdc: 0.0046,
});

const edgesGeoCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();
function getCachedEdgesGeo(geo: THREE.BufferGeometry): THREE.EdgesGeometry {
  let edges = edgesGeoCache.get(geo);
  if (!edges) {
    edges = new THREE.EdgesGeometry(geo, 24);
    edgesGeoCache.set(geo, edges);
  }
  return edges;
}

/**
 * Applies discreet, thin black cartoon outlines ("Hand-Painted Cartoon + Thin Black Outlines")
 * to houses, favelas, trees, buildings, and props, and bold ink hulls on organic tropical foliage & beach trees.
 */
export function addCartoonOutlinesToGroup(
  root: THREE.Object3D,
  options?: { curved?: boolean; boldOutlines?: boolean },
): void {
  const curved = options?.curved !== false;
  const boldAll = Boolean(options?.boldOutlines);
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.hasCartoonOutline && !obj.userData.isOutlineMesh) {
      meshes.push(obj);
    }
  });

  for (const mesh of meshes) {
    mesh.userData.hasCartoonOutline = true;
    if (mesh.userData.noCartoonOutline) continue;
    const geo = mesh.geometry;
    if (!geo || geo === sharedGeos.contactShadow) continue;

    // Skip ultra-thin wires or tiny rebar cylinders (unless explicitly bold-outlined as tree/prop)
    if (geo.type === 'TubeGeometry' || geo.type === 'PlaneGeometry') continue;
    if (
      !mesh.userData.preferCartoonInkHull &&
      !boldAll &&
      geo === sharedGeos.cylinder &&
      Math.min(Math.abs(mesh.scale.x), Math.abs(mesh.scale.z)) < 0.08
    ) {
      continue;
    }

    if (mesh.userData.preferCartoonInkHull || boldAll) {
      const inkMat = curved
        ? mesh.userData.isPalmFrondHull
          ? curvedPalmFrondInkHullMat
          : curvedTreeInkHullMat
        : mesh.userData.isPropOutline
          ? flatBeachPropInkHullMat
          : flatBeachTreeInkHullMat;
      const hull = new THREE.Mesh(getSmoothOutlineGeo(geo), inkMat);
      hull.userData.isOutlineMesh = true;
      hull.renderOrder = mesh.renderOrder;
      mesh.add(hull);
    } else if (geo === sharedGeos.sphere) {
      // Subtle backface inverted-hull ink outline for organic rounded bushes
      const hull = new THREE.Mesh(geo, cartoonInkHullMat);
      hull.userData.isOutlineMesh = true;
      hull.scale.set(1.038, 1.038, 1.038);
      mesh.add(hull);
    } else {
      // Crisp thin black edge linework for architectural boxes, roofs, water tanks, cones & columns
      const line = new THREE.LineSegments(getCachedEdgesGeo(geo), cartoonInkLineMat);
      line.userData.isOutlineMesh = true;
      mesh.add(line);
    }
  }
}

interface CachedLodLists {
  lod0OnlyNodes: THREE.Object3D[];
  lod1MaxNodes: THREE.Object3D[];
  lod2MaxNodes: THREE.Object3D[];
  occludableLowerNodes: THREE.Object3D[];
}

function getOrBuildLodCache(group: THREE.Object3D): CachedLodLists {
  if (group.userData.cachedLodLists) {
    return group.userData.cachedLodLists as CachedLodLists;
  }

  const lod0OnlyNodes: THREE.Object3D[] = [];
  const lod1MaxNodes: THREE.Object3D[] = [];
  const lod2MaxNodes: THREE.Object3D[] = [];
  const occludableLowerNodes: THREE.Object3D[] = [];

  if (group.userData.keepAllMeshesVisible) {
    group.traverse((obj) => {
      if (obj === group) return;
      if (obj instanceof THREE.LineSegments || obj.userData.isOutlineMesh) {
        lod0OnlyNodes.push(obj);
      }
    });
    const lists: CachedLodLists = {
      lod0OnlyNodes,
      lod1MaxNodes,
      lod2MaxNodes,
      occludableLowerNodes,
    };
    group.userData.cachedLodLists = lists;
    return lists;
  }

  group.traverse((obj) => {
    if (obj === group) return;

    const mergedBucket = obj.userData?.mergedLodBucket as
      | 'occ'
      | 'lod0'
      | 'lod1'
      | 'lod2'
      | 'base'
      | undefined;
    if (mergedBucket) {
      if (mergedBucket === 'occ') occludableLowerNodes.push(obj);
      else if (mergedBucket === 'lod0') lod0OnlyNodes.push(obj);
      else if (mergedBucket === 'lod1') lod1MaxNodes.push(obj);
      else if (mergedBucket === 'lod2') lod2MaxNodes.push(obj);
      return;
    }

    if (obj.userData.occludableLowerTier) {
      occludableLowerNodes.push(obj);
      return;
    }

    // Thin cartoon outlines & backface hulls are LOD0-only (<= 36m) to cut draw calls in half at distance
    if (obj instanceof THREE.LineSegments || obj.userData.isOutlineMesh) {
      lod0OnlyNodes.push(obj);
      return;
    }

    if (obj instanceof THREE.Mesh) {
      if (obj.geometry?.type === 'TubeGeometry') {
        // Overhead sagging wires visible in LOD0 & LOD1, hidden in far LOD2/LOD3
        lod1MaxNodes.push(obj);
        return;
      }

      const sx = Math.abs(obj.scale.x);
      const sy = Math.abs(obj.scale.y);
      const sz = Math.abs(obj.scale.z);
      const approxVol = sx * sy * sz;

      // Tiny details (rebars, bricks, antenna dipoles, clothes, rafters, meters, grilles) -> LOD0 only
      if (approxVol < 0.24 || Math.min(sx, sy, sz) < 0.07) {
        lod0OnlyNodes.push(obj);
      } else if (approxVol < 1.85) {
        // Medium architectural details (windows, doors, water tanks, balconies, steps) -> LOD0 & LOD1
        lod1MaxNodes.push(obj);
      } else if (approxVol < 16.0) {
        // Secondary sub-volumes -> LOD0, LOD1, LOD2 (hidden in ultra-far LOD3 > 142m)
        lod2MaxNodes.push(obj);
      }
    }
  });

  const lists: CachedLodLists = { lod0OnlyNodes, lod1MaxNodes, lod2MaxNodes, occludableLowerNodes };
  group.userData.cachedLodLists = lists;
  return lists;
}

/**
 * Applies automatic Level of Detail (LOD0 / LOD1 / LOD2 / LOD3) and Occlusion Culling
 * to any 3D group in O(1) time when state is unchanged.
 */
export function applyGroupLodState(
  group: THREE.Object3D,
  lod: 0 | 1 | 2 | 3,
  lowerTierOccluded = false,
): void {
  if (
    group.userData.currentLod === lod &&
    group.userData.currentLowerOcc === lowerTierOccluded
  ) {
    return;
  }

  group.userData.currentLod = lod;
  group.userData.currentLowerOcc = lowerTierOccluded;

  const { lod0OnlyNodes, lod1MaxNodes, lod2MaxNodes, occludableLowerNodes } = getOrBuildLodCache(group);

  const showLod0 = lod === 0;
  for (let i = 0; i < lod0OnlyNodes.length; i++) {
    lod0OnlyNodes[i].visible = showLod0;
  }

  const showLod1 = lod <= 1;
  for (let i = 0; i < lod1MaxNodes.length; i++) {
    lod1MaxNodes[i].visible = showLod1;
  }

  const showLod2 = lod <= 2;
  for (let i = 0; i < lod2MaxNodes.length; i++) {
    lod2MaxNodes[i].visible = showLod2;
  }

  const showLower = !lowerTierOccluded && lod <= 1;
  for (let i = 0; i < occludableLowerNodes.length; i++) {
    occludableLowerNodes[i].visible = showLower;
  }
}

interface HouseFadeMatEntry {
  mat: THREE.Material;
  baseOpacity: number;
  baseTransparent: boolean;
}

/**
 * Smoothly updates the transparency and horizon emergence of distant houses further ahead down the street
 * ("deixe mais fluido e suave a renderizacao das casas la na frente, para nao ficar aparecendo do nada")
 * across ALL meshes and outlines in the house group in O(1) time using per-slot cloned materials.
 */
export function applyHouseDistanceOpacity(
  group: THREE.Object3D,
  opacity: number,
  _distanceAhead = 0,
): void {
  const clamped = Math.max(0, Math.min(1, opacity));
  const rounded = Math.round(clamped * 24) / 24;
  if (group.userData.lastHouseOpacity === rounded) return;
  group.userData.lastHouseOpacity = rounded;

  let entries = group.userData.allFadeableMatEntries as HouseFadeMatEntry[] | undefined;
  // Fast path: keep fully opaque groups on shared materials (horizon fog handles distant fade without alpha-blend overdraw)
  if (rounded >= 0.99 && !entries) {
    return;
  }
  if (!entries) {
    entries = [];
    const clonedMap = new Map<THREE.Material, THREE.Material>();

    const cloneMatForHouse = (orig: THREE.Material): THREE.Material => {
      let cloned = clonedMap.get(orig);
      if (!cloned) {
        cloned = orig.clone();
        cloned.userData = { ...orig.userData, hasWorldCurvature: false };
        applyWorldCurvatureToMaterial(cloned);
        clonedMap.set(orig, cloned);
        entries!.push({
          mat: cloned,
          baseOpacity: orig.opacity ?? 1.0,
          baseTransparent: Boolean(orig.transparent),
        });
      }
      return cloned;
    };

    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => cloneMatForHouse(m));
        } else if (obj.material) {
          obj.material = cloneMatForHouse(obj.material);
        }
      }
    });
    group.userData.allFadeableMatEntries = entries;
  }

  const isTranslucent = rounded < 0.99;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const m = entry.mat;
    const nextTrans = isTranslucent || entry.baseTransparent;
    if (m.transparent !== nextTrans) {
      m.transparent = nextTrans;
    }
    m.opacity = entry.baseOpacity * rounded;
  }
}

/**
 * Smoothly updates the fade-out opacity ("efeito de sumindo") on distant and upper-tier hillside favela houses
 * in O(1) time using cached material lists per favela cluster.
 */
export function applyFavelaDistanceOpacity(
  group: THREE.Object3D,
  lowerOpacity: number,
  upperOpacity: number,
): void {
  const rLower = Math.round(lowerOpacity * 18) / 18;
  const rUpper = Math.round(upperOpacity * 18) / 18;
  if (
    group.userData.lastFavelaLowerOp === rLower &&
    group.userData.lastFavelaUpperOp === rUpper
  ) {
    return;
  }
  group.userData.lastFavelaLowerOp = rLower;
  group.userData.lastFavelaUpperOp = rUpper;

  // Fast path: keep favela clusters on shared opaque materials so Three.js fog handles distant emergence
  if (rLower >= 0.99 && rUpper >= 0.99 && !group.userData.favelaLowerMats) {
    return;
  }

  let lowerMats = group.userData.favelaLowerMats as THREE.Material[] | undefined;
  let upperMats = group.userData.favelaUpperMats as THREE.Material[] | undefined;
  if (!lowerMats || !upperMats) {
    lowerMats = [];
    upperMats = [];
    const seen = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
        const m = obj.material;
        if (m.userData.isFavelaFadeMat && !seen.has(m)) {
          seen.add(m);
          if (m.userData.isUpperFavelaTier) {
            upperMats!.push(m);
          } else {
            lowerMats!.push(m);
          }
        }
      }
    });
    group.userData.favelaLowerMats = lowerMats;
    group.userData.favelaUpperMats = upperMats;
  }

  const lowerTrans = rLower < 0.99;
  for (let i = 0; i < lowerMats.length; i++) {
    const m = lowerMats[i];
    if (m.transparent !== lowerTrans) {
      m.transparent = lowerTrans;
    }
    m.opacity = rLower;
  }

  const upperTrans = rUpper < 0.99;
  for (let i = 0; i < upperMats.length; i++) {
    const m = upperMats[i];
    if (m.transparent !== upperTrans) {
      m.transparent = upperTrans;
    }
    m.opacity = rUpper;
  }
}

const sharedGeos = {
  // Subdivided along X/Z so wide houses, foundations, and roofs bend smoothly along the street curvature (2x1x2 keeps smooth bend at ~53% fewer tris)
  unitBox: new THREE.BoxGeometry(1, 1, 1, 2, 1, 2),
  smallBox: new THREE.BoxGeometry(1, 1, 1),
  tallBox: new THREE.BoxGeometry(1, 1, 1, 1, 3, 1),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 10),
  sphere: new THREE.SphereGeometry(1, 10, 8),
  cone: new THREE.ConeGeometry(1, 1, 10),
  contactShadow: new THREE.CircleGeometry(1, 14),
  cristoBloomPlane: null as THREE.PlaneGeometry | null,
  infernoUnitPlane: new THREE.PlaneGeometry(1, 1),
  infernoSmokePlume: null as THREE.PlaneGeometry | null,
};


const sharedMats = {
  contactShadow: new THREE.MeshBasicMaterial({
    color: 0x09060c,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  }),
  concreteStep: new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.85,
    metalness: 0.05,
  }),
  rawConcretePillar: new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.9,
    metalness: 0.05,
  }),
  clayBrick: new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.85,
    metalness: 0.04,
  }),
  clayBrickDark: new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.88,
    metalness: 0.04,
  }),
  sandPile: new THREE.MeshStandardMaterial({
    color: 0xd6b87c,
    roughness: 0.95,
    metalness: 0.02,
  }),
  vacantDirt: new THREE.MeshStandardMaterial({
    color: 0x5c4028,
    roughness: 0.96,
    metalness: 0.02,
  }),
  darkMetal: new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.45,
    metalness: 0.65,
  }),
  galvanizedSteel: new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.7,
  }),
  meterBox: new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.55,
    metalness: 0.4,
  }),
  meterGlass: new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.2,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
  }),
  rafterWood: new THREE.MeshStandardMaterial({
    color: 0x5c2e14,
    roughness: 0.8,
    metalness: 0.05,
  }),
  scaffoldWood: new THREE.MeshStandardMaterial({
    color: 0x854d0e,
    roughness: 0.85,
    metalness: 0.04,
  }),
  waterTankBlue: new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.45,
    metalness: 0.1,
  }),
  terracottaPot: new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.75,
    metalness: 0.05,
  }),
  foliageGreen: new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.68,
    metalness: 0.05,
  }),
  foliageLime: new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    roughness: 0.65,
    metalness: 0.05,
  }),
  ipeYellow: new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    metalness: 0.05,
  }),
  bougainvilleaPink: new THREE.MeshStandardMaterial({
    color: 0xec4899,
    roughness: 0.6,
    metalness: 0.05,
  }),
  trunkWood: new THREE.MeshStandardMaterial({
    color: 0x713f12,
    roughness: 0.88,
    metalness: 0.02,
  }),
  wireBlack: new THREE.MeshBasicMaterial({
    color: 0x18181b,
  }),
  poleConcrete: new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.82,
    metalness: 0.08,
  }),
  lampGlow: new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  }),
  coneOrange: new THREE.MeshStandardMaterial({
    color: 0xff5500,
    roughness: 0.42,
    metalness: 0.08,
  }),
  coneWhite: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0xffffff,
    emissiveIntensity: 0.18,
  }),
  coinGold: new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.75,
    emissive: 0xca8a04,
    emissiveIntensity: 0.25,
  }),
  brazilGreen: new THREE.MeshStandardMaterial({
    color: 0x009b3a,
    roughness: 0.42,
    metalness: 0.12,
  }),
  brazilYellow: new THREE.MeshStandardMaterial({
    color: 0xfedf00,
    roughness: 0.38,
    metalness: 0.15,
  }),
  emeraldGlass: new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.82,
  }),
  whiteMarble: new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.08,
  }),
  araraBlue: new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.45,
    metalness: 0.08,
  }),
  araraCyan: new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.45,
    metalness: 0.08,
  }),
  papagaioGreen: new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.48,
    metalness: 0.05,
  }),
  birdRed: new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.48,
    metalness: 0.05,
  }),
};

interface SculptedTreeGeos {
  palmBarkRing: THREE.BufferGeometry;
  palmFrond: THREE.BufferGeometry;
  bananaLeaf: THREE.BufferGeometry;
  canopyLobe: THREE.BufferGeometry;
  branchSegment: THREE.BufferGeometry;
}

let cachedSculptedTreeGeos: SculptedTreeGeos | null = null;

function createCrossSectionLeafGeo(
  length: number,
  segments: number,
  getProfile: (u: number, idx: number) => {
    x: number;
    y: number;
    halfW: number;
    ridgeH: number;
    keelD: number;
    edgeDrop: number;
  },
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const indices: number[] = [];

  // Ring 0 = petiole base center apex, then (segments - 1) 4-vertex diamond cross sections, then tip apex
  const p0 = getProfile(0, 0);
  positions.push(p0.x, p0.y, 0);

  const ringCount = segments - 1;
  for (let i = 1; i <= ringCount; i++) {
    const u = i / segments;
    const p = getProfile(u, i);
    positions.push(p.x, p.y + p.ridgeH, 0); // top ridge (+0)
    positions.push(p.x, p.y - p.edgeDrop, p.halfW); // +Z edge (+1)
    positions.push(p.x, p.y - p.keelD, 0); // bottom keel (+2)
    positions.push(p.x, p.y - p.edgeDrop, -p.halfW); // -Z edge (+3)
  }

  const tip = getProfile(1, segments);
  const tipIdx = 1 + ringCount * 4;
  positions.push(tip.x, tip.y, 0);

  // Base fan (petiole cap)
  const firstBase = 1;
  indices.push(0, firstBase + 1, firstBase + 0);
  indices.push(0, firstBase + 2, firstBase + 1);
  indices.push(0, firstBase + 3, firstBase + 2);
  indices.push(0, firstBase + 0, firstBase + 3);

  // Body quads between consecutive rings
  for (let r = 0; r < ringCount - 1; r++) {
    const a = 1 + r * 4;
    const b = 1 + (r + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sNext = (s + 1) % 4;
      indices.push(a + s, a + sNext, b + sNext);
      indices.push(a + s, b + sNext, b + s);
    }
  }

  // Tip fan (pointed leaf apex)
  const lastBase = 1 + (ringCount - 1) * 4;
  indices.push(lastBase + 0, lastBase + 1, tipIdx);
  indices.push(lastBase + 1, lastBase + 2, tipIdx);
  indices.push(lastBase + 2, lastBase + 3, tipIdx);
  indices.push(lastBase + 3, lastBase + 0, tipIdx);

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Preserve explicit length in userData for callers
  geo.userData.leafLength = length;
  return geo;
}

function createSculptedBarkRingGeo(): THREE.BufferGeometry {
  // Multi-ring tapered bark cylinder with distinct flared upper bark collar for iconic cartoon palm trunks
  const points = [
    new THREE.Vector2(0.0, -0.5),
    new THREE.Vector2(0.98, -0.5),
    new THREE.Vector2(0.91, -0.15),
    new THREE.Vector2(0.89, 0.25),
    new THREE.Vector2(1.07, 0.41),
    new THREE.Vector2(0.85, 0.5),
    new THREE.Vector2(0.0, 0.5),
  ];
  const geo = new THREE.LatheGeometry(points, 7);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedCanopyLobeGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump =
      1.0 +
      0.11 * Math.sin(x * 3.4 + y * 2.1) +
      0.08 * Math.cos(z * 4.1 - x * 2.3) +
      0.05 * Math.sin(y * 5.0 + z * 2.8);
    pos.setXYZ(i, x * bump, y * bump, z * bump);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getSculptedTreeGeos(): SculptedTreeGeos {
  if (cachedSculptedTreeGeos) return cachedSculptedTreeGeos;

  const palmFrond = createCrossSectionLeafGeo(2.55, 10, (u, idx) => {
    const x = u * 2.55;
    const archY = 0.28 * Math.sin(u * Math.PI * 0.92) - 0.72 * Math.pow(u, 2.05);
    const baseSpan = Math.sin(Math.pow(u, 0.74) * Math.PI);
    // Zig-zag serrated pinnae silhouettes every alternate rib ring
    const tooth = u > 0.14 && u < 0.94 ? (idx % 2 === 1 ? 1.12 : 0.76) : 1.0;
    const halfW = (0.045 + 0.44 * baseSpan) * tooth;
    return {
      x,
      y: archY,
      halfW,
      ridgeH: 0.052 * (1 - 0.55 * u) + 0.015,
      keelD: 0.038 * (1 - 0.45 * u) + 0.012,
      edgeDrop: 0.055 * baseSpan + 0.018 * u,
    };
  });

  const bananaLeaf = createCrossSectionLeafGeo(2.05, 8, (u, idx) => {
    const x = u * 2.05;
    const archY = 0.20 * Math.sin(u * Math.PI) - 0.46 * Math.pow(u, 1.9);
    const broadSpan = Math.sin(Math.pow(u, 0.65) * Math.PI);
    const slitNotch = idx === 7 ? 0.80 : 1.0;
    const halfW = (0.055 + 0.41 * broadSpan) * slitNotch;
    return {
      x,
      y: archY,
      halfW,
      ridgeH: 0.045 * (1 - 0.5 * u) + 0.014,
      keelD: 0.032 * (1 - 0.4 * u) + 0.010,
      edgeDrop: 0.025 * broadSpan,
    };
  });

  cachedSculptedTreeGeos = {
    palmBarkRing: createSculptedBarkRingGeo(),
    palmFrond,
    bananaLeaf,
    canopyLobe: createSculptedCanopyLobeGeo(),
    branchSegment: new THREE.CylinderGeometry(0.76, 1.0, 1.0, 7, 1),
  };
  return cachedSculptedTreeGeos;
}

const beachFlatTreeMats = {
  trunkWarm: new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.86, metalness: 0.03, fog: false }),
  trunkDark: new THREE.MeshStandardMaterial({ color: 0x623618, roughness: 0.88, metalness: 0.02, fog: false }),
  coconut: new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78, fog: false }),
  frondBright: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55, metalness: 0.04, fog: false }),
  frondDeep: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.60, metalness: 0.04, fog: false }),
  bananaStem: new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.72, fog: false }),
  bananaBud: new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.62, fog: false }),
  crownEmerald: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.64, fog: false }),
  crownUnderShade: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.74, fog: false }),
  crownLimeHighlight: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.56, fog: false }),
  ipeGold: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.54, fog: false }),
  ipeGoldWarm: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.58, fog: false }),
  bougainvilleaMagenta: new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.54, fog: false }),
  bougainvilleaDeep: new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.60, fog: false }),
  mangoFruit: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, fog: false }),
};

const curvedTreeMats = {
  trunkWarm: new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.86, metalness: 0.03 }),
  trunkDark: new THREE.MeshStandardMaterial({ color: 0x623618, roughness: 0.88, metalness: 0.02 }),
  coconut: new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 }),
  frondBright: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55, metalness: 0.04 }),
  frondDeep: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.60, metalness: 0.04 }),
  bananaStem: new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.72 }),
  bananaBud: new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.62 }),
  crownEmerald: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.64 }),
  crownUnderShade: new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.74 }),
  crownLimeHighlight: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.56 }),
  ipeGold: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.54 }),
  ipeGoldWarm: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.58 }),
  bougainvilleaMagenta: new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.54 }),
  bougainvilleaDeep: new THREE.MeshStandardMaterial({ color: 0xbe185d, roughness: 0.60 }),
  mangoFruit: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 }),
};
curvedTreeMats.frondBright.userData.isPalmFrondMat = true;
curvedTreeMats.frondDeep.userData.isPalmFrondMat = true;

function tagTreeMeshForCartoonInk(mesh: THREE.Mesh, isPalmFrond = false): void {
  mesh.userData.preferCartoonInkHull = true;
  if (isPalmFrond) {
    mesh.userData.isPalmFrondHull = true;
  }
}

/**
 * Builds a stylized high-quality cartoon tropical Brazilian tree
 * (Mango, Banana, Ipê-Amarelo, Palm, or Bougainvillea) ready for crisp black cartoon ink outlines.
 */
export function buildTropicalTree(
  type: TreeType,
  opts?: { flatMaterials?: boolean; variantSeed?: number },
): THREE.Group {
  const group = new THREE.Group();
  if (type === 'none') return group;

  const geos = getSculptedTreeGeos();
  const mats = opts?.flatMaterials ? beachFlatTreeMats : curvedTreeMats;
  const seed = opts?.variantSeed ?? 0;

  if (type === 'palm') {
    const leanDir = seed % 2 === 0 ? 1 : -1;
    const baseMound = new THREE.Mesh(geos.canopyLobe, mats.trunkDark);
    baseMound.scale.set(0.42, 0.16, 0.42);
    baseMound.position.set(0, 0.08, 0);
    tagTreeMeshForCartoonInk(baseMound);
    group.add(baseMound);

    const segCount = 7;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      const segH = 0.78;
      const r = 0.25 - t * 0.085;
      const tiltZ = -leanDir * (0.045 + t * 0.22);
      const tiltX = ((seed % 3) - 1) * 0.05 * t;
      const seg = new THREE.Mesh(geos.palmBarkRing, i % 2 === 0 ? mats.trunkWarm : mats.trunkDark);
      seg.scale.set(r, segH, r);
      seg.position.set(cx, cy + segH * 0.48, cz);
      seg.rotation.set(tiltX, i * 0.45, tiltZ);
      tagTreeMeshForCartoonInk(seg);
      group.add(seg);

      cx += -Math.sin(tiltZ) * (segH * 0.92);
      cy += Math.cos(tiltZ) * (segH * 0.92);
      cz += Math.sin(tiltX) * (segH * 0.75);
    }

    // Coconut cluster nestled under crown heart
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + seed * 0.5;
      const nut = new THREE.Mesh(sharedGeos.sphere, mats.coconut);
      nut.scale.set(0.19, 0.23, 0.19);
      nut.position.set(cx + Math.cos(ca) * 0.23, cy - 0.12, cz + Math.sin(ca) * 0.23);
      tagTreeMeshForCartoonInk(nut);
      group.add(nut);
    }

    // Dual-tier crown of 10 sculpted arching feathered palm fronds
    const crownPivot = new THREE.Group();
    crownPivot.position.set(cx, cy + 0.04, cz);
    crownPivot.userData.isPalmCrown = true;
    crownPivot.userData.baseRotZ = -leanDir * 0.12;
    crownPivot.rotation.z = -leanDir * 0.12;

    const frondTotal = 10;
    for (let f = 0; f < frondTotal; f++) {
      const isUpper = f % 2 === 0;
      const angle = (f / frondTotal) * Math.PI * 2 + (isUpper ? 0.18 : 0.48) + seed * 0.3;
      const frond = new THREE.Mesh(
        geos.palmFrond,
        isUpper ? mats.frondBright : mats.frondDeep,
      );
      const fScale = isUpper ? 0.88 : 1.06;
      frond.scale.set(fScale, fScale, fScale * 1.05);
      frond.rotation.y = angle;
      frond.rotation.z = isUpper ? 0.34 : -0.02;
      frond.rotation.x = isUpper ? 0.08 : -0.10;
      tagTreeMeshForCartoonInk(frond, !opts?.flatMaterials);
      crownPivot.add(frond);
    }
    group.add(crownPivot);
    return group;
  }

  if (type === 'banana') {
    const baseClump = new THREE.Mesh(geos.canopyLobe, mats.trunkDark);
    baseClump.scale.set(0.38, 0.18, 0.38);
    baseClump.position.set(0, 0.09, 0);
    tagTreeMeshForCartoonInk(baseClump);
    group.add(baseClump);

    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(
        geos.palmBarkRing,
        s === 0 ? mats.trunkWarm : mats.bananaStem,
      );
      const r = 0.26 - s * 0.04;
      seg.scale.set(r, 0.92, r);
      seg.position.set(s * 0.03, 0.44 + s * 0.82, 0);
      seg.rotation.z = -0.04 * s;
      tagTreeMeshForCartoonInk(seg);
      group.add(seg);
    }

    const leafCount = 7;
    for (let l = 0; l < leafCount; l++) {
      const isInner = l % 2 === 1;
      const a = (l / leafCount) * Math.PI * 2 + seed * 0.4;
      const leaf = new THREE.Mesh(
        geos.bananaLeaf,
        isInner ? mats.frondBright : mats.frondDeep,
      );
      const ls = isInner ? 0.92 : 1.08;
      leaf.scale.set(ls, ls, ls);
      leaf.position.set(0.08, 2.52 + (isInner ? 0.16 : 0), 0);
      leaf.rotation.y = a;
      leaf.rotation.z = isInner ? 0.42 : 0.10;
      leaf.rotation.x = isInner ? 0.06 : -0.08;
      tagTreeMeshForCartoonInk(leaf, !opts?.flatMaterials);
      group.add(leaf);
    }

    const bananaFlower = new THREE.Mesh(sharedGeos.cone, mats.bananaBud);
    bananaFlower.scale.set(0.16, 0.42, 0.16);
    bananaFlower.position.set(0.36, 2.02, 0.12);
    bananaFlower.rotation.x = Math.PI;
    bananaFlower.rotation.z = 0.15;
    tagTreeMeshForCartoonInk(bananaFlower);
    group.add(bananaFlower);
    return group;
  }

  // Sculpted flared trunk + 3 forked Y-branches for Mango / Ipê / Bougainvillea
  const rootMound = new THREE.Mesh(geos.canopyLobe, mats.trunkDark);
  rootMound.scale.set(0.46, 0.22, 0.46);
  rootMound.position.set(0, 0.10, 0);
  tagTreeMeshForCartoonInk(rootMound);
  group.add(rootMound);

  const lowerTrunk = new THREE.Mesh(geos.branchSegment, mats.trunkWarm);
  lowerTrunk.scale.set(0.34, 1.55, 0.34);
  lowerTrunk.position.set(0, 0.78, 0);
  lowerTrunk.rotation.z = 0.05;
  tagTreeMeshForCartoonInk(lowerTrunk);
  group.add(lowerTrunk);

  const upperTrunk = new THREE.Mesh(geos.branchSegment, mats.trunkWarm);
  upperTrunk.scale.set(0.26, 1.35, 0.26);
  upperTrunk.position.set(-0.06, 1.98, 0.02);
  upperTrunk.rotation.z = -0.08;
  tagTreeMeshForCartoonInk(upperTrunk);
  group.add(upperTrunk);

  const branchSpecs = [
    { px: -0.34, py: 2.65, pz: 0.22, rz: 0.56, rx: 0.26 },
    { px: 0.36, py: 2.72, pz: -0.18, rz: -0.52, rx: -0.24 },
    { px: 0.04, py: 2.82, pz: -0.26, rz: -0.14, rx: -0.46 },
  ];
  for (const b of branchSpecs) {
    const branch = new THREE.Mesh(geos.branchSegment, mats.trunkDark);
    branch.scale.set(0.14, 1.05, 0.14);
    branch.position.set(b.px, b.py, b.pz);
    branch.rotation.set(b.rx, 0, b.rz);
    tagTreeMeshForCartoonInk(branch);
    group.add(branch);
  }

  const mainMat =
    type === 'ipe_amarelo'
      ? mats.ipeGold
      : type === 'bougainvillea'
        ? mats.bougainvilleaMagenta
        : mats.crownEmerald;
  const underMat =
    type === 'ipe_amarelo'
      ? mats.ipeGoldWarm
      : type === 'bougainvillea'
        ? mats.crownUnderShade
        : mats.crownUnderShade;
  const highlightMat =
    type === 'ipe_amarelo'
      ? mats.ipeGold
      : type === 'bougainvillea'
        ? mats.bougainvilleaDeep
        : mats.crownLimeHighlight;

  const crownClusters = [
    { x: -0.78, y: 2.95, z: 0.45, rx: 1.05, ry: 0.82, rz: 1.02, mat: underMat, rot: 0.4 },
    { x: 0.84, y: 3.02, z: -0.35, rx: 1.12, ry: 0.84, rz: 1.05, mat: underMat, rot: 1.1 },
    { x: 0.12, y: 2.88, z: -0.78, rx: 0.98, ry: 0.78, rz: 0.98, mat: underMat, rot: 2.0 },
    { x: 0, y: 3.55, z: 0.1, rx: 1.48, ry: 1.12, rz: 1.44, mat: mainMat, rot: 0.2 },
    { x: -0.72, y: 3.35, z: 0.42, rx: 1.06, ry: 0.86, rz: 1.02, mat: mainMat, rot: 1.6 },
    { x: 0.78, y: 3.42, z: -0.26, rx: 1.08, ry: 0.88, rz: 1.04, mat: mainMat, rot: 2.5 },
    { x: 0.18, y: 4.35, z: 0.22, rx: 1.04, ry: 0.86, rz: 1.0, mat: highlightMat, rot: 0.8 },
    { x: -0.35, y: 4.18, z: -0.32, rx: 0.88, ry: 0.74, rz: 0.88, mat: highlightMat, rot: 1.9 },
  ];
  for (const c of crownClusters) {
    const lobe = new THREE.Mesh(geos.canopyLobe, c.mat);
    lobe.scale.set(c.rx, c.ry, c.rz);
    lobe.position.set(c.x, c.y, c.z);
    lobe.rotation.set(0.12, c.rot, -0.08);
    tagTreeMeshForCartoonInk(lobe);
    group.add(lobe);
  }

  if (type === 'mango') {
    const mangoSpots = [
      [-0.82, 2.52, 0.52],
      [0.74, 2.60, 0.35],
      [0.24, 2.55, -0.74],
      [-0.25, 2.75, 0.92],
    ];
    for (const [mx, my, mz] of mangoSpots) {
      const fruit = new THREE.Mesh(sharedGeos.sphere, mats.mangoFruit);
      fruit.scale.set(0.14, 0.19, 0.14);
      fruit.position.set(mx, my, mz);
      tagTreeMeshForCartoonInk(fruit);
      group.add(fruit);
    }
  }

  return group;
}

/**
 * Builds a 3D Volumetric Multi-Plane Illustrated PNG Cutout Arrangement ("em png desenho pra dar sensacao 3d")
 * featuring lush grass blades, golden Sunflowers ("Girassóis"), and Red/Pink Roses ("Rosas").
 * Uses 3 intersecting angled cutout planes so the arrangement looks rich and three-dimensional from every camera angle!
 */
let sharedFloralAtlasMat: THREE.MeshBasicMaterial | null = null;
const floralAtlasPlaneGeoCache = new Map<string, THREE.PlaneGeometry>();

function getSharedFloralCutoutMat(maxAnisotropy = 4): THREE.MeshBasicMaterial {
  if (!sharedFloralAtlasMat) {
    sharedFloralAtlasMat = new THREE.MeshBasicMaterial({
      map: createFloralGardenCutoutAtlasTexture(maxAnisotropy),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
    });
    applyWorldCurvatureToMaterial(sharedFloralAtlasMat);
  }
  return sharedFloralAtlasMat;
}

function getFloralAtlasPlaneGeo(
  width: number,
  height: number,
  variant: number,
): THREE.PlaneGeometry {
  const v = ((variant % 4) + 4) % 4;
  const key = `${width.toFixed(2)}_${height.toFixed(2)}_${v}`;
  let geo = floralAtlasPlaneGeoCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(width, height);
    const uv = geo.attributes.uv;
    const { u0, v0, u1, v1 } = getFloralAtlasUvBounds(v);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    uv.needsUpdate = true;
    floralAtlasPlaneGeoCache.set(key, geo);
  }
  return geo;
}

function buildFloralGardenCutoutCluster(
  width: number,
  height: number,
  variantSeed: number,
  maxAnisotropy = 4,
): THREE.Group {
  const cluster = new THREE.Group();
  const cutoutMat = getSharedFloralCutoutMat(maxAnisotropy);

  // 1. Primary street-facing floral & grass cutout plane
  const frontPlane = new THREE.Mesh(
    getFloralAtlasPlaneGeo(width, height, variantSeed),
    cutoutMat,
  );
  frontPlane.position.set(0, height * 0.46, 0.04);
  frontPlane.userData.noCartoonOutline = true;
  cluster.add(frontPlane);

  // 2. Angled cross-plane (+28 deg) facing the oncoming camera for 3D depth parallax
  const crossLeft = new THREE.Mesh(
    getFloralAtlasPlaneGeo(width, height, variantSeed + 1),
    cutoutMat,
  );
  crossLeft.scale.set(0.88, 0.96, 1.0);
  crossLeft.position.set(-width * 0.06, height * 0.45, 0);
  crossLeft.rotation.y = 0.48;
  crossLeft.userData.noCartoonOutline = true;
  cluster.add(crossLeft);

  // 3. Opposite angled cross-plane (-28 deg) completing the 3D bouquet volume
  const crossRight = new THREE.Mesh(
    getFloralAtlasPlaneGeo(width, height, variantSeed + 2),
    cutoutMat,
  );
  crossRight.scale.set(0.88, 0.96, 1.0);
  crossRight.position.set(width * 0.06, height * 0.45, -0.03);
  crossRight.rotation.y = -0.48;
  crossRight.userData.noCartoonOutline = true;
  cluster.add(crossRight);

  return cluster;
}

/**
 * Builds a 2-Story Brazilian Brick House Under Construction ("Casa Nova em Construção de 2 Andares em Tijolo Baiano")
 * with ground-floor brick masonry, poured 2nd-floor concrete slab (laje) with timber shores (escoras) & scaffolding (andaimes),
 * and 2nd-story half-built brick walls with raw concrete columns and exposed steel rebar (vergalhões).
 */
function buildVacantLotOrBrickConstruction(
  variantSeed: number,
  lotWidth: number,
  lotDepth: number,
): THREE.Group {
  const g = new THREE.Group();

  // 1. Earthy construction lot ground patch with deep grounding skirt so it never floats on the curved street
  const dirtPatch = new THREE.Mesh(sharedGeos.unitBox, sharedMats.vacantDirt);
  dirtPatch.scale.set(lotWidth - 0.2, 0.48, lotDepth * 0.94);
  dirtPatch.position.set(0, -0.1, 0);
  g.add(dirtPatch);

  for (let b = 0; b < 3; b++) {
    const bx = -lotWidth * 0.34 + b * 0.32 * lotWidth;
    const bz = -lotDepth * 0.28 + ((b * 3) % 3) * 0.85;
    const floralCluster = buildFloralGardenCutoutCluster(1.25, 0.72, variantSeed + b);
    floralCluster.position.set(bx, 0.12, bz);
    g.add(floralCluster);
  }

  const wallW = Math.min(lotWidth * 0.82, 5.4);
  const wallD = lotDepth * 0.74;
  const zFront = wallD * 0.5;
  const groundH = 2.75;
  const slabY = groundH + 0.12;
  const secondFloorH = 2.25;

  // 2. First Story (Térreo) Red Clay Brick Walls ("Alvenaria de Tijolo Baiano do 1º Andar")
  // Left & Right front wall piers framing an open doorway & window opening
  const frontLeftPier = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  frontLeftPier.scale.set(wallW * 0.34, groundH, 0.26);
  frontLeftPier.position.set(-wallW * 0.33, groundH * 0.5 + 0.08, zFront);
  g.add(frontLeftPier);

  const frontRightPier = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  frontRightPier.scale.set(wallW * 0.36, groundH * 0.46, 0.26);
  frontRightPier.position.set(wallW * 0.28, groundH * 0.23 + 0.08, zFront);
  g.add(frontRightPier);

  // Concrete lintel beam ("viga cinta de amarração") above ground floor openings
  const groundLintel = new THREE.Mesh(sharedGeos.unitBox, sharedMats.rawConcretePillar);
  groundLintel.scale.set(wallW + 0.16, 0.28, 0.3);
  groundLintel.position.set(0, groundH - 0.06, zFront);
  g.add(groundLintel);

  // Ground-floor side & back clay brick walls
  for (const sideSign of [-1, 1]) {
    const sideWall = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrickDark);
    sideWall.scale.set(0.26, groundH, wallD);
    sideWall.position.set(sideSign * (wallW * 0.48), groundH * 0.5 + 0.08, 0);
    g.add(sideWall);
  }

  const backWall1 = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  backWall1.scale.set(wallW, groundH, 0.26);
  backWall1.position.set(0, groundH * 0.5 + 0.08, -wallD * 0.48);
  g.add(backWall1);

  // 3. Poured 2nd-Floor Concrete Slab ("Laje de Concreto do 2º Andar") with Eucalyptus Timber Shores ("Escoras")
  const secondFloorSlab = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
  secondFloorSlab.scale.set(
    Math.min(wallW + 0.45, Math.max(wallW, lotWidth - 0.16)),
    0.24,
    Math.min(wallD + 0.45, Math.max(wallD, lotDepth - 0.16)),
  );
  secondFloorSlab.position.set(0, slabY, 0.12);
  g.add(secondFloorSlab);

  // Wooden shoring props ("escoras de eucalipto segurando a laje")
  for (const sx of [-wallW * 0.28, 0.05, wallW * 0.32]) {
    const shore = new THREE.Mesh(sharedGeos.cylinder, sharedMats.scaffoldWood);
    shore.scale.set(0.05, groundH - 0.1, 0.05);
    shore.position.set(sx, groundH * 0.5, zFront + 0.28);
    shore.rotation.z = sx * 0.03;
    g.add(shore);
  }

  // Exterior wooden scaffolding ("andaime de madeira na fachada")
  for (const ax of [-wallW * 0.38, wallW * 0.38]) {
    const leg = new THREE.Mesh(sharedGeos.unitBox, sharedMats.scaffoldWood);
    leg.scale.set(0.1, slabY + 1.1, 0.1);
    leg.position.set(ax, (slabY + 1.1) * 0.5, zFront + 0.68);
    g.add(leg);
  }
  const scaffoldPlank = new THREE.Mesh(sharedGeos.unitBox, sharedMats.scaffoldWood);
  scaffoldPlank.scale.set(wallW * 0.92, 0.09, 0.48);
  scaffoldPlank.position.set(0, slabY - 0.15, zFront + 0.58);
  g.add(scaffoldPlank);

  // 4. Second Story Under Construction ("2º Andar em Construção com Tijolos Escalonados e Colunas com Vergalhões")
  const upperBaseY = slabY + 0.12;

  // Half-built 2nd floor front brick wall with window gap
  const upperFrontLeft = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  upperFrontLeft.scale.set(wallW * 0.44, secondFloorH * 0.72, 0.24);
  upperFrontLeft.position.set(-wallW * 0.24, upperBaseY + secondFloorH * 0.36, zFront);
  g.add(upperFrontLeft);

  const upperFrontRight = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  upperFrontRight.scale.set(wallW * 0.32, secondFloorH * 0.48, 0.24);
  upperFrontRight.position.set(wallW * 0.28, upperBaseY + secondFloorH * 0.24, zFront);
  g.add(upperFrontRight);

  // Stepped brick courses on the 2nd floor walls ("tijolos escalonados no 2º andar")
  for (let s = 0; s < 4; s++) {
    const stepBrick = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrickDark);
    stepBrick.scale.set(0.52, 0.24, 0.25);
    stepBrick.position.set(
      -wallW * 0.36 + s * 0.46,
      upperBaseY + secondFloorH * 0.72 + (s % 2) * 0.22,
      zFront,
    );
    g.add(stepBrick);
  }

  // 2nd floor side & back brick walls
  const upperLeftWall = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrickDark);
  upperLeftWall.scale.set(0.24, secondFloorH * 0.88, wallD);
  upperLeftWall.position.set(-wallW * 0.48, upperBaseY + secondFloorH * 0.44, 0);
  g.add(upperLeftWall);

  const upperRightWall = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrickDark);
  upperRightWall.scale.set(0.24, secondFloorH * 0.65, wallD * 0.85);
  upperRightWall.position.set(wallW * 0.48, upperBaseY + secondFloorH * 0.32, -wallD * 0.06);
  g.add(upperRightWall);

  const upperBackWall = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
  upperBackWall.scale.set(wallW, secondFloorH * 0.92, 0.24);
  upperBackWall.position.set(0, upperBaseY + secondFloorH * 0.46, -wallD * 0.48);
  g.add(upperBackWall);

  // Full 2-Story Raw Concrete Structural Columns + Protruding Steel Rebar ("Colunas de 2 Andares com Vergalhões")
  const totalPillarH = upperBaseY + secondFloorH + 0.25;
  const pillarCoords = [
    { x: -wallW * 0.48, z: zFront },
    { x: 0.0, z: zFront },
    { x: wallW * 0.48, z: zFront },
    { x: -wallW * 0.48, z: -wallD * 0.48 },
    { x: wallW * 0.48, z: -wallD * 0.48 },
  ];
  for (const pc of pillarCoords) {
    const col = new THREE.Mesh(sharedGeos.unitBox, sharedMats.rawConcretePillar);
    col.scale.set(0.3, totalPillarH, 0.3);
    col.position.set(pc.x, totalPillarH * 0.5, pc.z);
    g.add(col);

    for (const rx of [-0.06, 0.06]) {
      const rebar = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
      rebar.scale.set(0.022, 0.72, 0.022);
      rebar.position.set(pc.x + rx, totalPillarH + 0.34, pc.z);
      g.add(rebar);
    }
  }

  // 5. Stacked Pallets of Red Clay Bricks & Sand Mound in Front of the 2-Story Construction
  for (let p = 0; p < 2; p++) {
    const brickStack = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
    brickStack.scale.set(0.82, 0.58 + (p % 2) * 0.22, 0.62);
    brickStack.position.set(wallW * 0.26 - p * 0.65, 0.32, zFront + 0.82);
    g.add(brickStack);
  }

  const sandMound = new THREE.Mesh(sharedGeos.cone, sharedMats.sandPile);
  sandMound.scale.set(1.05, 0.68, 1.05);
  sandMound.position.set(-wallW * 0.25, 0.34, zFront + 0.88);
  g.add(sandMound);

  if (variantSeed % 2 === 0) {
    // Blue water tank waiting on the 2nd floor slab to be installed
    const tank = new THREE.Mesh(sharedGeos.cylinder, sharedMats.waterTankBlue);
    tank.scale.set(0.58, 0.68, 0.58);
    tank.position.set(wallW * 0.18, upperBaseY + 0.35, -0.2);
    g.add(tank);
  }

  return g;
}

/**
 * Helper to construct a complete Brazilian facade (Door, Window, Garage Gate, Meter Box, Planter, Awning)
 * on a local +Z plane of width `W` and height `H`.
 */
function buildFacadeElements(
  spec: HouseVariationSpec,
  W: number,
  groundH: number,
  upperH: number,
  D: number,
  isPrimaryStreetFace: boolean,
  commercialFront = false,
): THREE.Group {
  const fg = new THREE.Group();
  const zSurface = D / 2;

  const doorTex = getHandPaintedDoorTexture(spec.doorColor);
  const doorMat = new THREE.MeshStandardMaterial({
    map: doorTex,
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.08,
  });
  doorMat.userData.isHouseFadeableMat = true;

  const winTex = getHandPaintedWindowTexture(
    spec.windowColor,
    spec.hasLouveredWindow,
    spec.hasWindowGrille,
  );
  const winMat = new THREE.MeshStandardMaterial({
    map: winTex,
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.15,
  });
  winMat.userData.isHouseFadeableMat = true;

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trimColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  trimMat.userData.isHouseFadeableMat = true;

  const doorX =
    spec.doorSide === 'left' ? -W * 0.25 : spec.doorSide === 'right' ? W * 0.26 : 0;
  const winX =
    spec.doorSide === 'left' ? W * 0.18 : spec.doorSide === 'right' ? -W * 0.2 : -W * 0.26;

  if (isPrimaryStreetFace && !commercialFront) {
    // 1. Front Door + Recessed Frame + Concrete Steps
    const doorFrame = new THREE.Mesh(sharedGeos.unitBox, trimMat);
    doorFrame.scale.set(1.38, 2.48, 0.18);
    doorFrame.position.set(doorX, 1.32, zSurface + 0.05);
    fg.add(doorFrame);

    const doorMesh = new THREE.Mesh(sharedGeos.unitBox, doorMat);
    doorMesh.scale.set(1.18, 2.32, 0.12);
    doorMesh.position.set(doorX, 1.28, zSurface + 0.11);
    fg.add(doorMesh);

    const step1 = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
    step1.scale.set(1.55, 0.16, 0.45);
    step1.position.set(doorX, 0.08, zSurface + 0.22);
    fg.add(step1);

    const step2 = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
    step2.scale.set(1.38, 0.14, 0.28);
    step2.position.set(doorX, 0.2, zSurface + 0.14);
    fg.add(step2);

    // 2. Garage Gate (Portão Basculante) OR Ground Floor Window
    if (spec.hasGarageGate) {
      const gateTex = getHandPaintedGarageGateTexture(spec.gateColor);
      const gateMat = new THREE.MeshStandardMaterial({
        map: gateTex,
        color: 0xffffff,
        roughness: 0.48,
        metalness: 0.45,
      });

      const gateFrame = new THREE.Mesh(sharedGeos.unitBox, trimMat);
      gateFrame.scale.set(2.85, 2.65, 0.22);
      gateFrame.position.set(winX, 1.35, zSurface + 0.06);
      fg.add(gateFrame);

      const gateMesh = new THREE.Mesh(sharedGeos.unitBox, gateMat);
      gateMesh.scale.set(2.62, 2.48, 0.14);
      gateMesh.position.set(winX, 1.32, zSurface + 0.13);
      fg.add(gateMesh);
    } else {
      const winFrame = new THREE.Mesh(sharedGeos.unitBox, trimMat);
      winFrame.scale.set(1.95, 1.48, 0.16);
      winFrame.position.set(winX, 1.82, zSurface + 0.05);
      fg.add(winFrame);

      const winMesh = new THREE.Mesh(sharedGeos.unitBox, winMat);
      winMesh.scale.set(1.76, 1.3, 0.12);
      winMesh.position.set(winX, 1.82, zSurface + 0.1);
      fg.add(winMesh);

      const sill = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
      sill.scale.set(2.08, 0.12, 0.26);
      sill.position.set(winX, 1.06, zSurface + 0.12);
      fg.add(sill);
    }

    // 3. Brazilian Electricity Meter Box ("Padrão de Luz")
    if (spec.hasElectricMeter) {
      const meterX = spec.doorSide === 'left' ? -W * 0.43 : W * 0.43;
      const box = new THREE.Mesh(sharedGeos.unitBox, sharedMats.meterBox);
      box.scale.set(0.38, 0.52, 0.18);
      box.position.set(meterX, 1.75, zSurface + 0.09);
      fg.add(box);

      const visor = new THREE.Mesh(sharedGeos.unitBox, sharedMats.meterGlass);
      visor.scale.set(0.24, 0.2, 0.06);
      visor.position.set(meterX, 1.82, zSurface + 0.17);
      fg.add(visor);

      const pipe = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
      pipe.scale.set(0.035, groundH - 1.6, 0.035);
      pipe.position.set(meterX, 1.75 + (groundH - 1.6) / 2, zSurface + 0.08);
      fg.add(pipe);
    }

    // 4. Planter Box ("Jardineira") with 3D Illustrated PNG-Style Grass, Sunflowers ("Girassóis") & Roses ("Rosas")
    if (spec.hasPlanterBox || spec.id % 2 === 0) {
      const planterX = spec.hasGarageGate ? 0.05 : winX;
      const planter = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
      planter.scale.set(1.62, 0.48, 0.52);
      planter.position.set(planterX, 0.24, zSurface + 0.28);
      fg.add(planter);

      // Rich dark soil bed inside top of planter box
      const soilBed = new THREE.Mesh(sharedGeos.unitBox, sharedMats.vacantDirt);
      soilBed.scale.set(1.5, 0.08, 0.4);
      soilBed.position.set(planterX, 0.47, zSurface + 0.28);
      fg.add(soilBed);

      // Multi-layered 3D Illustrated PNG Cutout of Grass, Sunflowers ("Girassóis") & Roses ("Rosas")
      const floralCutout = buildFloralGardenCutoutCluster(1.58, 0.86, spec.id);
      floralCutout.position.set(planterX, 0.46, zSurface + 0.28);
      fg.add(floralCutout);
    }

    // 5. Striped Commercial Awning
    if (spec.hasStripedAwning) {
      const awningGroup = new THREE.Group();
      const stripes = 6;
      const stripeW = (W * 0.86) / stripes;
      for (let s = 0; s < stripes; s++) {
        const sMat = new THREE.MeshStandardMaterial({
          color: s % 2 === 0 ? 0xdc2626 : 0xfef9c3,
          roughness: 0.6,
        });
        const slab = new THREE.Mesh(sharedGeos.unitBox, sMat);
        slab.scale.set(stripeW, 0.12, 1.15);
        slab.position.set(-W * 0.43 + stripeW * (s + 0.5), groundH - 0.55, zSurface + 0.55);
        slab.rotation.x = 0.32;
        awningGroup.add(slab);
      }
      fg.add(awningGroup);
    }
  }

  if (isPrimaryStreetFace) {
    // 6. Upper Story Balcony & Sliding Glass Door
    if (spec.stories === 2 && upperH > 0) {
      const upperFloorY = groundH;
      if (spec.hasBalcony && !commercialFront) {
        const balcSlab = new THREE.Mesh(sharedGeos.unitBox, trimMat);
        balcSlab.scale.set(W + 0.3, 0.28, 1.15);
        balcSlab.position.set(0, upperFloorY + 0.05, zSurface + 0.48);
        fg.add(balcSlab);

        const railTop = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
        railTop.scale.set(W + 0.1, 0.07, 0.07);
        railTop.position.set(0, upperFloorY + 1.05, zSurface + 0.98);
        fg.add(railTop);

        const postCount = 7;
        for (let p = 0; p < postCount; p++) {
          const px = -W * 0.48 + (p / (postCount - 1)) * (W * 0.96);
          const post = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
          post.scale.set(0.06, 0.92, 0.06);
          post.position.set(px, upperFloorY + 0.58, zSurface + 0.98);
          fg.add(post);
        }

        const pot = new THREE.Mesh(sharedGeos.cylinder, sharedMats.terracottaPot);
        pot.scale.set(0.24, 0.34, 0.24);
        pot.position.set(-W * 0.28, upperFloorY + 0.35, zSurface + 0.72);
        fg.add(pot);

        const balconyFlowers = buildFloralGardenCutoutCluster(0.75, 0.58, spec.id + 2);
        balconyFlowers.position.set(-W * 0.28, upperFloorY + 0.48, zSurface + 0.72);
        fg.add(balconyFlowers);
      } else if (spec.hasBalcony && commercialFront) {
        // Guardrail flush on facade above shop marquee so it never slices store signage
        const julietTop = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
        julietTop.scale.set(W * 0.62, 0.06, 0.06);
        julietTop.position.set(-0.2, upperFloorY + 1.12, zSurface + 0.15);
        fg.add(julietTop);
      }

      const upperDoor = new THREE.Mesh(sharedGeos.unitBox, winMat);
      upperDoor.scale.set(1.85, commercialFront ? 1.56 : 2.1, 0.14);
      upperDoor.position.set(-0.2, upperFloorY + (commercialFront ? 1.44 : 1.15), zSurface + 0.08);
      fg.add(upperDoor);

      const smallWin = new THREE.Mesh(sharedGeos.unitBox, winMat);
      smallWin.scale.set(0.68, 0.68, 0.14);
      smallWin.position.set(W * 0.3, upperFloorY + 1.85, zSurface + 0.08);
      fg.add(smallWin);
    }

    // 7. Front Porch & Low Front Boundary Wall (residential only; kept out of shops/bars)
    if (spec.hasFrontWall && !commercialFront) {
      const wallMat = new THREE.MeshStandardMaterial({
        color: spec.wallColor,
        roughness: 0.75,
      });
      const leftWall = new THREE.Mesh(sharedGeos.unitBox, wallMat);
      leftWall.scale.set(W * 0.52, 1.35, 0.28);
      leftWall.position.set(-W * 0.22, 0.68, zSurface + 1.35);
      fg.add(leftWall);

      const rightWall = new THREE.Mesh(sharedGeos.unitBox, wallMat);
      rightWall.scale.set(W * 0.22, 1.35, 0.28);
      rightWall.position.set(W * 0.38, 0.68, zSurface + 1.35);
      fg.add(rightWall);

      for (const px of [-W * 0.44, 0.12, W * 0.44]) {
        const pillar = new THREE.Mesh(sharedGeos.unitBox, sharedMats.rafterWood);
        pillar.scale.set(0.22, groundH - 0.3, 0.22);
        pillar.position.set(px, (groundH - 0.3) / 2, zSurface + 1.25);
        fg.add(pillar);
      }
    }
  } else {
    // Camera-facing side wall (+Z in world): rich windows + sills so the player sees crisp architectural detail
    const sideWinFrame = new THREE.Mesh(sharedGeos.unitBox, trimMat);
    sideWinFrame.scale.set(1.75, 1.38, 0.16);
    sideWinFrame.position.set(0, 1.85, zSurface + 0.05);
    fg.add(sideWinFrame);

    const sideWin = new THREE.Mesh(sharedGeos.unitBox, winMat);
    sideWin.scale.set(1.56, 1.2, 0.12);
    sideWin.position.set(0, 1.85, zSurface + 0.1);
    fg.add(sideWin);

    const sideSill = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
    sideSill.scale.set(1.88, 0.12, 0.24);
    sideSill.position.set(0, 1.12, zSurface + 0.11);
    fg.add(sideSill);

    if (spec.stories === 2 && upperH > 0) {
      const upperSideWinFrame = new THREE.Mesh(sharedGeos.unitBox, trimMat);
      upperSideWinFrame.scale.set(1.75, 1.38, 0.16);
      upperSideWinFrame.position.set(0, groundH + 1.55, zSurface + 0.05);
      fg.add(upperSideWinFrame);

      const upperSideWin = new THREE.Mesh(sharedGeos.unitBox, winMat);
      upperSideWin.scale.set(1.56, 1.2, 0.12);
      upperSideWin.position.set(0, groundH + 1.55, zSurface + 0.1);
      fg.add(upperSideWin);
    }
  }

  return fg;
}

const mercadinhoInteriorMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
const mercadinhoRedRackMat = new THREE.MeshStandardMaterial({
  color: 0xdc2626,
  roughness: 0.42,
  metalness: 0.25,
});
const mercadinhoYellowChairMat = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  roughness: 0.36,
  metalness: 0.08,
});
const mercadinhoBlueAwningMat = new THREE.MeshStandardMaterial({
  color: 0x1d4ed8,
  roughness: 0.48,
  metalness: 0.12,
});
const mercadinhoLimeAwningMat = new THREE.MeshStandardMaterial({
  color: 0x84cc16,
  roughness: 0.52,
  metalness: 0.08,
});
const snackBagMats = [
  new THREE.MeshBasicMaterial({ color: 0xef4444 }), // Red chip bag
  new THREE.MeshBasicMaterial({ color: 0xfacc15 }), // Yellow corn snack bag
  new THREE.MeshBasicMaterial({ color: 0x22c55e }), // Green onion snack bag
  new THREE.MeshBasicMaterial({ color: 0x3b82f6 }), // Blue cheese snack bag
  new THREE.MeshBasicMaterial({ color: 0xf97316 }), // Orange bacon snack bag
  new THREE.MeshBasicMaterial({ color: 0xec4899 }), // Pink sweet snack bag
];

/**
 * Builds an Authentic Brazilian Neighborhood Grocery Store ("Mercadinho do Bairro / Mercearia")
 * or Sidewalk Bar ("Bar & Petiscos") matching the user's 3 reference photos:
 * - Prominent, high-contrast Store Name Signboards ("Mercadinho Compra Certa", "MERCEARIA SÃO JOÃO · R$ 1,99", "MERCEARIA LUIZA Nº 298")
 *   mounted both on the street facade AND angled toward the oncoming player camera so the name stands out unmistakably!
 * - Wide open roll-up commercial entrance with a red beverage refrigerator ("Geladeira Vermelha de Bebidas") and stocked shelves inside
 * - Sidewalk products ("produtos na calçada"): red wire chip/snack display racks, banana/fruit crates, broom/bucket stand,
 *   and hanging colorful balls & snack strips under the awning
 * - Sidewalk Bar Tables & Plastic Chairs ("mesas e cadeiras plásticas amarelas e vermelhas de bar na calçada")
 */
function buildMercadinhoOrBarFront(
  spec: HouseVariationSpec,
  W: number,
  groundH: number,
  D: number,
  side: 'left' | 'right',
  maxAnisotropy: number,
): THREE.Group {
  const mg = new THREE.Group();
  const zSurface = D / 2;
  const variant = Math.floor(spec.id / 3) % 4;
  // In local houseGroup space (before ±90° Y rotation), `towardsCameraSign` points toward world +Z (the player camera!)
  const towardsCameraSign = side === 'left' ? -1 : 1;

  const signTex = createMercadinhoSignTexture(variant, maxAnisotropy);
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldCurvatureToMaterial(signMat);

  // 1. Wide Open Commercial Storefront Recess + Rolled-Up Corrugated Steel Shutter ("Porta de Aço Aberta")
  const openW = W * 0.56;
  const openH = 2.48;
  const openX = -towardsCameraSign * (W * 0.08);

  const interiorBox = new THREE.Mesh(sharedGeos.unitBox, mercadinhoInteriorMat);
  interiorBox.scale.set(openW, openH, 0.16);
  interiorBox.position.set(openX, openH * 0.5 + 0.12, zSurface + 0.14);
  mg.add(interiorBox);

  // Rolled-up steel door header box at top of entrance
  const shutterRoll = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
  shutterRoll.scale.set(openW + 0.24, 0.34, 0.32);
  shutterRoll.position.set(openX, openH + 0.22, zSurface + 0.22);
  mg.add(shutterRoll);

  // Inside Storefront: Iconic Red Drink Refrigerator ("Geladeira de Refrigerante/Cerveja") + Stocked Shelves
  const fridgeBody = new THREE.Mesh(sharedGeos.unitBox, mercadinhoRedRackMat);
  fridgeBody.scale.set(0.88, 2.05, 0.42);
  fridgeBody.position.set(openX - 0.95, 1.15, zSurface + 0.22);
  mg.add(fridgeBody);

  const fridgeGlass = new THREE.Mesh(sharedGeos.unitBox, sharedMats.meterGlass);
  fridgeGlass.scale.set(0.72, 1.35, 0.08);
  fridgeGlass.position.set(openX - 0.95, 1.25, zSurface + 0.43);
  mg.add(fridgeGlass);

  // Colorful stocked counter/shelves visible inside the open store entrance
  for (let row = 0; row < 3; row++) {
    const shelf = new THREE.Mesh(
      sharedGeos.unitBox,
      snackBagMats[(row + variant) % snackBagMats.length],
    );
    shelf.scale.set(openW * 0.48, 0.26, 0.22);
    shelf.position.set(openX + 0.65, 0.65 + row * 0.58, zSurface + 0.22);
    mg.add(shelf);
  }

  // 2. Projecting Commercial Awning ("Toldo de Mercadinho") Over the Sidewalk
  const layout = computeMercadinhoSignLayout(spec, side);
  const awningMat =
    variant === 2
      ? mercadinhoBlueAwningMat
      : variant === 1
        ? mercadinhoLimeAwningMat
        : mercadinhoRedRackMat;
  const awningRoof = new THREE.Mesh(sharedGeos.unitBox, awningMat);
  awningRoof.scale.set(layout.awningW, 0.14, layout.awningDepth);
  awningRoof.position.set(0, layout.awningY, layout.awningZ);
  awningRoof.rotation.x = 0.16;
  mg.add(awningRoof);

  // Front steel awning support poles on the sidewalk
  for (const px of [-W * 0.42, W * 0.42]) {
    const pole = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
    pole.scale.set(0.045, groundH - 0.82, 0.045);
    pole.position.set(px, (groundH - 0.82) * 0.5, layout.awningPoleZ);
    mg.add(pole);
  }

  // 3. PROMINENT HIGHLIGHTED STORE NAME SIGNBOARDS ("deixe nome do mercado bem destacado")
  // 3A. Large Main Street-Facing Fascia Signboard above the awning (strictly below roofs & upper windows)
  const mainSignFrame = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  mainSignFrame.scale.set(layout.mainSignW + 0.18, layout.mainSignH + 0.14, 0.16);
  mainSignFrame.position.set(0, layout.mainSignY, layout.mainSignZ);
  mg.add(mainSignFrame);

  const mainSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(layout.mainSignW, layout.mainSignH),
    signMat,
  );
  mainSignFace.position.set(0, layout.mainSignY, layout.mainSignZ + 0.09);
  mg.add(mainSignFace);

  // 3B. Compact Angled Corner Blade Signboard ("Placa Lateral em Balanço") mounted off the corner
  // so it never overlaps mainSign, roofs, upper balconies, or street utility poles.
  const bracketArm = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  bracketArm.scale.set(0.12, 0.1, 0.84);
  bracketArm.position.set(layout.wingX, layout.wingY, zSurface + 0.42);
  mg.add(bracketArm);

  const cameraWingGroup = new THREE.Group();
  const wingW = layout.wingW;
  const wingH = layout.wingH;
  cameraWingGroup.position.set(layout.wingX, layout.wingY, layout.wingZ);
  cameraWingGroup.rotation.y = layout.wingRotY;

  const wingBacking = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  wingBacking.scale.set(wingW + 0.16, wingH + 0.14, 0.14);
  cameraWingGroup.add(wingBacking);

  const wingYellowBorder = new THREE.Mesh(sharedGeos.unitBox, mercadinhoYellowChairMat);
  wingYellowBorder.scale.set(wingW + 0.08, wingH + 0.06, 0.17);
  cameraWingGroup.add(wingYellowBorder);

  const wingFaceGeo = new THREE.PlaneGeometry(wingW, wingH);
  const wingFace = new THREE.Mesh(wingFaceGeo, signMat);
  wingFace.position.set(0, 0, 0.1);
  cameraWingGroup.add(wingFace);

  const wingFaceBack = new THREE.Mesh(wingFaceGeo, signMat);
  wingFaceBack.position.set(0, 0, -0.1);
  wingFaceBack.rotation.y = Math.PI;
  cameraWingGroup.add(wingFaceBack);
  mg.add(cameraWingGroup);

  // 4. SIDEWALK PRODUCTS & DISPLAY RACKS ("produtos na calçada" matching Reference Photos 1 & 3!)
  // 4A. Two Red Wire Snack/Chip Display Racks ("Expositores de Salgadinhos Coloridos na Calçada")
  for (const rackSide of [-1, 1]) {
    const rackX = openX + rackSide * (openW * 0.44);
    const rackZ = zSurface + 0.72;

    const rackFrame = new THREE.Mesh(sharedGeos.unitBox, mercadinhoRedRackMat);
    rackFrame.scale.set(0.72, 1.54, 0.38);
    rackFrame.position.set(rackX, 0.80, rackZ);
    mg.add(rackFrame);

    // 4 tiers of colorful chip/snack bags on the rack
    for (let tier = 0; tier < 4; tier++) {
      for (let col = -1; col <= 1; col++) {
        const bagMat = snackBagMats[(tier * 2 + col + 3 + variant) % snackBagMats.length];
        const bag = new THREE.Mesh(sharedGeos.unitBox, bagMat);
        bag.scale.set(0.2, 0.26, 0.14);
        bag.position.set(rackX + col * 0.23, 0.32 + tier * 0.34, rackZ + 0.18);
        mg.add(bag);
      }
    }
  }

  // 4B. Hanging Colorful Balls & Chip Strips Under the Front Awning (kept inside awning edge!)
  for (let hIdx = -3; hIdx <= 3; hIdx++) {
    const hx = hIdx * (W * 0.11);
    const hz = zSurface + 1.02;
    const hy = groundH - 1.05;

    if (Math.abs(hIdx) % 2 === 1) {
      // Net of 2 colorful plastic beach/soccer balls hanging from the awning
      for (let b = 0; b < 2; b++) {
        const ball = new THREE.Mesh(
          sharedGeos.sphere,
          snackBagMats[(Math.abs(hIdx) + b + variant) % snackBagMats.length],
        );
        ball.scale.set(0.22, 0.22, 0.22);
        ball.position.set(hx, hy - b * 0.38, hz);
        mg.add(ball);
      }
    } else {
      // Hanging strip of colorful snack packets ("tira de salgadinhos pendurada")
      const strip = new THREE.Mesh(
        sharedGeos.unitBox,
        snackBagMats[(Math.abs(hIdx) + variant) % snackBagMats.length],
      );
      strip.scale.set(0.18, 0.78, 0.12);
      strip.position.set(hx, hy - 0.24, hz);
      mg.add(strip);
    }
  }

  // 4C. Produce / Banana Stand, Stacked Crates, White Buckets & Broom Rack on the Sidewalk Corner
  const cornerProdX = towardsCameraSign * (W * 0.34);
  const cornerProdZ = zSurface + 0.88;

  // Wooden produce crate stand + yellow/green banana bunches ("banca de bananas e frutas na calçada")
  const produceCrate = new THREE.Mesh(sharedGeos.unitBox, sharedMats.rafterWood);
  produceCrate.scale.set(0.95, 0.72, 0.68);
  produceCrate.position.set(cornerProdX, 0.38, cornerProdZ);
  mg.add(produceCrate);

  for (let b = 0; b < 3; b++) {
    const bananaBunch = new THREE.Mesh(
      sharedGeos.sphere,
      b % 2 === 0 ? mercadinhoYellowChairMat : mercadinhoLimeAwningMat,
    );
    bananaBunch.scale.set(0.28, 0.2, 0.26);
    bananaBunch.position.set(cornerProdX + (b - 1) * 0.26, 0.84, cornerProdZ);
    mg.add(bananaBunch);
  }

  // Broom & mop display rack ("vassouras e rodos na calçada" like Mercadinho Compra Certa!)
  for (let br = 0; br < 3; br++) {
    const broomStick = new THREE.Mesh(sharedGeos.cylinder, sharedMats.scaffoldWood);
    broomStick.scale.set(0.03, 1.35, 0.03);
    broomStick.position.set(cornerProdX + (br - 1) * 0.16, 0.72, cornerProdZ + 0.24);
    broomStick.rotation.z = (br - 1) * 0.08;
    mg.add(broomStick);

    const broomHead = new THREE.Mesh(
      sharedGeos.unitBox,
      snackBagMats[(br + variant) % snackBagMats.length],
    );
    broomHead.scale.set(0.26, 0.14, 0.12);
    broomHead.position.set(cornerProdX + (br - 1) * 0.18, 1.36, cornerProdZ + 0.24);
    mg.add(broomHead);
  }

  // White plastic buckets on the sidewalk edge (like Mercearia São João!)
  for (const bx of [-0.18, 0.18]) {
    const bucket = new THREE.Mesh(sharedGeos.cylinder, sharedMats.coneWhite);
    bucket.scale.set(0.16, 0.34, 0.16);
    bucket.position.set(openX + bx, 0.18, zSurface + 1.12);
    mg.add(bucket);
  }

  // 5. SIDEWALK BAR / BOTECO PLASTIC TABLES & CHAIRS ("ou alguns bar" matching Mercearia Luiza & São João!)
  const chairMat = variant % 2 === 0 ? mercadinhoYellowChairMat : mercadinhoRedRackMat;
  for (let tIdx = 0; tIdx < 2; tIdx++) {
    const tableX = -towardsCameraSign * (W * 0.30) + tIdx * towardsCameraSign * 1.48;
    const tableZ = zSurface + 1.06;

    // Square plastic bar table
    const tableTop = new THREE.Mesh(sharedGeos.unitBox, chairMat);
    tableTop.scale.set(0.78, 0.07, 0.78);
    tableTop.position.set(tableX, 0.74, tableZ);
    mg.add(tableTop);

    const tablePedestal = new THREE.Mesh(sharedGeos.unitBox, chairMat);
    tablePedestal.scale.set(0.16, 0.72, 0.16);
    tablePedestal.position.set(tableX, 0.36, tableZ);
    mg.add(tablePedestal);

    // Bottle & glass on the bar table
    const bottle = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
    bottle.scale.set(0.055, 0.26, 0.055);
    bottle.position.set(tableX, 0.9, tableZ);
    mg.add(bottle);

    // 2 plastic bar chairs flanking the table
    for (const cDir of [-1, 1]) {
      const chairX = tableX + cDir * 0.56;
      const seat = new THREE.Mesh(sharedGeos.unitBox, chairMat);
      seat.scale.set(0.42, 0.44, 0.42);
      seat.position.set(chairX, 0.22, tableZ);
      mg.add(seat);

      const backrest = new THREE.Mesh(sharedGeos.unitBox, chairMat);
      backrest.scale.set(0.08, 0.46, 0.42);
      backrest.position.set(chairX + cDir * 0.17, 0.64, tableZ);
      mg.add(backrest);
    }
  }

  return mg;
}

/**
 * Builds a complete multi-part 3D stylized Brazilian house for one of the 30 variations,
 * aligned straight facing the street (not diagonal!), plus an adjacent Terreno Baldio / Brick Construction lot.
 */
export function buildBrazilianHouse(
  spec: HouseVariationSpec,
  side: 'left' | 'right',
  maxAnisotropy = 4,
): THREE.Group {
  const houseGroup = new THREE.Group();
  houseGroup.name = `House_${spec.id}_${spec.name}`;

  const W = spec.width;
  const D = spec.depth;
  const groundH = spec.stories === 2 ? spec.height * 0.52 : spec.height;
  const upperH = spec.stories === 2 ? spec.height * 0.48 : 0;
  const totalWallH = groundH + upperH;

  // 1. Deep Ground-Anchored Concrete Foundation Plinth Slab (extends into the sidewalk so houses never float on curves)
  const foundation = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
  foundation.scale.set(W + 0.4, 0.56, D + 0.4);
  foundation.position.set(0, -0.1, 0);
  houseGroup.add(foundation);

  // 2. Ground Story Main Body with Hand-Painted Texture
  const lowerWallTex = getHandPaintedWallTexture(spec, false, maxAnisotropy);
  const lowerWallMat = new THREE.MeshStandardMaterial({
    map: lowerWallTex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  lowerWallMat.userData.isHouseFadeableMat = true;

  const lowerBody = new THREE.Mesh(sharedGeos.unitBox, lowerWallMat);
  lowerBody.scale.set(W, groundH, D);
  lowerBody.position.set(0, groundH / 2 + 0.12, 0);
  houseGroup.add(lowerBody);

  // 3. Optional Second Story Body ("Sobrado")
  if (spec.stories === 2 && upperH > 0) {
    const upperWallTex = getHandPaintedWallTexture(spec, true, maxAnisotropy);
    const upperWallMat = new THREE.MeshStandardMaterial({
      map: upperWallTex,
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.04,
    });
    upperWallMat.userData.isHouseFadeableMat = true;
    const upperBody = new THREE.Mesh(sharedGeos.unitBox, upperWallMat);
    upperBody.scale.set(W + 0.12, upperH, D + 0.12);
    upperBody.position.set(0, groundH + upperH / 2 + 0.12, 0);
    houseGroup.add(upperBody);
  }

  // 4. Primary Street-Facing Facade Elements (+Z in local group space) OR Neighborhood Mercadinho / Bar!
  const isMercadinhoOrBar = isMercadinhoOrBarSpec(spec);
  const primaryFacade = buildFacadeElements(
    spec,
    W,
    groundH,
    upperH,
    D,
    true,
    isMercadinhoOrBar,
  );
  houseGroup.add(primaryFacade);

  if (isMercadinhoOrBar) {
    const mercadinhoFront = buildMercadinhoOrBarFront(spec, W, groundH, D, side, maxAnisotropy);
    houseGroup.add(mercadinhoFront);
  }

  // 5. Secondary Camera-Facing Side Facade Elements (+Z world when rotated ±90 deg)
  const sideFacadeAngle = side === 'left' ? -Math.PI / 2 : Math.PI / 2;
  const cameraSideFacade = buildFacadeElements(spec, D, groundH, upperH, W, false);
  cameraSideFacade.rotation.y = sideFacadeAngle;
  houseGroup.add(cameraSideFacade);

  // 6. Roof Assembly
  const roofTex = getHandPaintedRoofTexture(spec.roofColor, spec.roofStyle, maxAnisotropy);
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.06,
  });
  roofMat.userData.isHouseFadeableMat = true;

  const roofBaseY = totalWallH + 0.12;

  if (spec.roofStyle === 'flat_parapet') {
    const parapetMat = new THREE.MeshStandardMaterial({
      color: spec.roofColor,
      roughness: 0.7,
      metalness: 0.1,
    });
    parapetMat.userData.isHouseFadeableMat = true;
    const topBand = new THREE.Mesh(sharedGeos.unitBox, parapetMat);
    topBand.scale.set(W + 0.35, 0.65, D + 0.35);
    topBand.position.set(0, roofBaseY + 0.25, 0);
    houseGroup.add(topBand);

    const accentVolume = new THREE.Mesh(sharedGeos.unitBox, parapetMat);
    accentVolume.scale.set(W * 0.58, 0.95, D * 0.85);
    accentVolume.position.set(W * 0.18, roofBaseY + 0.52, 0.15);
    houseGroup.add(accentVolume);
  } else {
    const usePorchRoofOverhang = spec.hasFrontWall && !isMercadinhoOrBar;
    const useCommercialParapet = isMercadinhoOrBar && spec.stories === 1;
    if (useCommercialParapet) {
      const parapetFront = new THREE.Mesh(sharedGeos.unitBox, lowerWallMat);
      parapetFront.scale.set(W + 0.14, 0.76, 0.24);
      parapetFront.position.set(0, roofBaseY + 0.36, D * 0.5 - 0.10);
      houseGroup.add(parapetFront);
    }

    const overhangW = W + (useCommercialParapet ? 0.28 : 0.95);
    const overhangD = useCommercialParapet
      ? D - 0.22
      : D + (usePorchRoofOverhang ? 2.1 : 1.05);
    const roofZOffset = useCommercialParapet
      ? -0.22
      : usePorchRoofOverhang
        ? 0.55
        : 0;

    const slopeW = overhangW * 0.55;
    const leftSlope = new THREE.Mesh(sharedGeos.unitBox, roofMat);
    leftSlope.scale.set(slopeW, 0.22, overhangD);
    leftSlope.position.set(-overhangW * 0.24, roofBaseY + 0.58, roofZOffset);
    leftSlope.rotation.z = 0.42;
    houseGroup.add(leftSlope);

    const rightSlope = new THREE.Mesh(sharedGeos.unitBox, roofMat);
    rightSlope.scale.set(slopeW, 0.22, overhangD);
    rightSlope.position.set(overhangW * 0.24, roofBaseY + 0.58, roofZOffset);
    rightSlope.rotation.z = -0.42;
    houseGroup.add(rightSlope);

    const ridge = new THREE.Mesh(sharedGeos.cylinder, roofMat);
    ridge.scale.set(0.18, overhangD + 0.1, 0.18);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, roofBaseY + 1.08, roofZOffset);
    houseGroup.add(ridge);

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-W / 2, 0);
    gableShape.lineTo(W / 2, 0);
    gableShape.lineTo(0, 1.05);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: useCommercialParapet ? Math.max(2.0, D - 0.36) : D,
      bevelEnabled: false,
    });
    gableGeo.translate(0, 0, -(useCommercialParapet ? D * 0.5 : D / 2));
    const gableFiller = new THREE.Mesh(gableGeo, lowerWallMat);
    gableFiller.position.set(0, roofBaseY - 0.02, 0);
    houseGroup.add(gableFiller);

    for (let r = -2; r <= 2; r++) {
      const rafter = new THREE.Mesh(sharedGeos.unitBox, sharedMats.rafterWood);
      rafter.scale.set(0.12, 0.12, overhangD + 0.12);
      rafter.position.set(r * (W * 0.2), roofBaseY + 0.12, roofZOffset);
      houseGroup.add(rafter);
    }
  }

  // 7. Rooftop Props: Satellite Dish & Blue Water Tank
  if (spec.hasSatelliteDish) {
    const dishGroup = new THREE.Group();
    const mast = new THREE.Mesh(sharedGeos.cylinder, sharedMats.galvanizedSteel);
    mast.scale.set(0.05, 0.85, 0.05);
    mast.position.set(0, 0.42, 0);
    dishGroup.add(mast);

    const dish = new THREE.Mesh(sharedGeos.cylinder, sharedMats.galvanizedSteel);
    dish.scale.set(0.55, 0.12, 0.55);
    dish.position.set(0, 0.82, 0.1);
    dish.rotation.x = 0.65;
    dishGroup.add(dish);

    dishGroup.position.set(W * 0.34, roofBaseY + 0.35, D * 0.28);
    houseGroup.add(dishGroup);
  }

  if (spec.hasWaterTank) {
    const tank = new THREE.Mesh(sharedGeos.cylinder, sharedMats.waterTankBlue);
    tank.scale.set(0.75, 0.92, 0.75);
    tank.position.set(-W * 0.22, roofBaseY + 0.75, -D * 0.18);
    houseGroup.add(tank);

    const lid = new THREE.Mesh(sharedGeos.cylinder, sharedMats.waterTankBlue);
    lid.scale.set(0.82, 0.12, 0.82);
    lid.position.set(-W * 0.22, roofBaseY + 1.22, -D * 0.18);
    houseGroup.add(lid);
  }

  // 8. Inter-House Spacing Lot: Terreno Baldio & Brick House Under Construction
  // Clamped comfortably inside HOUSE_SLOT_STEP_Z (15.6m) so construction lots & eaves never collide with adjacent houses
  const spacingGap = Math.min(4.6, Math.max(3.6, spec.spacingAfter));
  // When rotated by +Math.PI/2 (left) or -Math.PI/2 (right), local +X (left) or -X (right) points to -Z along the street
  const alongStreetSign = side === 'left' ? 1 : -1;
  const lotCenterX = alongStreetSign * (W / 2 + spacingGap / 2 + 0.45);

  const constructionLot = buildVacantLotOrBrickConstruction(spec.id, spacingGap, D * 0.84);
  constructionLot.position.set(lotCenterX, 0, 0);
  houseGroup.add(constructionLot);

  if (spec.treeType !== 'none') {
    const tree = buildTropicalTree(spec.treeType);
    tree.position.set(lotCenterX + alongStreetSign * 0.45, 0, -D * 0.18);
    houseGroup.add(tree);
  }

  // 9. Orient the house straight aligned facing the street (90 degrees, NEVER diagonal!)
  if (side === 'left') {
    houseGroup.rotation.y = Math.PI / 2; // Faces directly toward street (+X)
  } else {
    houseGroup.rotation.y = -Math.PI / 2; // Faces directly toward street (-X)
  }

  addCartoonOutlinesToGroup(houseGroup);
  applyWorldCurvatureToGroup(houseGroup);
  mergeStaticMeshesInGroup(houseGroup, { preserveLodBuckets: false });
  // Otimização Casca Frontal: remove faces traseiras (-Z local = atrás da casa) e faces inferiores (-Y) nunca vistas da rua
  stripHiddenCorridorFacesFromGroup(houseGroup, [
    [0, 0, -1],
    [0, -1, 0],
  ]);
  return houseGroup;
}

const streetlampUniforms = {
  uNightIntensity: { value: 0.0 },
};

const streetlampNightConeMat = new THREE.ShaderMaterial({
  uniforms: streetlampUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: `
    varying vec2 vUv;
    varying float vCamDist;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vCamDist = length(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uNightIntensity;
    varying vec2 vUv;
    varying float vCamDist;
    void main() {
      if (uNightIntensity <= 0.005) discard;
      // Fade suave vertical (mais brilhante perto da lâmpada no topo, desaparecendo suavemente para baixo)
      float vertFade = smoothstep(0.0, 0.65, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
      // Fade radial suave para eliminar qualquer borda dura de cone/triângulo
      float radialDist = abs(vUv.x - 0.5) * 2.0;
      float radialSoft = exp(-radialDist * radialDist * 3.2);
      // Light Fade Out com a distância da câmera (desaparece gradualmente ao longe)
      float distFade = smoothstep(92.0, 18.0, vCamDist);
      float alpha = vertFade * radialSoft * distFade * uNightIntensity * 0.22;
      if (alpha <= 0.003) discard;
      vec3 warmCol = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.96, 0.75), vUv.y);
      gl_FragColor = vec4(warmCol, alpha);
    }
  `,
});

const streetlampNightBulbOrbMat = new THREE.ShaderMaterial({
  uniforms: streetlampUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    varying float vCamDist;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vCamDist = length(cameraPosition - wp.xyz);
      vNormalDir = normalize(normalMatrix * normal);
      vec4 mvPos = viewMatrix * wp;
      vViewDir = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform float uNightIntensity;
    varying vec3 vNormalDir;
    varying vec3 vViewDir;
    varying float vCamDist;
    void main() {
      float baseGlow = max(0.18, uNightIntensity);
      float ndv = max(0.0, dot(vNormalDir, vViewDir));
      float softHalo = pow(ndv, 2.2);
      // Light Fade Out suave com a distância
      float distFade = smoothstep(105.0, 14.0, vCamDist);
      float alpha = softHalo * distFade * baseGlow * 0.68;
      if (alpha <= 0.004) discard;
      vec3 col = mix(vec3(1.0, 0.82, 0.32), vec3(1.0, 0.98, 0.88), ndv);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});

export function setNightStreetLightIntensity(nightFactor: number): void {
  const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
  streetlampUniforms.uNightIntensity.value = n;
}

/**
 * Builds a Brazilian Sidewalk Concrete Utility Pole ("Poste de Concreto com Fios e Luminária")
 */
export function buildUtilityPoleWithWires(
  side: 'left' | 'right',
  poleSpacingZ: number,
  _includeCrossStreetWire: boolean,
  includeTransformer: boolean,
): THREE.Group {
  const group = new THREE.Group();
  // Kept at 4.35m so the longitudinal wire bundle stays at y = 3.5 .. 4.15m,
  // projecting on screen strictly BELOW the elevated diagonal Outdoor Billboards (y = 5.85 .. 9.2m)!
  const poleH = 4.35;

  const pole = new THREE.Mesh(sharedGeos.cylinder, sharedMats.poleConcrete);
  pole.scale.set(0.15, poleH, 0.15);
  pole.position.set(0, poleH / 2, 0);
  group.add(pole);

  const baseCollar = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
  baseCollar.scale.set(0.18, 0.75, 0.18);
  baseCollar.position.set(0, 0.38, 0);
  group.add(baseCollar);

  const crossArm1 = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  crossArm1.scale.set(0.11, 0.11, 1.25);
  crossArm1.position.set(0, poleH - 0.25, 0);
  group.add(crossArm1);

  const crossArm2 = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  crossArm2.scale.set(0.09, 0.09, 1.0);
  crossArm2.position.set(0, poleH - 0.78, 0);
  group.add(crossArm2);

  for (const zOff of [-0.48, 0, 0.48]) {
    const ins = new THREE.Mesh(sharedGeos.cylinder, sharedMats.galvanizedSteel);
    ins.scale.set(0.055, 0.14, 0.055);
    ins.position.set(0, poleH - 0.16, zOff);
    group.add(ins);
  }

  if (includeTransformer) {
    const trans = new THREE.Mesh(sharedGeos.cylinder, sharedMats.meterBox);
    trans.scale.set(0.28, 0.68, 0.28);
    trans.position.set(side === 'left' ? -0.24 : 0.24, poleH - 1.25, 0);
    group.add(trans);
  }

  const roadDir = side === 'left' ? 1 : -1;
  const arm = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
  arm.scale.set(1.28, 0.065, 0.065);
  arm.position.set(roadDir * 0.6, poleH - 0.42, 0);
  arm.rotation.z = roadDir * 0.22;
  group.add(arm);

  const lampHousing = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  lampHousing.scale.set(0.38, 0.11, 0.22);
  lampHousing.position.set(roadDir * 1.22, poleH - 0.28, 0);
  group.add(lampHousing);

  const lampBulb = new THREE.Mesh(sharedGeos.unitBox, sharedMats.lampGlow);
  lampBulb.scale.set(0.28, 0.055, 0.16);
  lampBulb.position.set(roadDir * 1.22, poleH - 0.33, 0);
  group.add(lampBulb);

  addCartoonOutlinesToGroup(group);

  // Halo luminoso quente nos postes com Light Fade Out suave pela distância (sem triângulos duros!)
  const nightHalo = new THREE.Mesh(sharedGeos.cone, streetlampNightConeMat);
  nightHalo.scale.set(0.95, 2.35, 0.95);
  nightHalo.position.set(roadDir * 1.22, poleH - 1.55, 0);
  nightHalo.userData.noCartoonOutline = true;
  nightHalo.visible = true;
  group.add(nightHalo);

  const nightOrb = new THREE.Mesh(sharedGeos.sphere, streetlampNightBulbOrbMat);
  nightOrb.scale.set(0.52, 0.36, 0.52);
  nightOrb.position.set(roadDir * 1.22, poleH - 0.35, 0);
  nightOrb.userData.noCartoonOutline = true;
  group.add(nightOrb);

  // Clean longitudinal electrical wire bundle along the sidewalk (stays at y = 3.55 .. 4.15m so it never crosses billboards!)
  const wireOffsets = [-0.48, -0.16, 0.16, 0.48];
  for (let wIdx = 0; wIdx < wireOffsets.length; wIdx++) {
    const xOff = wireOffsets[wIdx];
    const sagDrop = 0.55 + (wIdx % 2) * 0.14;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(xOff * 0.28, poleH - 0.18, 0),
      new THREE.Vector3(xOff * 0.28, poleH - sagDrop, -poleSpacingZ * 0.5),
      new THREE.Vector3(xOff * 0.28, poleH - 0.18, -poleSpacingZ),
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.019, 4, false);
    const wireMesh = new THREE.Mesh(tubeGeo, sharedMats.wireBlack);
    group.add(wireMesh);
  }

  // Lower secondary telecom cable
  const lowCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, poleH - 0.78, 0),
    new THREE.Vector3(0, poleH - 1.12, -poleSpacingZ * 0.5),
    new THREE.Vector3(0, poleH - 0.78, -poleSpacingZ),
  );
  const lowTube = new THREE.TubeGeometry(lowCurve, 12, 0.02, 4, false);
  group.add(new THREE.Mesh(lowTube, sharedMats.wireBlack));

  applyWorldCurvatureToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: false });
  return group;
}

const orelhaoYellowMat = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  roughness: 0.38,
  metalness: 0.08,
});
const orelhaoBlueMat = new THREE.MeshStandardMaterial({
  color: 0x0284c7,
  roughness: 0.38,
  metalness: 0.08,
});
const orelhaoCavityMat = new THREE.MeshStandardMaterial({
  color: 0x292524,
  roughness: 0.92,
  metalness: 0.02,
});
const orelhaoPhoneBoxMat = new THREE.MeshStandardMaterial({
  color: 0x2563eb,
  roughness: 0.45,
  metalness: 0.35,
});
const orelhaoDecalPurpleMat = new THREE.MeshBasicMaterial({
  color: 0x7e22ce,
});

/**
 * Builds an Authentic Brazilian Sidewalk Payphone ("Orelhão BR") matching the user's reference photo:
 * Curved fiberglass acoustic dome shell (iconic yellow with top sticker decal & blue-gray metallic card phone box inside).
 */
const orelhaoDomeGeo = new THREE.SphereGeometry(1, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.66);
const orelhaoInnerCavityMat = new THREE.MeshStandardMaterial({
  color: 0x1c1917,
  roughness: 0.95,
  metalness: 0.02,
  side: THREE.BackSide,
});

/**
 * Builds an Authentic Brazilian Sidewalk Payphone ("Orelhão BR") matching the user's reference photo:
 * Open concave fiberglass acoustic dome shell (iconic yellow with top sticker decal & blue-gray metallic card phone box inside).
 */
export function buildBrazilianOrelhao(
  side: 'left' | 'right',
  variantIndex = 0,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Orelhao_BR_${side}_${variantIndex}`;

  const roadSign = side === 'left' ? 1 : -1;
  const shellMat = variantIndex % 4 === 3 ? orelhaoBlueMat : orelhaoYellowMat;

  // 1. Sturdy dark metallic post anchored to the sidewalk
  const post = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
  post.scale.set(0.09, 1.45, 0.09);
  post.position.set(0, 0.725, 0);
  group.add(post);

  const baseFlange = new THREE.Mesh(sharedGeos.cylinder, sharedMats.concreteStep);
  baseFlange.scale.set(0.19, 0.12, 0.19);
  baseFlange.position.set(0, 0.06, 0);
  group.add(baseFlange);

  // 2. Iconic Open Concave Fiberglass Acoustic Dome Shell ("Concha Acústica do Orelhão")
  const domePivot = new THREE.Group();
  domePivot.position.set(0, 1.72, 0);
  // Orient open mouth toward the camera (+Z) and slightly toward the sidewalk/street so interior phone is 100% visible!
  domePivot.rotation.y = roadSign * 0.34;

  // Open dome shell rotated so the open 34% mouth faces forward-down (+Z, -Y)
  const shellGroup = new THREE.Group();
  shellGroup.rotation.x = -Math.PI * 0.36;

  const outerShell = new THREE.Mesh(orelhaoDomeGeo, shellMat);
  outerShell.scale.set(0.72, 0.92, 0.68);
  shellGroup.add(outerShell);

  // Dark acoustic interior lining (BackSide of slightly smaller open dome — zero z-fighting!)
  const innerLining = new THREE.Mesh(orelhaoDomeGeo, orelhaoInnerCavityMat);
  innerLining.scale.set(0.67, 0.87, 0.63);
  innerLining.userData.hasCartoonOutline = true; // Skip outline on inner backside lining
  shellGroup.add(innerLining);

  domePivot.add(shellGroup);

  // Lower yellow/blue chin collar where the post enters the bottom of the shell
  const bottomCollar = new THREE.Mesh(sharedGeos.cylinder, shellMat);
  bottomCollar.scale.set(0.36, 0.12, 0.32);
  bottomCollar.position.set(0, -0.58, -0.04);
  domePivot.add(bottomCollar);

  // Top campaign/ad sticker decal on the forehead of the yellow dome (matching the reference photo!)
  const stickerBg = new THREE.Mesh(sharedGeos.unitBox, orelhaoDecalPurpleMat);
  stickerBg.scale.set(0.44, 0.16, 0.04);
  stickerBg.position.set(-0.06, 0.64, 0.42);
  stickerBg.rotation.x = -0.52;
  stickerBg.rotation.z = 0.1;
  domePivot.add(stickerBg);

  // Side telecom lettering stripe ("SERCOMTEL / OI / TELEMAR")
  const sideStripe = new THREE.Mesh(sharedGeos.unitBox, orelhaoPhoneBoxMat);
  sideStripe.scale.set(0.04, 0.44, 0.18);
  sideStripe.position.set(roadSign * 0.69, 0.16, 0.04);
  sideStripe.rotation.x = -0.35;
  domePivot.add(sideStripe);

  // 3. Internal Metallic Blue-Gray Telephone Box, Silver Instruction Plate, Keypad & Black Handset
  // Positioned cleanly inside the open concave cavity so it is clearly visible from the street!
  const instructionPlate = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
  instructionPlate.scale.set(0.28, 0.13, 0.05);
  instructionPlate.position.set(0.02, 0.28, 0.02);
  domePivot.add(instructionPlate);

  const phoneBody = new THREE.Mesh(sharedGeos.unitBox, orelhaoPhoneBoxMat);
  phoneBody.scale.set(0.38, 0.46, 0.18);
  phoneBody.position.set(0.02, -0.05, 0.04);
  domePivot.add(phoneBody);

  // Metallic keypad face & card reader slot
  const keypadPlate = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
  keypadPlate.scale.set(0.18, 0.18, 0.04);
  keypadPlate.position.set(0.08, 0.02, 0.13);
  domePivot.add(keypadPlate);

  const cardSlotPlate = new THREE.Mesh(sharedGeos.unitBox, sharedMats.concreteStep);
  cardSlotPlate.scale.set(0.18, 0.14, 0.04);
  cardSlotPlate.position.set(0.08, -0.16, 0.13);
  domePivot.add(cardSlotPlate);

  // Black telephone handset ("monofone no gancho") on the left side of the phone box
  const handsetBar = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  handsetBar.scale.set(0.08, 0.28, 0.09);
  handsetBar.position.set(-0.1, -0.02, 0.15);
  domePivot.add(handsetBar);

  // Hanging steel cord loop below the phone
  const cordLoop = new THREE.Mesh(sharedGeos.cylinder, sharedMats.galvanizedSteel);
  cordLoop.scale.set(0.016, 0.34, 0.016);
  cordLoop.position.set(-0.08, -0.38, 0.12);
  cordLoop.rotation.z = 0.15;
  domePivot.add(cordLoop);

  group.add(domePivot);

  addCartoonOutlinesToGroup(group);
  applyWorldCurvatureToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: false });
  return group;
}

/**
 * Builds a Roadside Brazilian "Outdoor" Advertising Billboard ("SEU ANÚNCIO AQUI!")
 * ("arruem nos autdor para nao ficar bugado dentro das casas"):
 * - Support column is offset into the open inter-house backyard gap so it NEVER clips through any house wall or roof.
 * - Elevated steel column (pillarH = 9.0m) places the entire billboard frame & catwalk (y = 8.95 .. 12.45m)
 *   cleanly ABOVE all 1-story and 2-story house roofs (y <= 8.55m), Mercadinho signs (y <= 5.6m), and utility pole wires (y <= 4.35m)!
 */
export function buildRoadsideOutdoorBillboard(
  side: 'left' | 'right',
  variantIndex = 0,
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Outdoor_Billboard_${side}_${variantIndex}`;

  const roadSign = side === 'left' ? 1 : -1;
  const boardW = 6.5;
  const boardH = 3.35;
  // Elevated to 9.0m so the bottom of the billboard catwalk (y = 8.95m) clears even the tallest 2-story Sobrado roof (8.55m)!
  const pillarH = 9.0;
  // Offset column safely behind the residential building & construction-lot back edge so poles never intersect lots
  const colOffsetX = -roadSign * 4.45;

  // 1. Heavy cylindrical dark-steel support column + concrete footing in the open inter-house gap
  const footing = new THREE.Mesh(sharedGeos.cylinder, sharedMats.concreteStep);
  footing.scale.set(0.56, 0.36, 0.56);
  footing.position.set(colOffsetX, 0.18, 0);
  group.add(footing);

  const mainColumn = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
  mainColumn.scale.set(0.34, pillarH, 0.34);
  mainColumn.position.set(colOffsetX, pillarH * 0.5, 0);
  group.add(mainColumn);

  // Horizontal steel cantilever cross-arm at y = 8.95m connecting the outer column to the diagonal billboard head
  const cantileverBeam = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  cantileverBeam.scale.set(Math.abs(colOffsetX) + 0.5, 0.28, 0.32);
  cantileverBeam.position.set(colOffsetX * 0.5, pillarH - 0.08, 0);
  group.add(cantileverBeam);

  // 2. Pivoted Billboard Head angled in diagonal above/behind the houses, facing the oncoming audience!
  const boardPivot = new THREE.Group();
  boardPivot.position.set(0, pillarH + boardH * 0.5 + 0.12, 0);
  boardPivot.rotation.y = roadSign * 0.52; // ~30° diagonal facing the street & player camera

  // Outer dark metallic structural frame
  const outerFrame = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  outerFrame.scale.set(boardW + 0.34, boardH + 0.32, 0.26);
  boardPivot.add(outerFrame);

  // Inner light metallic border trim
  const innerTrim = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
  innerTrim.scale.set(boardW + 0.12, boardH + 0.12, 0.3);
  boardPivot.add(innerTrim);

  // High-contrast "SEU ANÚNCIO AQUI!" billboard canvas face (+Z facing the player)
  const adTex = createBillboardAdTexture(variantIndex, maxAnisotropy);
  const adMat = new THREE.MeshBasicMaterial({
    map: adTex,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldCurvatureToMaterial(adMat);

  const adFaceFront = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), adMat);
  adFaceFront.position.set(0, 0, 0.21);
  boardPivot.add(adFaceFront);

  // Lower steel maintenance catwalk & truss beam ("passarela metálica inferior do outdoor")
  const catwalkBeam = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  catwalkBeam.scale.set(boardW * 0.96, 0.15, 0.52);
  catwalkBeam.position.set(0, -boardH * 0.5 - 0.26, 0.16);
  boardPivot.add(catwalkBeam);

  for (let b = -3; b <= 3; b++) {
    const bracket = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
    bracket.scale.set(0.08, 0.24, 0.4);
    bracket.position.set(b * (boardW * 0.14), -boardH * 0.5 - 0.16, 0.12);
    boardPivot.add(bracket);
  }

  // 3 Overhead Floodlight Arms on top of the billboard (matching Reference Image 1!)
  for (const lx of [-boardW * 0.32, 0, boardW * 0.32]) {
    const arm = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    arm.scale.set(0.07, 0.48, 0.6);
    arm.position.set(lx, boardH * 0.5 + 0.32, 0.24);
    arm.rotation.x = 0.35;
    boardPivot.add(arm);

    const floodHood = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    floodHood.scale.set(0.38, 0.13, 0.26);
    floodHood.position.set(lx, boardH * 0.5 + 0.48, 0.5);
    floodHood.rotation.x = 0.25;
    boardPivot.add(floodHood);

    const floodLens = new THREE.Mesh(sharedGeos.unitBox, sharedMats.lampGlow);
    floodLens.scale.set(0.3, 0.06, 0.18);
    floodLens.position.set(lx, boardH * 0.5 + 0.43, 0.5);
    floodLens.rotation.x = 0.25;
    boardPivot.add(floodLens);
  }

  group.add(boardPivot);

  addCartoonOutlinesToGroup(group);
  applyWorldCurvatureToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: false });
  return group;
}

const solidSkylineMarbleMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 0.38,
  metalness: 0.08,
  fog: false,
});
const solidSkylineDarkMetalMat = new THREE.MeshStandardMaterial({
  color: 0x27272a,
  roughness: 0.45,
  metalness: 0.65,
  fog: false,
});
const solidSkylineBrazilGreenMat = new THREE.MeshStandardMaterial({
  color: 0x009b3a,
  roughness: 0.38,
  metalness: 0.12,
  fog: false,
});
const solidSkylineBrazilYellowMat = new THREE.MeshStandardMaterial({
  color: 0xfedf00,
  roughness: 0.35,
  metalness: 0.15,
  fog: false,
});
const solidSkylineEmeraldGlassMat = new THREE.MeshStandardMaterial({
  color: 0x10b981,
  roughness: 0.22,
  metalness: 0.3,
  fog: false,
});
const solidSkylineConcreteMat = new THREE.MeshStandardMaterial({
  color: 0x9ca3af,
  roughness: 0.8,
  metalness: 0.05,
  fog: false,
});
const solidSkylineSteelMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.35,
  metalness: 0.7,
  fog: false,
});

const cachedStoreSignMaterials: Record<string, THREE.MeshBasicMaterial> = {};

function getCariocaBuildingSignMaterial(
  kind: 'BAR' | 'PIZZARIA' | 'RIO' | 'LANCHONETE' | 'BRASIL_FLAG',
): THREE.MeshBasicMaterial {
  if (cachedStoreSignMaterials[kind]) return cachedStoreSignMaterials[kind];

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);

  if (kind === 'BRASIL_FLAG') {
    // Bandeira do Brasil vibrante com contorno cartoon
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 182);

    ctx.beginPath();
    ctx.moveTo(256, 20);
    ctx.lineTo(468, 96);
    ctx.lineTo(256, 172);
    ctx.lineTo(44, 96);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 96, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#1d4ed8';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.arc(256, 114, 52, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  } else if (kind === 'BAR') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(10, 16, 492, 160, 26);
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    ctx.font = '900 108px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText('BAR', 256, 102);
    ctx.fillStyle = '#fde047';
    ctx.fillText('BAR', 256, 102);
  } else if (kind === 'PIZZARIA') {
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(8, 12, 496, 168, 22);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    ctx.font = '900 76px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText('PIZZARIA', 28, 100);
    ctx.fillStyle = '#15803d';
    ctx.fillText('PIZZARIA', 28, 100);

    // Fatia de pizza cartoon à direita
    ctx.save();
    ctx.translate(432, 96);
    ctx.rotate(-0.2);
    ctx.beginPath();
    ctx.moveTo(-48, 38);
    ctx.lineTo(44, -10);
    ctx.lineTo(-12, -48);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    for (const [px, py] of [
      [-14, 6],
      [6, -6],
      [-10, -20],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'RIO') {
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(8, 12, 496, 168, 22);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    ctx.font = '900 104px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText('RIO', 42, 102);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RIO', 42, 102);

    // Silhueta branca do Cristo Redentor na placa "RIO"
    ctx.save();
    ctx.translate(385, 98);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, -44, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-58, -26);
    ctx.lineTo(58, -26);
    ctx.lineTo(58, -12);
    ctx.lineTo(15, -10);
    ctx.lineTo(20, 56);
    ctx.lineTo(-20, 56);
    ctx.lineTo(-15, -10);
    ctx.lineTo(-58, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // LANCHONETE
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(10, 16, 492, 160, 24);
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#09090b';
    ctx.strokeRect(10, 16, 492, 160);

    ctx.font = '900 72px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#09090b';
    ctx.strokeText('LANCHONETE', 256, 100);
    ctx.fillStyle = '#fde047';
    ctx.fillText('LANCHONETE', 256, 100);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  cachedStoreSignMaterials[kind] = mat;
  return mat;
}

/**
 * Item 10: Recria os 4 Prédios Cariocas Cartoon Individuais em 3D seguindo fielmente a imagem de referência
 * (media_1794194967212_d1e76a06.jpg):
 * - v === 0: Edifício Amarelo Solar com Varandas Curvas, Bandeira do Brasil na sacada, Ar-Condicionado e "BAR" no térreo.
 * - v === 1: Edifício Azul Carioca com "PIZZARIA" no térreo, toldo verde/branco, floreiras com plantas, AC e caixa-d'água azul.
 * - v === 2: Edifício Bege/Areia Art Déco com faixas verticais azuis, janelas de canto, plantas e loja "RIO" (com Cristo) no térreo.
 * - v === 3: Edifício Verde-Abacate & Coral com Telhado Colonial de Cerâmica, Varal de Roupas Coloridas na sacada, AC, caixa-d'água azul e "LANCHONETE" no térreo.
 */
export function buildRioSkylineBuilding(
  variantIndex: number,
  side: 'left' | 'right',
  _maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  const v = ((variantIndex % 4) + 4) % 4;
  const streetSign = side === 'left' ? 1 : -1;

  // Materiais cartoon vivos sem neblina opaca para preservar cores vibrantes e leitura limpa
  const makeCartoonWallMat = (hex: number) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.58,
      metalness: 0.06,
      fog: false,
    });

  const yellowWallMat = makeCartoonWallMat(0xfbbf24);
  const yellowTrimMat = makeCartoonWallMat(0xfef08a);
  const terracottaBaseMat = makeCartoonWallMat(0xea580c);
  const blueWallMat = makeCartoonWallMat(0x2563eb);
  const blueDarkTrimMat = makeCartoonWallMat(0x1d4ed8);
  const beigeDecoWallMat = makeCartoonWallMat(0xfde68a);
  const sandWarmWallMat = makeCartoonWallMat(0xfcd34d);
  const coralWallMat = makeCartoonWallMat(0xf97316);
  const limeGreenWallMat = makeCartoonWallMat(0x84cc16);
  const clayRoofMat = makeCartoonWallMat(0xd95326);
  const blueGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.22,
    metalness: 0.25,
    fog: false,
  });
  const darkWindowFrameMat = makeCartoonWallMat(0x1e293b);
  const creamShutterMat = makeCartoonWallMat(0xfef3c7);
  const foliageGreenMat = makeCartoonWallMat(0x16a34a);
  const acWhiteMat = makeCartoonWallMat(0xf8fafc);
  const waterTankBlueMat = makeCartoonWallMat(0x0284c7);
  const redAwningMat = makeCartoonWallMat(0xdc2626);
  const greenAwningMat = makeCartoonWallMat(0x16a34a);
  const blueAwningMat = makeCartoonWallMat(0x2563eb);

  // Helper: Aparelho de Ar-Condicionado 3D com grade circular preta
  const addAcUnit = (x: number, y: number, z: number, rotY = 0) => {
    const acGroup = new THREE.Group();
    acGroup.position.set(x, y, z);
    acGroup.rotation.y = rotY;
    const box = new THREE.Mesh(sharedGeos.smallBox, acWhiteMat);
    box.scale.set(0.92, 0.66, 0.54);
    acGroup.add(box);
    const fan = new THREE.Mesh(sharedGeos.cylinder, darkWindowFrameMat);
    fan.scale.set(0.24, 0.56, 0.24);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(-0.14, 0, 0.02);
    acGroup.add(fan);
    group.add(acGroup);
  };

  // Helper: Caixa-d'Água Azul Cilíndrica Carioca no Telhado
  const addBlueWaterTank = (x: number, y: number, z: number, radius = 1.65, height = 2.1) => {
    const tank = new THREE.Mesh(sharedGeos.cylinder, waterTankBlueMat);
    tank.scale.set(radius, height, radius);
    tank.position.set(x, y + height * 0.5, z);
    group.add(tank);
    const lid = new THREE.Mesh(sharedGeos.cylinder, blueDarkTrimMat);
    lid.scale.set(radius * 1.08, 0.28, radius * 1.08);
    lid.position.set(x, y + height + 0.12, z);
    group.add(lid);
  };

  // Helper: Antena de TV Metálica no Topo do Prédio
  const addRooftopTvAntenna = (x: number, y: number, z: number) => {
    const antGroup = new THREE.Group();
    antGroup.position.set(x, y, z);
    const mast = new THREE.Mesh(sharedGeos.cylinder, darkWindowFrameMat);
    mast.scale.set(0.09, 3.6, 0.09);
    mast.position.set(0, 1.8, 0);
    antGroup.add(mast);
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(sharedGeos.smallBox, darkWindowFrameMat);
      bar.scale.set(1.6 - i * 0.28, 0.08, 0.08);
      bar.position.set(0, 2.2 + i * 0.6, 0);
      bar.rotation.y = 0.35;
      antGroup.add(bar);
    }
    group.add(antGroup);
  };

  // Helper: Floreira / Vaso com Plantas Tropicais Verdes na Janela ou Sacada
  const addWindowPlanter = (x: number, y: number, z: number, w = 2.2) => {
    const box = new THREE.Mesh(sharedGeos.smallBox, terracottaBaseMat);
    box.scale.set(w, 0.48, 0.56);
    box.position.set(x, y, z);
    group.add(box);
    for (const ox of [-w * 0.3, 0, w * 0.3]) {
      const bush = new THREE.Mesh(sharedGeos.sphere, foliageGreenMat);
      bush.scale.set(0.55, 0.48, 0.48);
      bush.position.set(x + ox, y + 0.36, z + 0.06);
      group.add(bush);
    }
  };

  // Dimensões individuais variadas (alturas e larguras distintas conforme a imagem de referência!)
  const W = v === 0 ? 11.2 : v === 1 ? 10.4 : v === 2 ? 11.0 : 10.6;
  const D = v === 0 ? 9.6 : v === 1 ? 9.2 : v === 2 ? 9.4 : 9.2;
  const H = v === 0 ? 31.0 : v === 1 ? 22.5 : v === 2 ? 29.5 : 21.5;

  // Base arquitetônica cartoon decorada (tijolinho/pedra quente colonial, arcos e vitrines)
  // para nunca exibir paredes cinzas estranhas na parte inferior dos prédios!
  const warmStoneBaseMat = v === 0 ? terracottaBaseMat : v === 1 ? sandWarmWallMat : v === 2 ? coralWallMat : terracottaBaseMat;
  const trimBandMat = creamShutterMat;

  const podium = new THREE.Mesh(sharedGeos.smallBox, warmStoneBaseMat);
  podium.scale.set(W + 0.5, 16.0, D + 0.5);
  podium.position.set(0, -8.0, 0);
  group.add(podium);

  // Faixas horizontais creme e arcos coloniais decorativos na base inferior do prédio
  for (const bandY of [-0.35, -3.6, -7.2]) {
    const plinthBand = new THREE.Mesh(sharedGeos.smallBox, trimBandMat);
    plinthBand.scale.set(W + 0.78, 0.55, D + 0.78);
    plinthBand.position.set(0, bandY, 0);
    group.add(plinthBand);
  }
  for (const archX of [-W * 0.28, 0, W * 0.28]) {
    const pilaster = new THREE.Mesh(sharedGeos.smallBox, trimBandMat);
    pilaster.scale.set(0.85, 7.2, 0.45);
    pilaster.position.set(archX, -3.6, D * 0.5 + 0.22);
    group.add(pilaster);

    const shopArchWin = new THREE.Mesh(sharedGeos.smallBox, blueGlassMat);
    shopArchWin.scale.set(1.65, 2.4, 0.36);
    shopArchWin.position.set(archX, -2.1, D * 0.5 + 0.24);
    group.add(shopArchWin);
  }

  if (v === 0) {
    // =========================================================================
    // PRÉDIO 1: EDIFÍCIO AMARELO SOLAR COM VARANDAS CURVAS, BANDEIRA DO BRASIL E "BAR"
    // =========================================================================
    const mainShaft = new THREE.Mesh(sharedGeos.tallBox, yellowWallMat);
    mainShaft.scale.set(W, H, D);
    mainShaft.position.set(0, H * 0.5, 0);
    group.add(mainShaft);

    // Coluna cilíndrica curva na quina esquerda (varandas arredondadas!)
    const roundedCorner = new THREE.Mesh(sharedGeos.cylinder, yellowWallMat);
    roundedCorner.scale.set(3.2, H, 3.2);
    roundedCorner.position.set(-W * 0.34, H * 0.5, D * 0.26);
    group.add(roundedCorner);

    // Térreo comercial "BAR" com toldo listrado vermelho/branco
    const groundBase = new THREE.Mesh(sharedGeos.smallBox, terracottaBaseMat);
    groundBase.scale.set(W + 0.4, 4.8, D + 0.4);
    groundBase.position.set(0, 2.4, 0);
    group.add(groundBase);

    const barSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.55),
      getCariocaBuildingSignMaterial('BAR'),
    );
    barSign.position.set(1.2, 4.15, D * 0.5 + 0.32);
    barSign.userData.noCartoonOutline = true;
    group.add(barSign);

    // Toldo listrado vermelho e branco
    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(
        sharedGeos.smallBox,
        s % 2 === 0 ? redAwningMat : acWhiteMat,
      );
      stripe.scale.set(1.05, 0.24, 1.85);
      stripe.position.set(-2.2 + s * 1.02, 3.35, D * 0.5 + 0.85);
      stripe.rotation.x = 0.32;
      group.add(stripe);
    }

    // 5 Andares com Varandas Curvas à esquerda + Janelas Azuis à direita + Bandeira do Brasil!
    for (let fl = 1; fl <= 5; fl++) {
      const fy = 4.8 + (fl - 1) * 4.8;

      // Laje branca arredondada da sacada esquerda
      const balcSlab = new THREE.Mesh(sharedGeos.cylinder, acWhiteMat);
      balcSlab.scale.set(3.65, 0.55, 3.65);
      balcSlab.position.set(-W * 0.34, fy + 0.3, D * 0.28);
      group.add(balcSlab);

      // Guarda-corpo escuro da sacada
      const rail = new THREE.Mesh(sharedGeos.cylinder, darkWindowFrameMat);
      rail.scale.set(3.58, 0.95, 3.58);
      rail.position.set(-W * 0.34, fy + 1.05, D * 0.28);
      group.add(rail);

      // Porta-janela azul na sacada
      const balcWin = new THREE.Mesh(sharedGeos.smallBox, blueGlassMat);
      balcWin.scale.set(2.3, 2.7, 0.36);
      balcWin.position.set(-W * 0.28, fy + 1.9, D * 0.5 + 0.16);
      group.add(balcWin);

      if (fl % 2 === 1) {
        addWindowPlanter(-W * 0.36, fy + 0.85, D * 0.5 + 0.55, 1.8);
      }

      // Janela azul direita
      const rightWinFrame = new THREE.Mesh(sharedGeos.smallBox, darkWindowFrameMat);
      rightWinFrame.scale.set(2.9, 2.3, 0.32);
      rightWinFrame.position.set(W * 0.22, fy + 2.0, D * 0.5 + 0.12);
      group.add(rightWinFrame);

      const rightWinGlass = new THREE.Mesh(sharedGeos.smallBox, blueGlassMat);
      rightWinGlass.scale.set(2.55, 1.95, 0.38);
      rightWinGlass.position.set(W * 0.22, fy + 2.0, D * 0.5 + 0.16);
      group.add(rightWinGlass);

      if (fl === 2 || fl === 3) {
        addAcUnit(W * 0.36, fy + 0.95, D * 0.5 + 0.36);
      }
    }

    // Bandeira do Brasil pendurada com orgulho no 4º andar (igual à imagem de referência!)
    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.45),
      getCariocaBuildingSignMaterial('BRASIL_FLAG'),
    );
    flagMesh.position.set(W * 0.22, 4.8 + 3 * 4.8 + 0.55, D * 0.5 + 0.42);
    flagMesh.rotation.z = -0.06;
    flagMesh.userData.noCartoonOutline = true;
    group.add(flagMesh);

    // Cobertura / Terraço com plantas e antena
    const penthouse = new THREE.Mesh(sharedGeos.smallBox, coralWallMat);
    penthouse.scale.set(W * 0.62, 3.4, D * 0.62);
    penthouse.position.set(0.4, H + 1.7, -0.3);
    group.add(penthouse);
    addWindowPlanter(-W * 0.22, H + 0.35, D * 0.32, 3.2);
    addRooftopTvAntenna(1.8, H + 3.4, 0);
  } else if (v === 1) {
    // =========================================================================
    // PRÉDIO 2: EDIFÍCIO AZUL CARIOCA COM "PIZZARIA", FLORERAS E CAIXA-D'ÁGUA AZUL
    // =========================================================================
    const mainShaft = new THREE.Mesh(sharedGeos.tallBox, blueWallMat);
    mainShaft.scale.set(W, H, D);
    mainShaft.position.set(0, H * 0.5, 0);
    group.add(mainShaft);

    // Térreo creme com placa "PIZZARIA" + fatia de pizza e toldo verde/branco
    const groundBase = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
    groundBase.scale.set(W + 0.4, 5.0, D + 0.4);
    groundBase.position.set(0, 2.5, 0);
    group.add(groundBase);

    const pizzaSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 2.2),
      getCariocaBuildingSignMaterial('PIZZARIA'),
    );
    pizzaSign.position.set(0, 4.1, D * 0.5 + 0.32);
    pizzaSign.userData.noCartoonOutline = true;
    group.add(pizzaSign);

    for (let s = -3; s <= 3; s++) {
      const stripe = new THREE.Mesh(
        sharedGeos.smallBox,
        s % 2 === 0 ? greenAwningMat : acWhiteMat,
      );
      stripe.scale.set(1.12, 0.24, 1.9);
      stripe.position.set(s * 1.1, 2.85, D * 0.5 + 0.88);
      stripe.rotation.x = 0.34;
      group.add(stripe);
    }

    // Frisos horizontais creme separando os andares + janelas com venezianas e floreiras
    for (let fl = 1; fl <= 2; fl++) {
      const fy = 5.4 + (fl - 1) * 7.6;

      const cornice = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
      cornice.scale.set(W + 0.65, 0.62, D + 0.65);
      cornice.position.set(0, fy, 0);
      group.add(cornice);

      for (const wx of [-W * 0.24, W * 0.24]) {
        const winFrame = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
        winFrame.scale.set(3.1, 3.4, 0.32);
        winFrame.position.set(wx, fy + 3.4, D * 0.5 + 0.14);
        group.add(winFrame);

        const winPane = new THREE.Mesh(
          sharedGeos.smallBox,
          fl === 1 && wx < 0 ? sandWarmWallMat : blueGlassMat,
        );
        winPane.scale.set(2.65, 2.95, 0.38);
        winPane.position.set(wx, fy + 3.4, D * 0.5 + 0.18);
        group.add(winPane);

        if (wx < 0) {
          addWindowPlanter(wx, fy + 1.55, D * 0.5 + 0.42, 2.8);
        } else {
          addAcUnit(wx + 0.2, fy + 1.35, D * 0.5 + 0.38);
        }
      }
    }

    // Platibanda amarela superior + Caixa-d'Água Azul Cilíndrica + Antena
    const roofRim = new THREE.Mesh(sharedGeos.smallBox, yellowWallMat);
    roofRim.scale.set(W + 0.6, 0.95, D + 0.6);
    roofRim.position.set(0, H + 0.45, 0);
    group.add(roofRim);

    addBlueWaterTank(-1.2, H + 0.9, 0.4, 2.05, 2.45);
    addWindowPlanter(2.4, H + 0.95, D * 0.28, 2.2);
    addRooftopTvAntenna(2.2, H + 0.95, -0.5);
  } else if (v === 2) {
    // =========================================================================
    // PRÉDIO 3: EDIFÍCIO BEGE ART DÉCO COM FAIXAS VERTICAIS AZUIS E LOJA "RIO" (CRISTO)
    // =========================================================================
    const mainShaft = new THREE.Mesh(sharedGeos.tallBox, beigeDecoWallMat);
    mainShaft.scale.set(W, H, D);
    mainShaft.position.set(0, H * 0.5, 0);
    group.add(mainShaft);

    // Duas faixas verticais azuis Art Déco percorrendo toda a altura do prédio
    for (const sx of [0.35, 1.25]) {
      const blueStripe = new THREE.Mesh(
        sharedGeos.tallBox,
        sx < 0.8 ? blueWallMat : blueGlassMat,
      );
      blueStripe.scale.set(0.68, H + 1.8, D + 0.52);
      blueStripe.position.set(sx, H * 0.5 + 0.9, 0);
      group.add(blueStripe);
    }

    // Loja térrea "RIO" com silhueta do Cristo Redentor e toldo azul
    const rioSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 2.25),
      getCariocaBuildingSignMaterial('RIO'),
    );
    rioSign.position.set(0, 4.35, D * 0.5 + 0.34);
    rioSign.userData.noCartoonOutline = true;
    group.add(rioSign);

    const blueAwning = new THREE.Mesh(sharedGeos.smallBox, blueAwningMat);
    blueAwning.scale.set(6.8, 0.32, 1.85);
    blueAwning.position.set(0, 2.95, D * 0.5 + 0.82);
    blueAwning.rotation.x = 0.28;
    group.add(blueAwning);

    // 4 Andares de janelas de canto azuis, sacadas direitas com plantas e AC à esquerda
    for (let fl = 1; fl <= 4; fl++) {
      const fy = 5.6 + (fl - 1) * 5.4;

      const band = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
      band.scale.set(W + 0.45, 0.48, D + 0.45);
      band.position.set(0, fy, 0);
      group.add(band);

      for (const wx of [-W * 0.22, W * 0.3]) {
        const winGlass = new THREE.Mesh(sharedGeos.smallBox, blueGlassMat);
        winGlass.scale.set(2.5, 2.65, 0.36);
        winGlass.position.set(wx, fy + 2.3, D * 0.5 + 0.16);
        group.add(winGlass);
      }

      addAcUnit(-W * 0.44, fy + 1.4, D * 0.5 + 0.28);
      if (fl % 2 === 0) {
        addWindowPlanter(W * 0.34, fy + 0.65, D * 0.5 + 0.36, 1.9);
      }
    }

    // Topo escalonado Art Déco + Antena
    const step1 = new THREE.Mesh(sharedGeos.smallBox, beigeDecoWallMat);
    step1.scale.set(W * 0.72, 2.6, D * 0.72);
    step1.position.set(0, H + 1.3, 0);
    group.add(step1);

    const step2 = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
    step2.scale.set(W * 0.42, 2.0, D * 0.42);
    step2.position.set(-0.6, H + 3.4, 0);
    group.add(step2);

    addRooftopTvAntenna(-0.4, H + 4.4, 0);
  } else {
    // =========================================================================
    // PRÉDIO 4: EDIFÍCIO VERDE-ABACATE & CORAL COM TELHADO COLONIAL, VARAL DE ROUPAS E "LANCHONETE"
    // =========================================================================
    // Metade inferior Coral/Terracota + Andar superior Verde-Abacate
    const lowerShaft = new THREE.Mesh(sharedGeos.tallBox, coralWallMat);
    lowerShaft.scale.set(W, H * 0.66, D);
    lowerShaft.position.set(0, H * 0.33, 0);
    group.add(lowerShaft);

    const upperShaft = new THREE.Mesh(sharedGeos.smallBox, limeGreenWallMat);
    upperShaft.scale.set(W + 0.15, H * 0.36, D + 0.15);
    upperShaft.position.set(0, H * 0.82, 0);
    group.add(upperShaft);

    // Térreo comercial "LANCHONETE" com toldo vermelho largo
    const lanchSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.05),
      getCariocaBuildingSignMaterial('LANCHONETE'),
    );
    lanchSign.position.set(0, 4.1, D * 0.5 + 0.34);
    lanchSign.userData.noCartoonOutline = true;
    group.add(lanchSign);

    const redAwning = new THREE.Mesh(sharedGeos.smallBox, redAwningMat);
    redAwning.scale.set(7.8, 0.34, 2.0);
    redAwning.position.set(0, 2.8, D * 0.5 + 0.9);
    redAwning.rotation.x = 0.32;
    group.add(redAwning);

    // Sacada do 2º andar com VARAL DE ROUPAS COLORIDAS (camisetas vermelha, amarela e azul!)
    const balcY = 8.4;
    const balcSlab = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
    balcSlab.scale.set(W * 0.76, 0.5, 1.55);
    balcSlab.position.set(0, balcY, D * 0.5 + 0.65);
    group.add(balcSlab);

    const balcRail = new THREE.Mesh(sharedGeos.smallBox, darkWindowFrameMat);
    balcRail.scale.set(W * 0.74, 1.05, 0.14);
    balcRail.position.set(0, balcY + 0.75, D * 0.5 + 1.32);
    group.add(balcRail);

    // Roupas coloridas penduradas no varal da sacada (igual à imagem de referência!)
    const clothesSpecs = [
      { x: -1.65, mat: redAwningMat },
      { x: 0.0, mat: yellowWallMat },
      { x: 1.65, mat: blueGlassMat },
    ];
    for (const cl of clothesSpecs) {
      const shirt = new THREE.Mesh(sharedGeos.smallBox, cl.mat);
      shirt.scale.set(1.15, 1.45, 0.14);
      shirt.position.set(cl.x, balcY + 1.85, D * 0.5 + 1.15);
      shirt.rotation.z = cl.x * 0.04;
      group.add(shirt);
    }

    // Janelas com venezianas no 3º andar verde + aparelhos de ar-condicionado
    for (const wx of [-W * 0.24, W * 0.24]) {
      const upperWin = new THREE.Mesh(sharedGeos.smallBox, creamShutterMat);
      upperWin.scale.set(2.5, 2.6, 0.34);
      upperWin.position.set(wx, H * 0.82, D * 0.5 + 0.16);
      group.add(upperWin);
    }
    addAcUnit(W * 0.26, H * 0.68, D * 0.5 + 0.38);
    addAcUnit(-W * 0.42, H * 0.66, D * 0.5 + 0.34);

    // Telhado Colonial de Cerâmica Laranja + Caixa-d'Água Azul + Antena
    const roofSlopeFront = new THREE.Mesh(sharedGeos.smallBox, clayRoofMat);
    roofSlopeFront.scale.set(W + 1.1, 0.42, D * 0.62);
    roofSlopeFront.position.set(0, H + 0.85, D * 0.22);
    roofSlopeFront.rotation.x = 0.36;
    group.add(roofSlopeFront);

    const roofSlopeBack = new THREE.Mesh(sharedGeos.smallBox, clayRoofMat);
    roofSlopeBack.scale.set(W + 1.1, 0.42, D * 0.62);
    roofSlopeBack.position.set(0, H + 0.85, -D * 0.22);
    roofSlopeBack.rotation.x = -0.36;
    group.add(roofSlopeBack);

    addBlueWaterTank(1.6, H + 0.9, -0.6, 1.85, 2.2);
    addRooftopTvAntenna(-2.0, H + 1.1, 0);
  }

  // Coqueiro / Palmeira Tropical na calçada ao lado do prédio (igual à imagem de referência!)
  // A 130m no horizonte usamos materiais planos e mesclagem estática para zerar 100+ draw calls extras
  const cornerPalm = buildTropicalTree('palm', { flatMaterials: true, variantSeed: v });
  cornerPalm.scale.setScalar(1.35);
  cornerPalm.position.set(streetSign * (W * 0.5 + 1.3), 0, D * 0.42);
  cornerPalm.traverse((c) => {
    delete c.userData.isPalmCrown;
  });
  group.add(cornerPalm);

  // Contornos pretos cartoon bem definidos nos volumes 3D de cada prédio
  addSoftBuildingOutlinesToGroup(group);
  return group;
}

const softBuildingEdgeMat = new THREE.LineBasicMaterial({
  color: 0x09090b,
  transparent: true,
  opacity: 0.68,
  fog: false,
});

const softBuildingSilhouetteHullMat = new THREE.MeshBasicMaterial({
  color: 0x09090b,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.72,
  fog: false,
});

/**
 * Applies soft, delicate black cartoon outlines ("coloque leves contorno preto ... nos predios bem suave")
 * to the distant horizon skyscrapers: a soft outer backface silhouette contour + gentle architectural edge lines.
 */
function addSoftBuildingOutlinesToGroup(root: THREE.Object3D): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.hasCartoonOutline && !obj.userData.isOutlineMesh) {
      meshes.push(obj);
    }
  });

  for (const mesh of meshes) {
    mesh.userData.hasCartoonOutline = true;
    if (mesh.userData.noCartoonOutline) continue;
    const geo = mesh.geometry;
    if (!geo || geo.type === 'PlaneGeometry') continue;

    if (mesh.userData.preferCartoonInkHull) {
      const inkMat = mesh.userData.isPalmFrondHull
        ? curvedPalmFrondInkHullMat
        : curvedTreeInkHullMat;
      const hull = new THREE.Mesh(getSmoothOutlineGeo(geo), inkMat);
      hull.userData.isOutlineMesh = true;
      hull.renderOrder = mesh.renderOrder;
      mesh.add(hull);
      continue;
    }

    // Soft outer silhouette hull on the main skyscraper volumes
    if (geo === sharedGeos.tallBox) {
      const hull = new THREE.Mesh(geo, softBuildingSilhouetteHullMat);
      hull.userData.isOutlineMesh = true;
      hull.scale.set(1.022, 1.008, 1.022);
      mesh.add(hull);
    }

    // Gentle, soft black architectural edge contour (skip tiny <2m details on distant horizon skyscrapers)
    if (Math.max(Math.abs(mesh.scale.x), Math.abs(mesh.scale.y), Math.abs(mesh.scale.z)) >= 2.2) {
      const line = new THREE.LineSegments(getCachedEdgesGeo(geo), softBuildingEdgeMat);
      line.userData.isOutlineMesh = true;
      mesh.add(line);
    }
  }
}

/**
 * Builds a Radiant, Illustrated Cartoon Sun with Golden Sunbeams Passing Behind the Horizon Mountains & Skyline,
 * smoothly descending and reddening at sunset, then fading cleanly as Night & Aurora Borealis emerge!
 */
export function buildRealisticHorizonSun(isPraia = false): {
  group: THREE.Group;
  update: (
    elapsed: number,
    qualityMultiplier?: number,
    sunVisibility?: number,
    sunsetFactor?: number
  ) => void;
} {
  const group = new THREE.Group();
  group.name = 'Cinematic_High_Sky_Sun';

  const sunUniforms = {
    uTime: { value: 0 },
    uQuality: { value: 1.0 },
    uOpacity: { value: 1.0 },
    uSunset: { value: 0.0 },
  };

  // 1. Disco Solar Radiante + Halo Dourado / Coral de Pôr do Sol
  const coreShaderMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uQuality;
      uniform float uOpacity;
      uniform float uSunset;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.005) discard;
        float r = length(vUv);
        if (r > 1.0) discard;

        float angle = atan(vUv.y, vUv.x);

        float rayA = sin(angle * 10.0 - uTime * 0.18) * 0.5 + 0.5;
        float rayB = cos(angle * 16.0 + uTime * 0.11) * 0.5 + 0.5;
        float rayC = sin(angle * 6.0 + uTime * 0.06) * 0.5 + 0.5;
        float godRays = (pow(rayA, 3.6) * 0.50 + pow(rayB, 4.5) * 0.30 + pow(rayC, 2.4) * 0.25)
          * smoothstep(0.96, 0.14, r) * (0.26 + 0.14 * uQuality);

        float streak = exp(-abs(vUv.y) * 26.0) * smoothstep(0.98, 0.05, abs(vUv.x)) * (0.34 + 0.18 * uQuality);
        float lensRing = exp(-pow((r - 0.44) * 16.0, 2.0)) * 0.14 * uQuality;

        float coreDisc = smoothstep(0.18, 0.12, r);
        float innerGlow = smoothstep(0.36, 0.125, r) * 0.62;
        float midCorona = smoothstep(0.64, 0.18, r) * 0.28;
        float outerAura = smoothstep(0.95, 0.30, r) * 0.14;

        vec3 pureSolarWhite = mix(vec3(1.0, 0.99, 0.96), vec3(1.0, 0.95, 0.84), uSunset);
        vec3 warmGold = mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.74, 0.45), uSunset);
        vec3 richAmber = mix(vec3(0.99, 0.84, 0.58), vec3(0.96, 0.52, 0.42), uSunset);
        vec3 softPeach = mix(vec3(0.98, 0.78, 0.58), vec3(0.82, 0.38, 0.56), uSunset);

        vec3 col = mix(softPeach, richAmber, smoothstep(0.95, 0.38, r));
        col = mix(col, warmGold, smoothstep(0.52, 0.18, r) + lensRing);
        col = mix(col, pureSolarWhite, clamp(coreDisc + streak * 0.65 + godRays * 0.48, 0.0, 1.0));

        float alpha = clamp(coreDisc + innerGlow + midCorona + outerAura + godRays * 0.75 + streak * 0.72 + lensRing, 0.0, 1.0) * uOpacity * 0.86;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // 2. Feixes Solares Aditivos (Sunbeams / Lens Bloom Amplo no Alto do Céu)
  const beamsShaderMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uQuality;
      uniform float uOpacity;
      uniform float uSunset;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.005) discard;
        float r = length(vUv);
        if (r > 1.0) discard;
        float angle = atan(vUv.y, vUv.x);
        float shafts = pow(sin(angle * 7.0 + uTime * 0.08) * 0.5 + 0.5, 3.0) * smoothstep(1.0, 0.08, r);
        float diagShaft = exp(-abs(vUv.x * 0.62 + vUv.y * 0.78) * 5.5) * step(vUv.y, 0.15) * smoothstep(1.0, 0.1, r);
        float intensity = (shafts * 0.11 + diagShaft * 0.15 + smoothstep(0.65, 0.0, r) * 0.16) * (0.65 + 0.35 * uQuality) * uOpacity;
        vec3 dayBeam = mix(vec3(1.0, 0.85, 0.58), vec3(1.0, 0.97, 0.86), smoothstep(0.7, 0.0, r));
        vec3 sunsetBeam = mix(vec3(0.95, 0.48, 0.46), vec3(1.0, 0.78, 0.52), smoothstep(0.7, 0.0, r));
        vec3 beamColor = mix(dayBeam, sunsetBeam, uSunset);
        gl_FragColor = vec4(beamColor * intensity, intensity);
      }
    `,
  });

  const coreQuad = new THREE.Mesh(new THREE.PlaneGeometry(86, 86), coreShaderMat);
  coreQuad.position.set(0, 0, 0);
  group.add(coreQuad);

  const beamsQuad = new THREE.Mesh(new THREE.PlaneGeometry(148, 148), beamsShaderMat);
  beamsQuad.position.set(4, -8, 0.5);
  group.add(beamsQuad);

  group.position.set(isPraia ? 26.0 : -18.5, isPraia ? 64.0 : 74.0, -182.0);

  return {
    group,
    update: (
      elapsed: number,
      qualityMultiplier = 1.0,
      sunVisibility = 1.0,
      sunsetFactor = 0.0
    ) => {
      const vis = THREE.MathUtils.clamp(sunVisibility, 0, 1);
      group.visible = vis > 0.008;
      worldCurveUniforms.uSunActiveOpacity.value = vis;
      if (!group.visible) return;

      const sMix = THREE.MathUtils.clamp(sunsetFactor, 0, 1);
      sunUniforms.uTime.value = elapsed;
      sunUniforms.uQuality.value = qualityMultiplier;
      sunUniforms.uOpacity.value = vis;
      sunUniforms.uSunset.value = sMix;
      beamsQuad.visible = qualityMultiplier >= 0.45 && vis > 0.04;

      if (isPraia) {
        // Na Praia: o Sol começa alto no céu ensolarado e se põe horizontalmente no horizonte sobre o mar à direita (+X)!
        const setProgress = 1.0 - vis;
        group.position.x =
          THREE.MathUtils.lerp(22.0, 56.0, Math.pow(setProgress, 0.85)) +
          Math.sin(elapsed * 0.04) * 1.4;
        group.position.y =
          THREE.MathUtils.lerp(62.0, 9.5, Math.pow(setProgress, 1.12)) +
          Math.cos(elapsed * 0.04) * 0.4;
      } else {
        // Na Vila/Favela: desce suavemente atrás das montanhas ao anoitecer
        group.position.x = -18.5 - (1.0 - vis) * 12.0 + Math.sin(elapsed * 0.04) * 2.0;
        group.position.y = 16.0 + vis * 58.0 + Math.cos(elapsed * 0.04) * 0.6;
      }
      worldCurveUniforms.uSunWorldPos.value.copy(group.position);
    },
  };
}

/**
 * Nuvens 3D Cartoon Estilizadas lá no Alto do Céu que mudam de cor suavemente
 * conforme o ciclo Dia -> Pôr do Sol -> Noite Estrelada & Aurora Boreal!
 */
export function buildPerspectiveSkyClouds(_maxAnisotropy = 4): {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerSpeed: number,
    isPlaying: boolean,
    sunsetMix?: number,
    nightMix?: number
  ) => void;
} {
  const group = new THREE.Group();
  group.name = 'Cartoon_Dynamic_Sky_Clouds';

  const cloudTopMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    fog: false,
  });
  const cloudBellyMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    fog: false,
  });
  const cloudInkHullMat = new THREE.MeshBasicMaterial({
    color: 0x1e1b4b,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.35,
    fog: false,
  });

  const puffGeo = new THREE.SphereGeometry(1.0, 12, 10);

  interface CloudCluster {
    root: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    driftSpeed: number;
  }
  const clusters: CloudCluster[] = [];

  const cloudSpecs = [
    { x: -58, y: 66, z: -156, s: 5.4, speed: 0.9 },
    { x: 48, y: 72, z: -162, s: 6.2, speed: 0.72 },
    { x: -16, y: 82, z: -168, s: 5.0, speed: 0.64 },
    { x: 86, y: 58, z: -150, s: 4.8, speed: 1.05 },
    { x: -92, y: 56, z: -148, s: 4.6, speed: 0.82 },
  ];

  const lobeLayout = [
    { dx: 0, dy: 0.35, dz: 0, sx: 1.45, sy: 0.95, sz: 0.85, top: true },
    { dx: -1.15, dy: 0.08, dz: 0.08, sx: 1.05, sy: 0.78, sz: 0.75, top: true },
    { dx: 1.18, dy: 0.12, dz: -0.06, sx: 1.1, sy: 0.82, sz: 0.75, top: true },
    { dx: 0, dy: -0.22, dz: 0.12, sx: 2.15, sy: 0.48, sz: 0.82, top: false },
  ];

  for (const spec of cloudSpecs) {
    const cRoot = new THREE.Group();
    cRoot.position.set(spec.x, spec.y, spec.z);
    cRoot.scale.setScalar(spec.s);

    for (const lobe of lobeLayout) {
      const m = new THREE.Mesh(puffGeo, lobe.top ? cloudTopMat : cloudBellyMat);
      m.position.set(lobe.dx, lobe.dy, lobe.dz);
      m.scale.set(lobe.sx, lobe.sy, lobe.sz);

      const hull = new THREE.Mesh(puffGeo, cloudInkHullMat);
      hull.scale.setScalar(1.045);
      m.add(hull);
      cRoot.add(m);
    }

    group.add(cRoot);
    clusters.push({
      root: cRoot,
      baseX: spec.x,
      baseY: spec.y,
      baseZ: spec.z,
      driftSpeed: spec.speed,
    });
  }

  const _dayTop = new THREE.Color('#fffef5');
  const _dayBelly = new THREE.Color('#dbeafe');
  const _sunsetTop = new THREE.Color('#fed7aa');
  const _sunsetBelly = new THREE.Color('#f472b6');
  const _nightTop = new THREE.Color('#2dd4bf'); // Reflexo turquesa suave da Aurora Boreal nas nuvens!
  const _nightBelly = new THREE.Color('#1e1b4b'); // Azul índigo profundo da noite
  const _tmpTop = new THREE.Color();
  const _tmpBelly = new THREE.Color();

  return {
    group,
    update: (
      dt: number,
      elapsed: number,
      _playerSpeed: number,
      _isPlaying: boolean,
      sunsetMix = 0,
      nightMix = 0
    ) => {
      const sMix = THREE.MathUtils.clamp(sunsetMix, 0, 1);
      const nMix = THREE.MathUtils.clamp(nightMix, 0, 1);

      _tmpTop.copy(_dayTop).lerp(_sunsetTop, sMix).lerp(_nightTop, nMix * 0.72);
      _tmpBelly.copy(_dayBelly).lerp(_sunsetBelly, sMix).lerp(_nightBelly, nMix);

      cloudTopMat.color.copy(_tmpTop);
      cloudBellyMat.color.copy(_tmpBelly);
      cloudInkHullMat.opacity = THREE.MathUtils.lerp(0.28, 0.52, nMix);

      for (let i = 0; i < clusters.length; i++) {
        const cl = clusters[i];
        cl.baseX += cl.driftSpeed * dt;
        if (cl.baseX > 125) cl.baseX = -125;
        cl.root.position.x = cl.baseX;
        cl.root.position.y = cl.baseY + Math.sin(elapsed * 0.35 + i * 1.4) * 0.65;
      }
    },
  };
}

/**
 * Creates an optimized sculpted 3D crag peak geometry with realistic vertical granite rock flutes,
 * chiseled ridges, and a seamless rounded summit dome (openEnded so bottom never casts dark skirt caps).
 */
function createSculptedMountainCragGeo(
  topRadius = 0.42,
  bottomRadius = 1.0,
  radialSegs = 18,
  heightSegs = 12,
  seed = 1.0,
  flattenTop = false,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, 1.0, radialSegs, heightSegs, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i); // -0.5 to +0.5
    let z = pos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, y + 0.5)); // 0 at base, 1 at summit
    const rXZ = Math.hypot(x, z);
    const angle = Math.atan2(z, x);

    // Deep vertical rock flutes and craggy ribs matching the coastal mountain reference photo
    const fluteAtten = flattenTop ? 1.0 - smoothstepLocal(0.75, 1.0, hNorm) * 0.55 : 1.0;
    const flute1 = Math.sin(angle * 5.0 + seed * 1.7) * 0.14 * fluteAtten;
    const flute2 = Math.cos(angle * 9.0 - seed * 2.3 + hNorm * 2.2) * 0.08 * fluteAtten;
    const flute3 = Math.sin(angle * 14.0 + seed * 3.1 - hNorm * 3.5) * 0.04 * fluteAtten;
    const cliffStep = Math.sin(hNorm * 9.0 + angle * 3.0 + seed) * 0.045 * (1.0 - hNorm * 0.4);

    const crownProfile =
      hNorm > 0.76
        ? 1.0 - Math.pow((hNorm - 0.76) / 0.24, 1.45) * (flattenTop ? 0.14 : 0.24)
        : 1.0;
    const radialScale = (1.0 + flute1 + flute2 + flute3 + cliffStep) * crownProfile;

    x *= radialScale;
    z *= radialScale;

    if (y > 0.48) {
      const centerFactor = Math.max(0, 1.0 - rXZ / Math.max(0.05, topRadius));
      y += centerFactor * (flattenTop ? 0.016 : 0.038) + Math.sin(angle * 3.0 + seed) * 0.008;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function smoothstepLocal(e0: number, e1: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Merges multiple transformed mountain crag BufferGeometries into a single static BufferGeometry
 * with pre-baked scale-corrected normals and a per-vertex `aCragLocalPos` attribute so the entire
 * 16-peak Corcovado mountain massif renders in 1 single draw call!
 */
function mergeMountainCragGeometries(
  parts: Array<{
    geo: THREE.BufferGeometry;
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rotY: number;
    rotZ?: number;
  }>,
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const part of parts) {
    const posAttr = part.geo.attributes.position;
    totalVerts += posAttr.count;
    const idxAttr = part.geo.index;
    totalIndices += idxAttr ? idxAttr.count : posAttr.count;
  }

  const mergedPositions = new Float32Array(totalVerts * 3);
  const mergedNormals = new Float32Array(totalVerts * 3);
  const mergedCragLocalPos = new Float32Array(totalVerts * 3);
  const mergedIndices = new Uint32Array(totalIndices);

  const mat4 = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const posVec = new THREE.Vector3();
  const scaleVec = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();

  let vertOffset = 0;
  let idxOffset = 0;

  for (const part of parts) {
    const { geo, x, y, z, sx, sy, sz, rotY, rotZ = 0 } = part;
    posVec.set(x, y, z);
    euler.set(0, rotY, rotZ, 'XYZ');
    quat.setFromEuler(euler);
    scaleVec.set(sx, sy, sz);
    mat4.compose(posVec, quat, scaleVec);

    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    const count = posAttr.count;

    for (let i = 0; i < count; i++) {
      const lx = posAttr.getX(i);
      const ly = posAttr.getY(i);
      const lz = posAttr.getZ(i);

      const outIdx = (vertOffset + i) * 3;
      mergedCragLocalPos[outIdx] = lx;
      mergedCragLocalPos[outIdx + 1] = ly;
      mergedCragLocalPos[outIdx + 2] = lz;

      vTmp.set(lx, ly, lz).applyMatrix4(mat4);
      mergedPositions[outIdx] = vTmp.x;
      mergedPositions[outIdx + 1] = vTmp.y;
      mergedPositions[outIdx + 2] = vTmp.z;

      // Scale-corrected normal rotated by quat
      nTmp
        .set(
          normAttr.getX(i) / Math.max(0.0001, sx),
          normAttr.getY(i) / Math.max(0.0001, sy),
          normAttr.getZ(i) / Math.max(0.0001, sz),
        )
        .normalize()
        .applyQuaternion(quat)
        .normalize();
      mergedNormals[outIdx] = nTmp.x;
      mergedNormals[outIdx + 1] = nTmp.y;
      mergedNormals[outIdx + 2] = nTmp.z;
    }

    const idxAttr = geo.index;
    if (idxAttr) {
      const ic = idxAttr.count;
      for (let j = 0; j < ic; j++) {
        mergedIndices[idxOffset + j] = vertOffset + idxAttr.getX(j);
      }
      idxOffset += ic;
    } else {
      for (let j = 0; j < count; j++) {
        mergedIndices[idxOffset + j] = vertOffset + j;
      }
      idxOffset += count;
    }

    vertOffset += count;
  }

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
  mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNormals, 3));
  mergedGeo.setAttribute('aCragLocalPos', new THREE.BufferAttribute(mergedCragLocalPos, 3));
  mergedGeo.setIndex(new THREE.BufferAttribute(mergedIndices, 1));
  mergedGeo.computeBoundingSphere();
  return mergedGeo;
}

/**
 * Custom Directional Scenery Lighting Shader Material ("iluminacao cenario na montanha igual na imagem")
 * Computes horizon curvature strictly in WORLD SPACE (`worldPosition.z` and `worldPosition.y`) before
 * `viewMatrix` so the mountains never sway, tilt, or rock when the player runs or changes lanes!
 */
function createMountainSceneryShaderMat(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uWorldCurveY: worldCurveUniforms.uWorldCurveY,
      uWorldCurveX: worldCurveUniforms.uWorldCurveX,
      uCurveStartZ: worldCurveUniforms.uCurveStartZ,
      uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
      uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
      uSunsetOrangeMix: worldCurveUniforms.uSunsetOrangeMix,
      uNightDarknessMix: worldCurveUniforms.uNightDarknessMix,
      uHorizonFogColor: worldCurveUniforms.uHorizonFogColor,
      uHorizonFogSkyTint: worldCurveUniforms.uHorizonFogSkyTint,
      uSunDir: { value: new THREE.Vector3(-0.74, 0.46, 0.48).normalize() },
    },
    vertexShader: `
      uniform float uWorldCurveY;
      uniform float uWorldCurveX;
      uniform float uCurveStartZ;
      uniform float uLadeiraSlope;
      uniform float uRoadWindPhase;
      attribute vec3 aCragLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vScaleCorrectedNormal;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = aCragLocalPos;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vScaleCorrectedNormal = normalize(mat3(modelMatrix) * normal);

        // Apply world curvature in WORLD SPACE
        float curveDist = max(0.0, -(worldPosition.z - uCurveStartZ));
        float curveSq = curveDist * curveDist;
        float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
        float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
        float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
        worldPosition.y -= curveSq * uWorldCurveY * 0.16 + ladeiraBowl * uLadeiraSlope;
        worldPosition.x += curveSq * uWorldCurveX + sCurveNear + sCurveFar;

        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uHorizonFogColor;
      uniform vec3 uHorizonFogSkyTint;
      varying vec3 vWorldPos;
      varying vec3 vScaleCorrectedNormal;
      varying vec3 vLocalPos;
      ${GLSL_TROPICAL_CINEMATIC_GRADE}

      void main() {
        vec3 dpx = dFdx(vWorldPos);
        vec3 dpy = dFdy(vWorldPos);
        vec3 faceNormal = normalize(cross(dpx, dpy));
        vec3 smoothN = normalize(vScaleCorrectedNormal);
        if (dot(faceNormal, smoothN) < 0.0) {
          faceNormal = -faceNormal;
        }
        vec3 N = normalize(mix(smoothN, faceNormal, 0.48));
        vec3 L = normalize(uSunDir);

        // Mountain height relative to coastal vista base (supports low Praia y=3.6 & high Vila y=29.6 cleanly)
        float localHeight = clamp(vLocalPos.y + 0.5, 0.0, 1.0);
        float relHeight = max(clamp((vWorldPos.y - 4.0) / 48.0, 0.0, 1.0), localHeight);

        // Vertical granite flutes & forest canopy texture Detail
        float fluteWave = sin(vWorldPos.x * 1.45 + sin(vWorldPos.y * 0.55) * 1.25);
        float fineCrag = cos(vWorldPos.x * 3.6 - vWorldPos.y * 0.85);
        float canopyDetail = sin(vWorldPos.x * 1.1 + vWorldPos.z * 0.9) * cos(vWorldPos.y * 0.75) * 0.5 + 0.5;

        vec3 flutedN = normalize(N + vec3(fluteWave * 0.22 + fineCrag * 0.10, 0.0, 0.0));

        float ndotl = dot(flutedN, L);
        float sunTerm = clamp(ndotl * 0.52 + 0.48, 0.0, 1.0);

        float celBand = smoothstep(0.22, 0.34, sunTerm) * 0.34
                      + smoothstep(0.46, 0.58, sunTerm) * 0.34
                      + smoothstep(0.70, 0.84, sunTerm) * 0.32;
        float lightMix = mix(sunTerm, celBand, 0.46);

        // Lifted coastal tropical palette so lower mountain foothills stay lush green-teal with zero black band
        vec3 deepShadowSlate = vec3(0.220, 0.435, 0.430);
        vec3 midCoolTeal     = vec3(0.235, 0.485, 0.440);
        vec3 midForestGreen  = vec3(0.245, 0.515, 0.375);
        vec3 sunlitEmerald   = vec3(0.415, 0.655, 0.455);
        vec3 sunlitRidgeLime = vec3(0.575, 0.785, 0.545);

        vec3 forestCol = mix(deepShadowSlate, midCoolTeal, smoothstep(0.12, 0.36, lightMix));
        forestCol = mix(forestCol, midForestGreen, smoothstep(0.34, 0.56, lightMix));
        forestCol = mix(forestCol, sunlitEmerald, smoothstep(0.54, 0.78, lightMix));
        forestCol = mix(forestCol, sunlitRidgeLime, smoothstep(0.76, 0.96, lightMix) * (0.5 + 0.5 * canopyDetail));

        float effHeight = max(relHeight, localHeight);
        float upperCragZone = smoothstep(0.32, 0.66, effHeight) * smoothstep(0.28, 0.68, localHeight);
        float steepness = smoothstep(0.68, 0.25, abs(N.y));
        float verticalStriation = clamp((fluteWave * 0.5 + 0.5) * (fineCrag * 0.5 + 0.5) * 1.45, 0.0, 1.0);
        float rockMask = clamp(upperCragZone * steepness * (0.35 + 0.65 * verticalStriation), 0.0, 0.85);

        vec3 rockShadowBlue = vec3(0.285, 0.445, 0.555);
        vec3 rockMidGrey    = vec3(0.485, 0.615, 0.685);
        vec3 rockSunlitPale = vec3(0.775, 0.845, 0.875);
        vec3 rockCol = mix(rockShadowBlue, rockMidGrey, smoothstep(0.28, 0.58, lightMix));
        rockCol = mix(rockCol, rockSunlitPale, smoothstep(0.58, 0.86, lightMix));

        vec3 col = mix(forestCol, rockCol, rockMask);

        float leftRim = smoothstep(0.32, 0.82, clamp(-N.x * 0.72 + N.y * 0.45, 0.0, 1.0)) * smoothstep(0.2, 0.8, effHeight);
        col += vec3(0.11, 0.17, 0.13) * leftRim * 0.45;

        // Soft coastal distance & base atmospheric feathering so foothills blend naturally behind Copacabana
        vec3 coastalSkyHaze = vec3(0.47, 0.68, 0.84);
        float rightRidgeHaze = clamp((vWorldPos.x + 8.0) / 52.0, 0.0, 1.0) * 0.22;
        float baseHazeLift = (1.0 - smoothstep(0.08, 0.46, localHeight)) * 0.26;
        float shadowHaze = (1.0 - lightMix) * 0.14 + rightRidgeHaze + baseHazeLift + 0.06;
        col = mix(col, coastalSkyHaze, clamp(shadowHaze, 0.0, 0.46));

        // Subtle cartoon contour strictly confined to upper exposed granite crags (NEVER blackening foothills!)
        vec3 V = normalize(cameraPosition - vWorldPos);
        float grazingSilhouette = 1.0 - abs(dot(smoothN, V));
        float ridgeCrease = clamp(length(fwidth(N)) * 1.8, 0.0, 1.0);
        float upperContourGate = smoothstep(0.38, 0.74, localHeight) * smoothstep(0.15, 0.65, rockMask + 0.25);
        float softSlateContour = clamp(
          (smoothstep(0.58, 0.86, grazingSilhouette) * 0.36 +
           smoothstep(0.38, 0.82, ridgeCrease) * 0.18) * upperContourGate,
          0.0,
          0.26
        );
        col = applyTropicalCinematicGrade(col);
        col = mix(col, vec3(0.15, 0.25, 0.32), softSlateContour);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    fog: false,
  });
  curvedMaterialInstances.add(mat);
  mat.userData.hasWorldCurvature = true;
  return mat;
}

let sharedMountainTreeCutoutMat: THREE.ShaderMaterial | null = null;
function getSharedMountainTreeCutoutMat(maxAnisotropy = 4): THREE.ShaderMaterial {
  if (sharedMountainTreeCutoutMat) return sharedMountainTreeCutoutMat;
  const tex = createMountainTreeFoliageCutoutTexture(maxAnisotropy);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uWorldCurveY: worldCurveUniforms.uWorldCurveY,
      uWorldCurveX: worldCurveUniforms.uWorldCurveX,
      uCurveStartZ: worldCurveUniforms.uCurveStartZ,
      uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
      uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
      uSunsetOrangeMix: worldCurveUniforms.uSunsetOrangeMix,
      uNightDarknessMix: worldCurveUniforms.uNightDarknessMix,
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `
      uniform float uWorldCurveY;
      uniform float uWorldCurveX;
      uniform float uCurveStartZ;
      uniform float uLadeiraSlope;
      uniform float uRoadWindPhase;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;

        float curveDist = max(0.0, -(wp.z - uCurveStartZ));
        float curveDistSq = curveDist * curveDist;
        float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
        float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
        float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
        wp.y -= uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope;
        wp.x += uWorldCurveX * curveDistSq + sCurveNear + sCurveFar;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${GLSL_TROPICAL_CINEMATIC_GRADE}
      void main() {
        vec4 texel = texture2D(uMap, vUv);
        if (texel.a < 0.05) discard;
        vec3 coastalHaze = vec3(0.44, 0.65, 0.78);
        vec3 col = mix(texel.rgb, coastalHaze, 0.24);
        col = applyTropicalCinematicGrade(col);
        gl_FragColor = vec4(col, texel.a * 0.88);
      }
    `,
  });
  sharedMountainTreeCutoutMat = mat;
  return mat;
}

function buildMergedMountainTreeCutoutMesh(
  cards: ReadonlyArray<{
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    rotY?: number;
    rotZ?: number;
  }>,
): THREE.Mesh {
  const quadTemplate = new THREE.PlaneGeometry(1, 1, 2, 1);
  const vPerCard = quadTemplate.attributes.position.count;
  const idxTemplate = quadTemplate.index!.array;
  const iPerCard = idxTemplate.length;

  const totalVerts = cards.length * vPerCard;
  const totalIndices = cards.length * iPerCard;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIndices);

  const srcPos = quadTemplate.attributes.position;
  const srcNorm = quadTemplate.attributes.normal;
  const srcUv = quadTemplate.attributes.uv;

  const mat4 = new THREE.Matrix4();
  const normalMat = new THREE.Matrix3();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const posVec = new THREE.Vector3();
  const scaleVec = new THREE.Vector3();
  const vTmp = new THREE.Vector3();

  for (let c = 0; c < cards.length; c++) {
    const card = cards[c];
    euler.set(-0.08, card.rotY ?? 0, card.rotZ ?? 0);
    quat.setFromEuler(euler);
    posVec.set(card.x, card.y, card.z);
    scaleVec.set(card.w, card.h, 1.0);
    mat4.compose(posVec, quat, scaleVec);
    normalMat.getNormalMatrix(mat4);

    const vBase = c * vPerCard;
    for (let i = 0; i < vPerCard; i++) {
      vTmp.set(srcPos.getX(i), srcPos.getY(i), srcPos.getZ(i)).applyMatrix4(mat4);
      const outV = (vBase + i) * 3;
      positions[outV] = vTmp.x;
      positions[outV + 1] = vTmp.y;
      positions[outV + 2] = vTmp.z;

      vTmp.set(srcNorm.getX(i), srcNorm.getY(i), srcNorm.getZ(i)).applyMatrix3(normalMat).normalize();
      normals[outV] = vTmp.x;
      normals[outV + 1] = vTmp.y;
      normals[outV + 2] = vTmp.z;

      const outUv = (vBase + i) * 2;
      uvs[outUv] = srcUv.getX(i);
      uvs[outUv + 1] = srcUv.getY(i);
    }

    const iBase = c * iPerCard;
    for (let j = 0; j < iPerCard; j++) {
      indices[iBase + j] = vBase + idxTemplate[j];
    }
  }
  quadTemplate.dispose();

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  mergedGeo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mesh = new THREE.Mesh(mergedGeo, getSharedMountainTreeCutoutMat());
  mesh.name = 'Merged_Mountain_Tree_PNG_Cutouts';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

/**
 * Builds the Optimized, Sculpted Realistic-Cartoon Coastal Mountain Massif:
 * - Uses `mergeMountainCragGeometries` to combine all 16 crag peaks & base apron slices into 1 single static BufferGeometry (1 draw call!).
 * - Uses optimized segment counts (18x12 / 16x10) and single-pass shader contour with zero transparent backface overdraw.
 * - Pristine natural summit peak without the statue as requested.
 */
const cristoSoapstoneMat = new THREE.MeshStandardMaterial({
  color: 0xf4f6f9,
  roughness: 0.48,
  metalness: 0.05,
  fog: false,
});
applyWorldCurvatureToMaterial(cristoSoapstoneMat);

const cristoPedestalStoneMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.68,
  metalness: 0.05,
  fog: false,
});
applyWorldCurvatureToMaterial(cristoPedestalStoneMat);

const cristoLightBlackOutlineMat = new THREE.MeshBasicMaterial({
  color: 0x111827,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.86,
  fog: false,
});
cristoLightBlackOutlineMat.userData.skipColorGrade = true;
applyWorldCurvatureToMaterial(cristoLightBlackOutlineMat);

/**
 * Creates a vertex-normal-extruded BackSide material for a light black cartoon outline ("contorno leve preto")
 * on the 3D FBX Cristo Redentor mesh, including world horizon curvature.
 */
function createCristoFbxNormalOutlineMaterial(localNormalOffset: number): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uOutlineOffset: { value: localNormalOffset },
      uWorldCurveY: worldCurveUniforms.uWorldCurveY,
      uWorldCurveX: worldCurveUniforms.uWorldCurveX,
      uCurveStartZ: worldCurveUniforms.uCurveStartZ,
      uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
      uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: true,
    fog: false,
    vertexShader: `
      uniform float uOutlineOffset;
      uniform float uWorldCurveY;
      uniform float uWorldCurveX;
      uniform float uCurveStartZ;
      uniform float uLadeiraSlope;
      uniform float uRoadWindPhase;
      void main() {
        vec3 extruded = position + normalize(normal) * uOutlineOffset;
        vec4 worldPosition = modelMatrix * vec4(extruded, 1.0);
        float curveDist = max(0.0, -(worldPosition.z - uCurveStartZ));
        float curveSq = curveDist * curveDist;
        float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
        float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
        float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
        worldPosition.y -= curveSq * uWorldCurveY * 0.16 + ladeiraBowl * uLadeiraSlope;
        worldPosition.x += curveSq * uWorldCurveX + sCurveNear + sCurveFar;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      void main() {
        gl_FragColor = vec4(0.065, 0.085, 0.125, 0.88);
      }
    `,
  });
  curvedMaterialInstances.add(mat);
  mat.userData.hasWorldCurvature = true;
  return mat;
}

let cachedCristoFbxPromise: Promise<THREE.Group | null> | null = null;

function loadCristoRedentor3DFbxTemplate(): Promise<THREE.Group | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!cachedCristoFbxPromise) {
    const loader = new FBXLoader();
    cachedCristoFbxPromise = new Promise((resolve) => {
      loader.load(
        '/assets/cristo/cristo_redentor.fbx',
        (fbx) => resolve(fbx),
        undefined,
        () => resolve(null),
      );
    });
  }
  return cachedCristoFbxPromise;
}

let cachedCristoBloomTex: THREE.CanvasTexture | null = null;
function getCachedCristoBloomTex(): THREE.CanvasTexture {
  if (cachedCristoBloomTex) return cachedCristoBloomTex;
  const bloomCanvas = document.createElement('canvas');
  bloomCanvas.width = 128;
  bloomCanvas.height = 128;
  const bCtx = bloomCanvas.getContext('2d')!;
  const bGrad = bCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  bGrad.addColorStop(0, 'rgba(255, 253, 235, 0.58)');
  bGrad.addColorStop(0.32, 'rgba(254, 240, 138, 0.34)');
  bGrad.addColorStop(0.68, 'rgba(251, 191, 36, 0.12)');
  bGrad.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 128, 128);
  cachedCristoBloomTex = new THREE.CanvasTexture(bloomCanvas);
  return cachedCristoBloomTex;
}

/**
 * Builds the Corcovado Summit Pedestal + Loads the 3D Cristo Redentor FBX Model
 * (`/assets/cristo/cristo_redentor.fbx`) with a light black cartoon outline ("contorno leve preto")!
 */
function buildCristoRedentorSummitMonument(): THREE.Group {
  const monumentGroup = new THREE.Group();
  monumentGroup.name = 'Cristo_Redentor_Summit_Monument';

  const addPedestalPart = (
    geo: THREE.BufferGeometry,
    sx: number,
    sy: number,
    sz: number,
    py: number,
  ) => {
    const mesh = new THREE.Mesh(geo, cristoPedestalStoneMat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(0, py, 0);
    mesh.userData.hasCartoonOutline = true;

    const hull = new THREE.Mesh(geo, cristoLightBlackOutlineMat);
    hull.scale.set(1.045, 1.035, 1.045);
    mesh.add(hull);

    monumentGroup.add(mesh);
  };

  // 2. Instant Fallback Statue & Pedestal (shown immediately and replaced seamlessly once the 3D FBX finishes loading)
  const fallbackStatue = new THREE.Group();
  fallbackStatue.name = 'Cristo_Fallback_Statue';
  const addPedestalToFallback = (
    geo: THREE.BufferGeometry,
    sx: number,
    sy: number,
    sz: number,
    py: number,
  ) => {
    const mesh = new THREE.Mesh(geo, cristoPedestalStoneMat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(0, py, 0);
    mesh.userData.hasCartoonOutline = true;
    const hull = new THREE.Mesh(geo, cristoLightBlackOutlineMat);
    hull.scale.set(1.045, 1.035, 1.045);
    mesh.add(hull);
    fallbackStatue.add(mesh);
  };
  addPedestalToFallback(sharedGeos.cylinder, 4.8, 2.2, 4.2, 1.1);
  addPedestalToFallback(sharedGeos.cylinder, 3.2, 3.8, 2.9, 4.0);
  addPedestalToFallback(sharedGeos.unitBox, 4.6, 0.75, 4.2, 6.1);

  const addFallbackPart = (
    geo: THREE.BufferGeometry,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    rotZ = 0,
  ) => {
    const m = new THREE.Mesh(geo, cristoSoapstoneMat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    m.rotation.z = rotZ;
    m.userData.hasCartoonOutline = true;
    const h = new THREE.Mesh(geo, cristoLightBlackOutlineMat);
    h.scale.set(1.05, 1.04, 1.05);
    m.add(h);
    fallbackStatue.add(m);
  };
  addFallbackPart(sharedGeos.cylinder, 1.95, 7.2, 1.45, 0, 9.9, 0);
  addFallbackPart(sharedGeos.unitBox, 3.85, 6.4, 2.35, 0, 15.8, 0);
  addFallbackPart(sharedGeos.unitBox, 15.8, 1.85, 1.72, 0, 17.4, 0);
  addFallbackPart(sharedGeos.unitBox, 5.4, 2.35, 1.85, -4.4, 16.5, 0, 0.14);
  addFallbackPart(sharedGeos.unitBox, 5.4, 2.35, 1.85, 4.4, 16.5, 0, -0.14);
  addFallbackPart(sharedGeos.sphere, 1.42, 1.88, 1.48, 0, 21.0, 0.22);
  monumentGroup.add(fallbackStatue);

  // Subtle base terrace platform resting on the flattened Corcovado summit plateau
  addPedestalPart(sharedGeos.cylinder, 5.6, 1.4, 5.2, 0.7);

  // Halo Cinematográfico de Bloom Solar Diurno ao redor da Estátua do Cristo Redentor
  const bloomTex = getCachedCristoBloomTex();
  const bloomMat = new THREE.MeshBasicMaterial({
    map: bloomTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  applyWorldCurvatureToMaterial(bloomMat);
  const cristoBloomHalo = new THREE.Mesh(sharedGeos.cristoBloomPlane ?? (sharedGeos.cristoBloomPlane = new THREE.PlaneGeometry(34, 34)), bloomMat);
  cristoBloomHalo.name = 'Cristo_Daylight_Bloom_Halo';
  cristoBloomHalo.position.set(0, 14.8, -1.8);
  monumentGroup.add(cristoBloomHalo);

  // 3. Load the real 3D Cristo Redentor FBX model and mount it onto the summit plateau facing the spectators
  Promise.all([loadCristoRedentor3DFbxTemplate(), initMeshSimplifier()]).then(([fbxTemplate]) => {
    if (!fbxTemplate) return;
    const clonedFbx = SkeletonUtils.clone(fbxTemplate) as THREE.Group;
    clonedFbx.updateMatrixWorld(true);

    // Measure raw bounding box to auto-scale and center the statue on top of the terrace (y = 1.35)
    const box = new THREE.Box3().setFromObject(clonedFbx);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const rawHeight = Math.max(0.001, size.y);
    const targetHeight = 21.6; // Full monument height (pedestal + statue) matching iconic Corcovado proportion
    const scaleFactor = targetHeight / rawHeight;

    // Subtle vertex-normal extrusion in raw geometry units (~1.1% of statue height = "contorno leve preto")
    const outlineMat = createCristoFbxNormalOutlineMaterial(rawHeight * 0.011);

    const meshesToOutline: THREE.Mesh[] = [];
    clonedFbx.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
        mesh.userData.hasCartoonOutline = true;

        if (mesh.geometry && isMeshSimplifierReady()) {
          const decimated = simplifyStaticGeometry(mesh.geometry, {
            targetRatio: 0.34,
            minTriangles: 450,
            maxError: 0.02,
            lockBorder: false,
            permissive: true,
          });
          if (decimated !== mesh.geometry) {
            mesh.geometry = decimated;
          }
        }

        // Upgrade material to bright soapstone while preserving any model texture or vertex colors
        const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const origMap = (origMat as THREE.MeshStandardMaterial)?.map || null;
        const hasVertexColors = Boolean(mesh.geometry?.attributes?.color);

        const stdMat = new THREE.MeshStandardMaterial({
          color: origMap ? 0xffffff : 0xf4f6f9,
          map: origMap,
          vertexColors: hasVertexColors,
          roughness: 0.44,
          metalness: 0.05,
          emissive: new THREE.Color(0x334155),
          emissiveIntensity: 0.16,
          fog: false,
        });
        applyWorldCurvatureToMaterial(stdMat);
        mesh.material = stdMat;
        meshesToOutline.push(mesh);
      }
    });

    // Attach light black BackSide outline mesh to each 3D mesh part
    for (const mesh of meshesToOutline) {
      if (mesh.geometry) {
        if (!mesh.geometry.attributes.normal) {
          mesh.geometry.computeVertexNormals();
        }
        const outlineChild = new THREE.Mesh(mesh.geometry, outlineMat);
        outlineChild.name = 'Cristo_Light_Black_Outline';
        outlineChild.frustumCulled = true;
        outlineChild.userData.hasCartoonOutline = true;
        mesh.add(outlineChild);
      }
    }

    const holder = new THREE.Group();
    holder.name = 'Cristo_3D_FBX_Holder';
    clonedFbx.scale.setScalar(scaleFactor);
    clonedFbx.position.set(
      -center.x * scaleFactor,
      1.35 - box.min.y * scaleFactor,
      -center.z * scaleFactor,
    );
    holder.add(clonedFbx);

    // Raw FBX has open arms along Z and face/chest along +X; rotate -90 deg around Y so face & open arms point directly at the spectators (+Z)
    holder.rotation.y = -Math.PI * 0.5;

    monumentGroup.remove(fallbackStatue);
    monumentGroup.add(holder);
  });

  return monumentGroup;
}

/**
 * Builds the Optimized, Sculpted Realistic-Cartoon Coastal Mountain Massif:
 * - Uses `mergeMountainCragGeometries` to combine all 16 crag peaks & base apron slices into 1 single static BufferGeometry (1 draw call!).
 * - Flattened Corcovado summit plateau topped with the 3D Cristo Redentor model (`/assets/cristo/cristo_redentor.fbx`) and light black cartoon outline.
 */
export function buildCorcovadoAndCristoRedentor(): THREE.Group {
  const vistaGroup = new THREE.Group();
  vistaGroup.name = 'Rio_Coastal_Mountain_Massif_Vista';

  const sceneryMountainMat = createMountainSceneryShaderMat();

  const cragGeoMain = createSculptedMountainCragGeo(0.54, 1.0, 12, 8, 1.2, true);
  const cragGeoTwin = createSculptedMountainCragGeo(0.36, 0.92, 10, 7, 2.5, false);
  const cragGeoSub = createSculptedMountainCragGeo(0.38, 1.04, 10, 7, 3.8, false);
  const apronGeo = createSculptedMountainCragGeo(0.42, 1.22, 10, 6, 5.1, false);

  const cragParts: Array<{
    geo: THREE.BufferGeometry;
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rotY: number;
    rotZ?: number;
  }> = [
    // 1. Broad Forested Foreground Base Apron ("Mata Atlântica" lower slope)
    { geo: apronGeo, x: -22.0, y: 11.0, z: 3.2, sx: 22.0, sy: 24.0, sz: 15.0, rotY: 0.35 },
    { geo: apronGeo, x: -6.0, y: 13.0, z: 3.8, sx: 26.0, sy: 28.0, sz: 17.0, rotY: 1.15 },
    { geo: apronGeo, x: 10.0, y: 11.8, z: 3.4, sx: 24.0, sy: 25.0, sz: 16.0, rotY: 2.05 },
    { geo: apronGeo, x: 26.0, y: 9.8, z: 2.8, sx: 23.0, sy: 21.0, sz: 15.0, rotY: 0.75 },
    { geo: apronGeo, x: 42.0, y: 8.0, z: 2.2, sx: 21.0, sy: 17.0, sz: 14.0, rotY: 1.55 },

    // 2. Iconic Multi-Crag Massif Silhouette
    { geo: cragGeoTwin, x: -26.5, y: 12.5, z: 0.4, sx: 8.5, sy: 25.0, sz: 10.0, rotY: 0.4, rotZ: 0.08 },
    { geo: cragGeoSub, x: -18.5, y: 18.0, z: 0.6, sx: 14.0, sy: 36.0, sz: 13.5, rotY: 0.85, rotZ: 0.04 },
    { geo: cragGeoSub, x: -10.5, y: 19.5, z: 0.8, sx: 13.5, sy: 39.0, sz: 14.0, rotY: 1.65, rotZ: 0.02 },
    // Tallest Central Summit Crag (Top reaches y = 22.8 + 45.6/2 = 45.6)
    { geo: cragGeoMain, x: -2.2, y: 22.8, z: 1.0, sx: 15.2, sy: 45.6, sz: 15.0, rotY: 0.52, rotZ: 0.0 },
    // Narrow Twin Right Pillar Crag
    { geo: cragGeoTwin, x: 3.2, y: 21.7, z: 1.15, sx: 8.8, sy: 43.4, sz: 13.0, rotY: 2.15, rotZ: -0.03 },
    // Stepped descending right ridge spine
    { geo: cragGeoSub, x: 9.8, y: 16.8, z: 0.9, sx: 13.8, sy: 33.6, sz: 13.5, rotY: 1.1, rotZ: -0.1 },
    { geo: cragGeoSub, x: 17.5, y: 13.8, z: 0.6, sx: 14.2, sy: 27.6, sz: 13.0, rotY: 2.4, rotZ: -0.08 },
    { geo: cragGeoSub, x: 25.8, y: 11.4, z: 0.3, sx: 14.8, sy: 22.8, sz: 12.5, rotY: 0.65, rotZ: -0.06 },
    { geo: cragGeoSub, x: 34.5, y: 9.5, z: 0.0, sx: 15.2, sy: 19.0, sz: 12.0, rotY: 1.85, rotZ: -0.05 },
    { geo: cragGeoSub, x: 44.0, y: 7.8, z: -0.4, sx: 15.8, sy: 15.6, sz: 11.5, rotY: 0.95, rotZ: -0.04 },
    // Distant flanking horizon mountain on far left
    { geo: cragGeoSub, x: -39.0, y: 13.0, z: -3.0, sx: 22.0, sy: 26.0, sz: 14.0, rotY: 1.2, rotZ: 0.0 },
  ];

  const mergedMountainGeo = mergeMountainCragGeometries(cragParts);
  // Dispose temporary unmerged template geometries
  cragGeoMain.dispose();
  cragGeoTwin.dispose();
  cragGeoSub.dispose();
  apronGeo.dispose();

  const mergedMountainMesh = new THREE.Mesh(mergedMountainGeo, sceneryMountainMat);
  mergedMountainMesh.name = 'Optimized_SingleDraw_Mountain_Massif';
  mergedMountainMesh.matrixAutoUpdate = false;
  mergedMountainMesh.updateMatrix();
  vistaGroup.add(mergedMountainMesh);

  // 2b. Distant 2D PNG Tree Cutout Clusters along the Lower Base & Lateral Flanks of the Mountain
  const mountainTreeCutoutMesh = buildMergedMountainTreeCutoutMesh([
    { x: -35.5, y: 10.2, z: 18.0, w: 16.5, h: 7.4, rotY: 0.16, rotZ: 0.08 },
    { x: -27.5, y: 11.8, z: 20.2, w: 17.5, h: 7.8, rotY: 0.12, rotZ: 0.06 },
    { x: -20.5, y: 9.0, z: 23.2, w: 19.5, h: 7.8, rotY: 0.05, rotZ: 0.02 },
    { x: -7.5, y: 9.4, z: 24.8, w: 21.0, h: 8.2, rotY: 0.0, rotZ: 0.0 },
    { x: 6.5, y: 9.2, z: 24.2, w: 20.0, h: 8.0, rotY: -0.04, rotZ: -0.02 },
    { x: 20.0, y: 8.8, z: 22.8, w: 18.5, h: 7.6, rotY: -0.08, rotZ: -0.03 },
    { x: 28.5, y: 11.2, z: 19.8, w: 17.0, h: 7.6, rotY: -0.12, rotZ: -0.06 },
    { x: 37.5, y: 9.8, z: 18.8, w: 16.5, h: 7.2, rotY: -0.16, rotZ: -0.05 },
    { x: 45.5, y: 8.6, z: 17.6, w: 15.8, h: 6.8, rotY: -0.20, rotZ: -0.04 },
  ]);
  vistaGroup.add(mountainTreeCutoutMesh);

  // 3. Place 3D Cristo Redentor Monument atop the flattened Corcovado summit plateau
  const cristoStatue = buildCristoRedentorSummitMonument();
  cristoStatue.scale.set(0.68, 0.68, 0.68);
  cristoStatue.position.set(-2.2, 42.4, 1.0);
  vistaGroup.add(cristoStatue);

  return vistaGroup;
}

/**
 * Soft, harmonious Hand-Painted Cartoon Favela Palette (Reference Images 2 & 3:
 * warm terracotta clay bricks, soft mustard/ochre, dusty rose, sky blue, sage mint, cream, lavender)
 */
const FAVELA_PALETTES = [
  { wall: '#D46A4C', trim: '#E6DEC8', roof: '#5C768D', brick: true },  // Warm Tijolinho Terracotta + Zinc Roof (Ref Image 2)
  { wall: '#E9C46A', trim: '#F4F1DE', roof: '#4EA8DE', brick: false }, // Soft Mustard Ochre + Blue Roof (Ref Image 2/3)
  { wall: '#E58A8A', trim: '#FDF0ED', roof: '#457B9D', brick: false }, // Dusty Coral Rose + Slate-Blue Roof (Ref Image 3)
  { wall: '#64B5CD', trim: '#F1FAEE', roof: '#1D3557', brick: false }, // Soft Turquoise-Sky + Deep Blue Roof (Ref Image 3)
  { wall: '#C2593F', trim: '#CBD5E1', roof: '#78716C', brick: true },  // Red Clay Tijolo Baiano + Concrete Laje (Ref Image 2)
  { wall: '#84C3A3', trim: '#F4F9F5', roof: '#C86446', brick: false }, // Muted Sage Mint + Clay Tile Roof (Ref Image 3)
  { wall: '#F4A261', trim: '#FFF8F0', roof: '#4EA8DE', brick: false }, // Warm Apricot-Orange + Blue Roof (Ref Image 2)
  { wall: '#E6DEC8', trim: '#D46A4C', roof: '#64748B', brick: false }, // Warm Cream Plaster + Terracotta Trim
  { wall: '#B8B5E1', trim: '#F8FAFC', roof: '#457B9D', brick: false }, // Soft Lavender-Lilac + Blue Roof
  { wall: '#8ECAE6', trim: '#78350F', roof: '#3B82F6', brick: false }, // Powder Blue + Wood Trim (Ref Image 3)
];

const favelaRoofMats = new Map<string, THREE.MeshStandardMaterial>();
function getFavelaRoofMat(hex: string): THREE.MeshStandardMaterial {
  let m = favelaRoofMats.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.08 });
    favelaRoofMats.set(hex, m);
  }
  return m;
}

const hillsideSlopeMat = new THREE.MeshStandardMaterial({
  color: 0x2d6a4f,
  roughness: 0.9,
  flatShading: true,
});

const hillsideLightGreenMat = new THREE.MeshStandardMaterial({
  color: 0x52b788,
  roughness: 0.85,
  flatShading: true,
});

const retainingStoneMat = new THREE.MeshStandardMaterial({
  color: 0x78716c,
  roughness: 0.88,
});

const waterTankCyanMat = new THREE.MeshStandardMaterial({
  color: 0x2994b2,
  roughness: 0.5,
  metalness: 0.08,
});

const waterTankLidMat = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.6,
});

const clothColors = [0xf4a261, 0xe76f51, 0x4ea8de, 0xfefae0, 0x84c3a3, 0xe58a8a].map(
  (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
);

/**
 * Builds an Iconic Brazilian Favela Tapered Blue/Cyan Water Tank ("Caixa d'Água com Tampa Cônica")
 * matching Reference Images 2 & 3.
 */
function buildCartoonWaterTank(scale = 1.0, hasPedestal = false): THREE.Group {
  const tg = new THREE.Group();
  let baseY = 0;

  if (hasPedestal) {
    const ped = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
    ped.scale.set(0.95 * scale, 0.75 * scale, 0.95 * scale);
    ped.position.set(0, 0.375 * scale, 0);
    tg.add(ped);
    baseY = 0.75 * scale;
  }

  // Tapered tank body
  const body = new THREE.Mesh(sharedGeos.cylinder, waterTankCyanMat);
  body.scale.set(0.68 * scale, 0.78 * scale, 0.68 * scale);
  body.position.set(0, baseY + 0.39 * scale, 0);
  tg.add(body);

  // Upper rim collar
  const rim = new THREE.Mesh(sharedGeos.cylinder, waterTankCyanMat);
  rim.scale.set(0.76 * scale, 0.14 * scale, 0.76 * scale);
  rim.position.set(0, baseY + 0.82 * scale, 0);
  tg.add(rim);

  // Low conical lid (like Reference Image 2)
  const lid = new THREE.Mesh(sharedGeos.cone, waterTankLidMat);
  lid.scale.set(0.78 * scale, 0.24 * scale, 0.78 * scale);
  lid.position.set(0, baseY + 1.0 * scale, 0);
  tg.add(lid);

  return tg;
}

/**
 * Builds a Rooftop TV Yagi Antenna ("Antena Espinha de Peixe") or Parabolic Satellite Dish ("Parabólica")
 * matching Reference Images 2 & 3.
 */
function buildRooftopAntennaOrDish(seed: number): THREE.Group {
  const ag = new THREE.Group();
  if (seed % 2 === 0) {
    // TV Yagi Antenna ("Antena de TV")
    const mast = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
    mast.scale.set(0.04, 1.55, 0.04);
    mast.position.set(0, 0.77, 0);
    ag.add(mast);

    const boom = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    boom.scale.set(0.95, 0.04, 0.04);
    boom.position.set(0, 1.48, 0);
    ag.add(boom);

    for (let k = -1; k <= 1; k++) {
      const dip = new THREE.Mesh(sharedGeos.unitBox, sharedMats.galvanizedSteel);
      dip.scale.set(0.04, 0.04, 0.55 - k * 0.1);
      dip.position.set(k * 0.32, 1.48, 0);
      ag.add(dip);
    }
  } else {
    // White Parabolic Satellite Dish ("Antena Parabólica")
    const mast = new THREE.Mesh(sharedGeos.cylinder, sharedMats.darkMetal);
    mast.scale.set(0.05, 0.75, 0.05);
    mast.position.set(0, 0.37, 0);
    ag.add(mast);

    const dish = new THREE.Mesh(sharedGeos.cylinder, waterTankLidMat);
    dish.scale.set(0.46, 0.1, 0.46);
    dish.position.set(0, 0.72, 0.08);
    dish.rotation.x = 0.68;
    ag.add(dish);
  }
  return ag;
}

/**
 * Builds a Brazilian Favela Clothesline ("Varal de Roupas Coloridas") strung across an alley or terrace.
 */
function buildFavelaClothesline(spanZ: number, seed: number): THREE.Group {
  const cg = new THREE.Group();

  // Thin wire
  const lineBar = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  lineBar.scale.set(0.03, 0.03, spanZ);
  cg.add(lineBar);

  // 4 hanging colorful clothes
  const count = 4;
  for (let i = 0; i < count; i++) {
    const zOff = -spanZ * 0.36 + (i / (count - 1)) * (spanZ * 0.72);
    const w = 0.36 + ((seed + i) % 2) * 0.12;
    const h = 0.45 + ((seed + i * 3) % 3) * 0.14;
    const cloth = new THREE.Mesh(
      sharedGeos.unitBox,
      clothColors[(seed + i) % clothColors.length],
    );
    cloth.scale.set(0.04, h, w);
    cloth.position.set(0, -h * 0.5 - 0.02, zOff);
    cloth.rotation.z = ((i % 2) - 0.5) * 0.12;
    cg.add(cloth);
  }

  return cg;
}

/**
 * Builds an Optimized, Irregular, Hand-Painted Cartoon Brazilian Hillside Favela Cluster:
 * - Zero top forest trees ("remove aquelas arvores la do topo das favela") for a clean rooftop silhouette
 * - Optimized low-poly geometry (3 tiers × 3 houses, 1 central staircase, simplified upper tier)
 * - Per-cluster fadeable materials (`isFavelaFadeMat` + `isUpperFavelaTier`) for smooth distance & upper-tier fade-out ("efeito de sumindo")
 */
let sharedFavelaAtlasMat: THREE.MeshStandardMaterial | null = null;
const favelaAtlasBoxGeoCache = new Map<string, THREE.BufferGeometry>();

function getSharedFavelaAtlasMat(maxAnisotropy = 4): THREE.MeshStandardMaterial {
  if (!sharedFavelaAtlasMat) {
    sharedFavelaAtlasMat = new THREE.MeshStandardMaterial({
      map: createFavelaAtlasTexture(maxAnisotropy),
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.03,
      transparent: false,
    });
    sharedFavelaAtlasMat.userData.isFavelaFadeMat = true;
    applyWorldCurvatureToMaterial(sharedFavelaAtlasMat);
  }
  return sharedFavelaAtlasMat;
}

function getFavelaAtlasBoxGeo(
  wallHex: string,
  isBrick: boolean,
  styleSeed: number,
  subdivided = false,
): THREE.BufferGeometry {
  const slot = resolveFavelaAtlasSlot(wallHex, isBrick, styleSeed);
  const key = `${slot}_${subdivided ? 'u' : 's'}`;
  let geo = favelaAtlasBoxGeoCache.get(key);
  if (!geo) {
    geo = (subdivided ? sharedGeos.unitBox : sharedGeos.smallBox).clone();
    const uv = geo.attributes.uv;
    const { u0, v0, u1, v1 } = getFavelaAtlasUvBounds(slot);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    uv.needsUpdate = true;
    favelaAtlasBoxGeoCache.set(key, geo);
  }
  return geo;
}

const sharedFavelaClusterRoofMatCache = new Map<string, THREE.MeshStandardMaterial>();

export function buildHillsideFavelaCluster(
  variantIndex: number,
  side: 'left' | 'right',
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Hillside_Favela_${side}_${variantIndex}`;

  const outSign = side === 'left' ? -1 : 1; // Direction climbing away from the street
  const faceSign = side === 'left' ? 1 : -1; // Direction facing toward the street

  // 1. Central Stepped Favela Alleyway ("Escadaria do Morro" — elevated higher so the favelas stand prominently above street houses)
  const alleyZ = (variantIndex % 2 === 0 ? 1 : -1) * 2.6;
  for (let s = 0; s < 6; s++) {
    const stepX = outSign * (0.5 + s * 1.75);
    const stepY = 5.2 + s * 2.1;
    const stepShiftZ = alleyZ + Math.sin(s * 0.7 + variantIndex) * 0.22;

    const step = new THREE.Mesh(sharedGeos.smallBox, sharedMats.concreteStep);
    step.scale.set(1.85, 1.45, 1.35);
    step.position.set(stepX, stepY, stepShiftZ);
    if (s < 2) step.userData.occludableLowerTier = true;
    group.add(step);
  }

  // 2. 3 Elevated Ascending Tiers of Brazilian Favela Constructions ("deixe as favelas pouco mais pra cima pra ver melhor elas")
  const tiers = [
    { dist: 0.8, baseY: 6.2, zSlots: [-5.4, 0.0, 5.4], hScale: 1.06 },
    { dist: 4.8, baseY: 10.6, zSlots: [-5.5, 0.2, 5.3], hScale: 1.14 },
    { dist: 8.8, baseY: 15.0, zSlots: [-5.3, -0.2, 5.5], hScale: 1.2 },
  ];

  // Material único compartilhado por TODOS os módulos texturizados via Atlas 1024x1024 -> 1 draw call para todas as fachadas!
  const atlasFacadeMat = getSharedFavelaAtlasMat(maxAnisotropy);
  const getClusterRoofMat = (hex: string): THREE.MeshStandardMaterial => {
    let m = sharedFavelaClusterRoofMatCache.get(hex);
    if (!m) {
      m = getFavelaRoofMat(hex).clone();
      m.transparent = false;
      sharedFavelaClusterRoofMatCache.set(hex, m);
    }
    return m;
  };

  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const tier = tiers[tIdx];
    const isUpperTier = tIdx === 2;

    // Base arquitetônica em alvenaria de tijolinho colorido e vegetação tropical (substituindo paredes cinzas lisas!)
    const basePal = FAVELA_PALETTES[(variantIndex + tIdx * 2) % FAVELA_PALETTES.length];
    const clusterTexStyle = (variantIndex + tIdx) % 2;
    const retWallGeo = getFavelaAtlasBoxGeo(basePal.wall, true, clusterTexStyle, true);

    const retWall = new THREE.Mesh(retWallGeo, atlasFacadeMat);
    retWall.scale.set(3.5, 4.8, 15.2);
    retWall.position.set(outSign * tier.dist, tier.baseY - 2.4, 0);
    if (tIdx === 0) retWall.userData.occludableLowerTier = true;
    group.add(retWall);

    // Moldura superior creme/terracota do patamar + arbustos tropicais verdes na base
    const ledgeTrimMat = getClusterRoofMat(basePal.trim);
    const ledgeCap = new THREE.Mesh(sharedGeos.smallBox, ledgeTrimMat);
    ledgeCap.scale.set(3.9, 0.34, 15.5);
    ledgeCap.position.set(outSign * tier.dist, tier.baseY - 0.08, 0);
    group.add(ledgeCap);

    for (let sIdx = 0; sIdx < tier.zSlots.length; sIdx++) {
      const seed = variantIndex * 19 + tIdx * 11 + sIdx * 5;
      const facadeStyle = (tIdx + sIdx) % 2;
      const archetype = isUpperTier ? seed % 2 : seed % 4;
      const pal = FAVELA_PALETTES[seed % FAVELA_PALETTES.length];
      const palUpper = FAVELA_PALETTES[(seed + 3) % FAVELA_PALETTES.length];

      const zPos = tier.zSlots[sIdx] + ((seed % 5) - 2) * 0.18;
      const xPos = outSign * (tier.dist + ((seed % 3) - 1) * 0.35);
      const baseH = tier.baseY + ((seed % 3) - 1) * 0.32;

      const w = 3.3 + (seed % 3) * 0.45;
      const d = 3.2 + ((seed + 2) % 3) * 0.42;
      const h = (3.5 + (seed % 3) * 0.65) * tier.hScale;

      const houseBoxGeo = getFavelaAtlasBoxGeo(pal.wall, pal.brick, facadeStyle, false);
      const roofMat = getClusterRoofMat(pal.roof);

      const houseUnit = new THREE.Group();
      houseUnit.position.set(xPos, baseH, zPos);
      houseUnit.rotation.y = ((seed % 7) - 3) * 0.035;
      if (tIdx === 0) houseUnit.userData.occludableLowerTier = true;

      if (isUpperTier) {
        // Ultra-Optimized Upper Tier Favela House
        const mainBox = new THREE.Mesh(houseBoxGeo, atlasFacadeMat);
        mainBox.scale.set(w, h, d);
        mainBox.position.set(0, h * 0.5, 0);
        mainBox.userData.hasCartoonOutline = true; // Skip extra outline mesh on upper tier for polygon optimization
        houseUnit.add(mainBox);

        const roofSlab = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        roofSlab.scale.set(w * 1.15, 0.26, d * 1.15);
        roofSlab.position.set(0, h + 0.14, 0);
        roofSlab.rotation.z = faceSign * 0.14;
        roofSlab.userData.hasCartoonOutline = true;
        houseUnit.add(roofSlab);
      } else if (archetype === 0) {
        // ARCHETYPE 0: Cantilevered "Puxadinho" Sobrado
        const lowerH = h * 0.52;
        const upperH = h * 0.54;
        const lowerBox = new THREE.Mesh(houseBoxGeo, atlasFacadeMat);
        lowerBox.scale.set(w * 0.88, lowerH, d * 0.88);
        lowerBox.position.set(0, lowerH * 0.5, 0);
        houseUnit.add(lowerBox);

        const upperBoxGeo = getFavelaAtlasBoxGeo(
          palUpper.wall,
          palUpper.brick,
          facadeStyle,
          false,
        );
        const upperBox = new THREE.Mesh(upperBoxGeo, atlasFacadeMat);
        upperBox.scale.set(w * 1.08, upperH, d * 1.08);
        upperBox.position.set(faceSign * 0.32, lowerH + upperH * 0.5, 0.18);
        houseUnit.add(upperBox);

        const totalH = lowerH + upperH;
        const roofSlab = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        roofSlab.scale.set(w * 1.2, 0.28, d * 1.2);
        roofSlab.position.set(faceSign * 0.32, totalH + 0.16, 0.18);
        roofSlab.rotation.z = faceSign * 0.15;
        houseUnit.add(roofSlab);

        const tank = buildCartoonWaterTank(0.86, false);
        tank.position.set(-faceSign * 0.42, totalH + 0.22, -0.3);
        houseUnit.add(tank);
      } else if (archetype === 1) {
        // ARCHETYPE 1: L-Shaped House + Rooftop Turret Room + Water Tank
        const mainBox = new THREE.Mesh(houseBoxGeo, atlasFacadeMat);
        mainBox.scale.set(w, h, d);
        mainBox.position.set(0, h * 0.5, 0);
        houseUnit.add(mainBox);

        const turretBoxGeo = getFavelaAtlasBoxGeo(palUpper.wall, false, facadeStyle, false);

        const tw = w * 0.56;
        const td = d * 0.56;
        const th = 2.1;
        const turret = new THREE.Mesh(turretBoxGeo, atlasFacadeMat);
        turret.scale.set(tw, th, td);
        turret.position.set(-faceSign * 0.38, h + th * 0.5, 0.35);
        houseUnit.add(turret);

        const turretRoof = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        turretRoof.scale.set(tw + 0.35, 0.22, td + 0.35);
        turretRoof.position.set(-faceSign * 0.38, h + th + 0.12, 0.35);
        turretRoof.rotation.z = faceSign * 0.12;
        houseUnit.add(turretRoof);

        const tank = buildCartoonWaterTank(0.84, false);
        tank.position.set(-faceSign * 0.38, h + th + 0.22, 0.35);
        houseUnit.add(tank);
      } else if (archetype === 2) {
        // ARCHETYPE 2: Covered Terraço with Zinc Roof & Clothesline
        const mainBox = new THREE.Mesh(houseBoxGeo, atlasFacadeMat);
        mainBox.scale.set(w, h * 0.88, d);
        mainBox.position.set(0, h * 0.44, 0);
        houseUnit.add(mainBox);

        const roofY = h * 0.88;
        const canopyH = 1.55;
        for (const cx of [-w * 0.38, w * 0.38]) {
          const col = new THREE.Mesh(sharedGeos.smallBox, sharedMats.rawConcretePillar);
          col.scale.set(0.18, canopyH, 0.18);
          col.position.set(cx, roofY + canopyH * 0.5, 0);
          houseUnit.add(col);
        }

        const canopyRoof = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        canopyRoof.scale.set(w + 0.55, 0.22, d + 0.55);
        canopyRoof.position.set(0, roofY + canopyH + 0.1, 0);
        canopyRoof.rotation.z = faceSign * 0.14;
        houseUnit.add(canopyRoof);

        const varal = buildFavelaClothesline(d * 0.72, seed);
        varal.position.set(faceSign * (w * 0.25), roofY + canopyH * 0.75, 0);
        houseUnit.add(varal);
      } else {
        // ARCHETYPE 3: Stepped Twin-Volume Casinha with Blue Awning
        const h1 = h * 0.92;
        const h2 = h * 1.12;

        const vol1 = new THREE.Mesh(houseBoxGeo, atlasFacadeMat);
        vol1.scale.set(w * 0.95, h1, d * 0.58);
        vol1.position.set(faceSign * 0.18, h1 * 0.5, -d * 0.22);
        houseUnit.add(vol1);

        const box2Geo = getFavelaAtlasBoxGeo(
          palUpper.wall,
          palUpper.brick,
          facadeStyle,
          false,
        );
        const vol2 = new THREE.Mesh(box2Geo, atlasFacadeMat);
        vol2.scale.set(w * 0.92, h2, d * 0.58);
        vol2.position.set(-faceSign * 0.15, h2 * 0.5, d * 0.24);
        houseUnit.add(vol2);

        const r1 = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        r1.scale.set(w * 1.08, 0.24, d * 0.68);
        r1.position.set(faceSign * 0.18, h1 + 0.14, -d * 0.22);
        r1.rotation.z = faceSign * 0.18;
        houseUnit.add(r1);

        const r2 = new THREE.Mesh(sharedGeos.smallBox, roofMat);
        r2.scale.set(w * 1.06, 0.24, d * 0.68);
        r2.position.set(-faceSign * 0.15, h2 + 0.14, d * 0.24);
        r2.rotation.z = -faceSign * 0.14;
        houseUnit.add(r2);

        const ant = buildRooftopAntennaOrDish(seed + 1);
        ant.position.set(-faceSign * 0.15, h2 + 0.24, d * 0.24);
        houseUnit.add(ant);
      }

      group.add(houseUnit);
    }
  }

  // Apply Thin Black Cartoon Outlines to lower & middle favela houses (upper tier skips outlines for lighter rendering)
  addCartoonOutlinesToGroup(group);
  applyWorldCurvatureToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: false });
  // Otimização Casca Frontal: remove faces de fundo (voltadas para fora da pista) e base inferior das favelas
  stripHiddenCorridorFacesFromGroup(group, [
    [side === 'left' ? -1 : 1, 0, 0],
    [0, -1, 0],
  ]);
  return group;
}

/**
 * Builds the Urban Horizon Skyline with an Organic City-vs-Nature Visual Division:
 * ("3. Criar uma divisão visual entre os dois lados do cenário:
 *   - Um lado com prédios urbanos (lado direito / centro-direito).
 *   - Outro lado com montanhas verdes, árvores e vegetação (lado esquerdo).
 *   - Fazer a transição entre cidade e natureza de maneira orgânica.")
 */
export function buildHorizonCitySkyline(maxAnisotropy = 4): {
  group: THREE.Group;
  update: (elapsed: number, playerX: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Dynamic_Horizon_City_Skyline';

  // Item 10: Posiciona os 4 prédios cariocas cartoon um pouco mais ao fundo (z = -124 .. -136),
  // com alturas, larguras e ângulos variados, integrados naturalmente à frente das montanhas (z = -148)!
  const towerSpecs = [
    { x: -8.5, z: -128, baseY: 7.2, variant: 1, scale: 0.92, hMult: 0.96, rotY: 0.12 }, // Azul "PIZZARIA"
    { x: 5.2, z: -124, baseY: 7.4, variant: 0, scale: 0.96, hMult: 1.02, rotY: -0.08 }, // Amarelo Solar "BAR" + Bandeira do Brasil
    { x: 19.8, z: -126, baseY: 7.8, variant: 2, scale: 0.95, hMult: 1.0, rotY: -0.14 }, // Bege Art Déco "RIO" + Cristo
    { x: 33.8, z: -130, baseY: 8.2, variant: 3, scale: 0.94, hMult: 0.95, rotY: -0.18 }, // Verde & Coral "LANCHONETE" + Varal
    { x: 47.0, z: -135, baseY: 8.5, variant: 1, scale: 0.88, hMult: 0.9, rotY: -0.22 },
  ];

  for (let i = 0; i < towerSpecs.length; i++) {
    const spec = towerSpecs[i];
    const side: 'left' | 'right' = spec.x < 0 ? 'left' : 'right';
    const bldg = buildRioSkylineBuilding(spec.variant, side, maxAnisotropy);
    bldg.scale.set(spec.scale, spec.scale * spec.hMult, spec.scale);
    bldg.position.set(spec.x, spec.baseY, spec.z);
    bldg.rotation.y = spec.rotY;
    group.add(bldg);
  }

  applyWorldCurvatureToGroup(group, {
    minFog: 0.08,
    maxFog: 0.38,
    clearHeightY: 36.0,
  });
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: false });
  // Prédios distantes ficam sempre à frente no horizonte: remove traseira (-Z) e base (-Y)
  stripHiddenCorridorFacesFromGroup(group, [
    [0, 0, -1],
    [0, -1, 0],
  ]);

  const simplifyHorizonSkyline = () => {
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.InstancedMesh) return;
      if (!obj.geometry) return;
      const decimated = simplifyStaticGeometry(obj.geometry, {
        targetRatio: 0.36,
        minTriangles: 900,
        maxError: 0.025,
        lockBorder: false,
        permissive: true,
      });
      if (decimated !== obj.geometry) {
        obj.geometry.dispose();
        obj.geometry = decimated;
      }
    });
  };
  if (isMeshSimplifierReady()) {
    simplifyHorizonSkyline();
  } else {
    void initMeshSimplifier().then((ready) => {
      if (ready) simplifyHorizonSkyline();
    });
  }

  return {
    group,
    update: (_elapsed: number, _playerX: number) => {
      // Keep horizon buildings anchored in world space so they never float or slide when camera sways!
    },
  };
}

/**
 * Builds an Animated Tropical Brazilian Bird ("Arara-Azul", "Arara-Canindé", or "Papagaio")
 * with articulated Left and Right Wing pivots for live flapping across the sky!
 */
export interface BirdRig {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
}

export function buildTropicalBird(
  species: 'arara_azul' | 'arara_caninde' | 'papagaio',
): BirdRig {
  const root = new THREE.Group();

  const bodyMat =
    species === 'arara_azul'
      ? sharedMats.araraBlue
      : species === 'arara_caninde'
        ? sharedMats.brazilYellow
        : sharedMats.papagaioGreen;

  const wingMat =
    species === 'arara_azul'
      ? sharedMats.araraBlue
      : species === 'arara_caninde'
        ? sharedMats.araraCyan
        : sharedMats.papagaioGreen;

  const accentMat =
    species === 'arara_azul'
      ? sharedMats.brazilYellow
      : species === 'arara_caninde'
        ? sharedMats.araraBlue
        : sharedMats.birdRed;

  const body = new THREE.Mesh(sharedGeos.sphere, bodyMat);
  body.scale.set(0.28, 0.24, 0.65);
  root.add(body);

  const head = new THREE.Mesh(
    sharedGeos.sphere,
    species === 'papagaio' ? sharedMats.brazilYellow : bodyMat,
  );
  head.scale.set(0.22, 0.22, 0.24);
  head.position.set(0, 0.12, -0.55);
  root.add(head);

  const beak = new THREE.Mesh(sharedGeos.cone, sharedMats.darkMetal);
  beak.scale.set(0.11, 0.26, 0.12);
  beak.rotation.x = -Math.PI * 0.62;
  beak.position.set(0, 0.08, -0.78);
  root.add(beak);

  const tailLen = species === 'papagaio' ? 0.55 : 1.35;
  const tail = new THREE.Mesh(sharedGeos.unitBox, wingMat);
  tail.scale.set(0.18, 0.05, tailLen);
  tail.position.set(0, 0.02, 0.45 + tailLen * 0.45);
  root.add(tail);

  const tailTip = new THREE.Mesh(sharedGeos.unitBox, accentMat);
  tailTip.scale.set(0.12, 0.06, tailLen * 0.6);
  tailTip.position.set(0, 0.03, 0.55 + tailLen * 0.6);
  root.add(tailTip);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.2, 0.06, -0.05);
  const lwMain = new THREE.Mesh(sharedGeos.unitBox, wingMat);
  lwMain.scale.set(0.95, 0.05, 0.42);
  lwMain.position.set(-0.46, 0, 0);
  const lwTip = new THREE.Mesh(sharedGeos.unitBox, accentMat);
  lwTip.scale.set(0.45, 0.055, 0.28);
  lwTip.position.set(-0.88, 0, 0.05);
  leftWing.add(lwMain, lwTip);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.2, 0.06, -0.05);
  const rwMain = new THREE.Mesh(sharedGeos.unitBox, wingMat);
  rwMain.scale.set(0.95, 0.05, 0.42);
  rwMain.position.set(0.46, 0, 0);
  const rwTip = new THREE.Mesh(sharedGeos.unitBox, accentMat);
  rwTip.scale.set(0.45, 0.055, 0.28);
  rwTip.position.set(0.88, 0, 0.05);
  rightWing.add(rwMain, rwTip);
  root.add(rightWing);

  return { root, leftWing, rightWing };
}

/**
 * Builds physical 3D Road Motion Markers ("Tachões Refletivos / Olhos-de-Gato na Pista")
 * that physically rush toward the camera when the player is running (zero curb overlap to prevent Z-fighting!).
 */
export function buildStreetMotionRow(): THREE.Group {
  const row = new THREE.Group();

  // 2 glowing yellow cat's-eye reflector studs between the 3 wider lanes (x = ±1.62)
  for (const lx of [-1.62, 1.62]) {
    const studBase = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    studBase.scale.set(0.18, 0.04, 0.22);
    studBase.position.set(lx, 0.022, 0);
    row.add(studBase);

    const studReflector = new THREE.Mesh(sharedGeos.unitBox, sharedMats.lampGlow);
    studReflector.scale.set(0.12, 0.05, 0.12);
    studReflector.position.set(lx, 0.035, 0);
    row.add(studReflector);
  }

  applyWorldCurvatureToGroup(row);
  mergeStaticMeshesInGroup(row, { preserveLodBuckets: false });
  return row;
}

/**
 * Builds the 3rd-person Stylized Brazilian Runner Character (8 distinct parts + contact shadow)
 */
export interface RunnerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  headGroup: THREE.Group;
}

export function buildStylizedRunner(): RunnerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shadow = new THREE.Mesh(sharedGeos.contactShadow, sharedMats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.68, 0.68, 1);
  shadow.position.set(0, 0.02, 0);
  root.add(shadow);

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    metalness: 0.05,
  });
  const trimGreenMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.55,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.6,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc68642,
    roughness: 0.65,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.5,
  });

  const torso = new THREE.Mesh(sharedGeos.unitBox, jerseyMat);
  torso.scale.set(0.56, 0.68, 0.34);
  torso.position.set(0, 1.02, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const backpack = new THREE.Mesh(sharedGeos.unitBox, trimGreenMat);
  backpack.scale.set(0.42, 0.48, 0.22);
  backpack.position.set(0, 1.04, 0.24);
  bodyGroup.add(backpack);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  const head = new THREE.Mesh(sharedGeos.sphere, skinMat);
  head.scale.set(0.26, 0.28, 0.26);
  headGroup.add(head);

  const capCrown = new THREE.Mesh(sharedGeos.sphere, capMat);
  capCrown.scale.set(0.275, 0.2, 0.28);
  capCrown.position.set(0, 0.08, 0);
  headGroup.add(capCrown);

  const capVisor = new THREE.Mesh(sharedGeos.unitBox, capMat);
  capVisor.scale.set(0.28, 0.05, 0.24);
  capVisor.position.set(0, 0.06, 0.22);
  headGroup.add(capVisor);

  bodyGroup.add(headGroup);

  const leftLeg = new THREE.Mesh(sharedGeos.unitBox, shortsMat);
  leftLeg.scale.set(0.21, 0.64, 0.22);
  leftLeg.position.set(-0.15, 0.38, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(sharedGeos.unitBox, shortsMat);
  rightLeg.scale.set(0.21, 0.64, 0.22);
  rightLeg.position.set(0.15, 0.38, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const leftArm = new THREE.Mesh(sharedGeos.unitBox, skinMat);
  leftArm.scale.set(0.16, 0.56, 0.16);
  leftArm.position.set(-0.38, 1.0, 0);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(sharedGeos.unitBox, skinMat);
  rightArm.scale.set(0.16, 0.56, 0.16);
  rightArm.position.set(0.38, 1.0, 0);
  bodyGroup.add(rightArm);

  addCartoonOutlinesToGroup(bodyGroup);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
  };
}

export function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(sharedGeos.cylinder, sharedMats.coinGold);
  disc.scale.set(0.36, 0.09, 0.36);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, 0.75, 0);
  g.add(disc);

  const shadow = new THREE.Mesh(sharedGeos.contactShadow, sharedMats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.32, 0.32, 1);
  shadow.position.set(0, 0.015, 0);
  g.add(shadow);
  addCartoonOutlinesToGroup(g);
  applyWorldCurvatureToGroup(g);
  return g;
}

/**
 * Domo de Céu Dinâmico 360° que transiciona suavemente entre Dia Tropical, Pôr do Sol Cinematográfico
 * e Noite Estrelada — mantendo as nuvens pinceladas suaves iluminadas pelo luar e pela Aurora Boreal!
 */
export function createDynamicSkyDomeMaterial(
  dayTex: THREE.Texture,
  sunsetTex: THREE.Texture
): {
  material: THREE.ShaderMaterial;
  setCycleWeights: (sunsetMix: number, nightMix: number, elapsed?: number) => void;
} {
  const uniforms = {
    uDayTex: { value: dayTex },
    uSunsetTex: { value: sunsetTex },
    uSunsetMix: { value: 0.0 },
    uNightMix: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vDir;
      void main() {
        vUv = uv;
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uDayTex;
      uniform sampler2D uSunsetTex;
      uniform float uSunsetMix;
      uniform float uNightMix;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vDir;

      void main() {
        vec2 skyUv = vec2(fract(vUv.x + uTime * 0.0016), vUv.y);
        vec3 dayCol = texture2D(uDayTex, skyUv).rgb;
        vec3 sunsetCol = texture2D(uSunsetTex, skyUv).rgb;
        vec3 baseSky = mix(dayCol, sunsetCol, clamp(uSunsetMix, 0.0, 1.0));

        // Gradiente de céu noturno profundo cinematográfico (horizonte índigo -> zênite meia-noite)
        float h = clamp(vDir.y * 1.35 + 0.12, 0.0, 1.0);
        vec3 nightHorizon = vec3(0.062, 0.112, 0.240);
        vec3 nightMid     = vec3(0.028, 0.055, 0.152);
        vec3 nightZenith  = vec3(0.010, 0.020, 0.072);
        vec3 nightSky = mix(nightHorizon, nightMid, smoothstep(0.0, 0.42, h));
        nightSky = mix(nightSky, nightZenith, smoothstep(0.38, 0.92, h));

        // Brilho atmosférico sutil da Aurora Boreal no alto da noite
        float auroraGlow = smoothstep(0.14, 0.52, h) * smoothstep(0.95, 0.42, h);
        nightSky += vec3(0.016, 0.078, 0.092) * auroraGlow;

        // Preserva as Nuvens Pinceladas Suaves também à noite (banhadas por luar prateado e reflexo boreal!)
        float brushCloudMask = smoothstep(0.34, 0.90, dayCol.r)
                             * smoothstep(0.01, 0.24, h)
                             * smoothstep(0.84, 0.34, h);
        vec3 moonlitBrushCloud = mix(
          vec3(0.13, 0.22, 0.38),
          vec3(0.24, 0.38, 0.56) + vec3(0.05, 0.16, 0.18) * auroraGlow,
          smoothstep(0.50, 0.95, dayCol.g)
        );
        nightSky = mix(nightSky, moonlitBrushCloud, brushCloudMask * 0.68);

        vec3 finalCol = mix(baseSky, nightSky, clamp(uNightMix, 0.0, 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  return {
    material,
    setCycleWeights: (sunsetMix: number, nightMix: number, elapsed = 0) => {
      uniforms.uSunsetMix.value = THREE.MathUtils.clamp(sunsetMix, 0, 1);
      uniforms.uNightMix.value = THREE.MathUtils.clamp(nightMix, 0, 1);
      uniforms.uTime.value = elapsed;
    },
  };
}

/**
 * Constrói o Céu Noturno Cinematográfico:
 * 1. Campo de 340 estrelas cintilantes (`THREE.Points`, 1 draw call).
 * 2. Lua cheia/crescente cartoon iluminada subindo no horizonte oposto ao sol.
 * 3. Cortinas ondulantes de AURORA BOREAL (verde-esmeralda, ciano, violeta e magenta) em GLSL!
 */
export function buildNightSkyStarsAndAurora(): {
  group: THREE.Group;
  update: (elapsed: number, nightOpacity: number, qualityMultiplier?: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Cinematic_Night_Stars_Moon_Aurora';
  group.visible = false;

  // 1. Campo de Estrelas Cintilantes (1 único draw call)
  const STAR_COUNT = 340;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starPhases = new Float32Array(STAR_COUNT);
  const starSizes = new Float32Array(STAR_COUNT);

  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#e0f2fe'),
    new THREE.Color('#fef08a'),
    new THREE.Color('#c4b5fd'),
    new THREE.Color('#99f6e4'),
  ];

  for (let i = 0; i < STAR_COUNT; i++) {
    // Distribui no hemisfério frontal/superior visível da câmera
    const theta = (Math.random() - 0.5) * Math.PI * 1.25; // ângulo horizontal amplo
    const elev = 0.14 + Math.random() * 0.78; // sempre acima do horizonte
    const radius = 195 + Math.random() * 25;

    const sx = Math.sin(theta) * Math.cos(elev) * radius;
    const sy = Math.sin(elev) * radius + 12.0;
    const sz = -Math.cos(theta) * Math.cos(elev) * radius - 18.0;

    starPositions[i * 3 + 0] = sx;
    starPositions[i * 3 + 1] = sy;
    starPositions[i * 3 + 2] = sz;

    const c = starPalette[i % starPalette.length];
    starColors[i * 3 + 0] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;

    starPhases[i] = Math.random() * Math.PI * 2;
    starSizes[i] = 2.2 + Math.pow(Math.random(), 2.2) * 4.6;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

  const sharedNightUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uQuality: { value: 1.0 },
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: sharedNightUniforms,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      uniform float uOpacity;
      attribute float aPhase;
      attribute float aSize;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = color;
        vTwinkle = 0.52 + 0.48 * sin(uTime * (2.1 + mod(aPhase, 2.3)) + aPhase * 3.0);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (0.75 + 0.45 * vTwinkle) * (220.0 / max(40.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        // Brilho estelar suave com pequeno reflexo em cruz
        float core = exp(-r * r * 7.5);
        float crossFlare = exp(-abs(p.x) * 12.0) * exp(-abs(p.y) * 2.6)
                         + exp(-abs(p.y) * 12.0) * exp(-abs(p.x) * 2.6);
        float alpha = clamp(core + crossFlare * 0.35, 0.0, 1.0) * vTwinkle * uOpacity;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  group.add(starPoints);

  // 2. Lua Luminosa Cinematográfica no alto direito do céu noturno
  const moonMat = new THREE.ShaderMaterial({
    uniforms: sharedNightUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float disc = smoothstep(0.24, 0.215, r);
        // Sutil textura de crateras cartoon na superfície lunar
        float crater1 = smoothstep(0.08, 0.04, length(vUv - vec2(-0.06, 0.05))) * 0.14;
        float crater2 = smoothstep(0.06, 0.03, length(vUv - vec2(0.07, -0.04))) * 0.12;
        float halo = smoothstep(1.0, 0.20, r) * 0.38 + smoothstep(0.52, 0.21, r) * 0.42;
        vec3 moonCore = vec3(0.96, 0.99, 1.0) - vec3(crater1 + crater2);
        vec3 haloCol = vec3(0.45, 0.82, 0.98);
        vec3 col = mix(haloCol, moonCore, disc);
        float alpha = clamp(disc + halo, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const moonQuad = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), moonMat);
  moonQuad.position.set(36.0, 74.0, -180.0);
  group.add(moonQuad);

  // 3. Cortinas Etéreas, Suaves e Fluidas de AURORA BOREAL Cinematográfica (3 véus de luz no céu!)
  const createCurvedAuroraRibbonGeo = (
    width: number,
    height: number,
    arcDepth: number,
    waveFreq: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(width, height, 96, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = x / (width * 0.5); // -1 .. +1
      const v = y / height + 0.5; // 0 (base) .. 1 (topo)
      // Curva orgânica suave abraçando a abóbada celeste + inclinação magnética natural no topo
      const zCurve = -Math.cos(u * 1.28) * arcDepth + Math.sin(u * waveFreq) * 8.2 + v * -15.0;
      const yArch = Math.cos(u * 1.05) * 7.5 + Math.sin(u * 2.15) * 3.0;
      pos.setXYZ(i, x, y + yArch, zCurve);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const auroraMat = new THREE.ShaderMaterial({
    uniforms: sharedNightUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Movimento de seda calmo, fluido e hipnótico no vento solar
        float sway = sin(uv.x * 6.5 + uTime * 0.22) * 4.2
                   + cos(uv.x * 12.0 - uTime * 0.15) * 2.1;
        p.z += sway * (0.25 + 0.75 * uv.y);
        p.y += sin(uv.x * 4.8 - uTime * 0.18) * 1.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uQuality;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.005) discard;

        // Desbotamento lateral ultra-suave em sino (zero bordas retas!)
        float horizBell = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.35);

        // Dobra orgânica serena na base luminosa da cortina boreal
        float baseFold = sin(vUv.x * 9.5 + uTime * 0.24) * 0.048
                       + cos(vUv.x * 17.5 - uTime * 0.17) * 0.025
                       + sin(vUv.x * 4.2 + uTime * 0.11) * 0.032;
        float yShifted = clamp(vUv.y + baseFold, 0.0, 1.0);

        // Perfil vertical aveludado: base brilhante suave que se dissolve em plumas altas no céu
        float softBottom = smoothstep(0.02, 0.28, yShifted);
        float softTopPlume = pow(max(0.0, 1.0 - smoothstep(0.14, 0.99, yShifted)), 1.85);
        float verticalVeil = softBottom * softTopPlume;

        // Raios magnéticos verticais sedosos e agradáveis (sem listras duras)
        float drift1 = sin(vUv.x * 6.0 + uTime * 0.19) * 2.4;
        float drift2 = cos(vUv.x * 9.0 - uTime * 0.14) * 1.8;
        float rayA = sin(vUv.x * 32.0 + drift1 - uTime * 0.34) * 0.5 + 0.5;
        float rayB = sin(vUv.x * 54.0 - drift2 + uTime * 0.26) * 0.5 + 0.5;
        float rayC = sin(vUv.x * 19.0 + uTime * 0.15) * 0.5 + 0.5;
        float silkyRays = mix(
          0.56,
          1.14,
          smoothstep(0.15, 0.92, rayA) * 0.45 +
          smoothstep(0.20, 0.95, rayB) * 0.30 +
          rayC * 0.25
        );

        // Paleta Cinematográfica Suave (igual à referência real):
        // Verde-Esmeralda luminoso na base -> Turquesa/Ciano no meio -> Lavanda/Violeta e Rosa suave nas pontas altas!
        vec3 emeraldBase   = vec3(0.16, 0.94, 0.56);
        vec3 aquaTurquoise = vec3(0.14, 0.84, 0.86);
        vec3 softViolet    = vec3(0.60, 0.34, 0.90);
        vec3 roseAurora    = vec3(0.86, 0.34, 0.70);

        float hueFlow = sin(vUv.x * 4.5 - uTime * 0.14) * 0.5 + 0.5;
        vec3 lowerCurtain = mix(emeraldBase, aquaTurquoise, hueFlow * 0.42);
        vec3 midCurtain   = mix(lowerCurtain, aquaTurquoise, smoothstep(0.16, 0.48, yShifted));
        vec3 upperPlume   = mix(softViolet, roseAurora, hueFlow * 0.55);
        vec3 auroraCol    = mix(midCurtain, upperPlume, smoothstep(0.36, 0.84, yShifted));

        float alpha = verticalVeil * silkyRays * horizBell * (0.52 + 0.20 * uQuality) * uOpacity;
        gl_FragColor = vec4(auroraCol * alpha, alpha);
      }
    `,
  });

  const ribbonPrimary = new THREE.Mesh(createCurvedAuroraRibbonGeo(270, 52, 26, 2.8), auroraMat);
  ribbonPrimary.position.set(0, 72.0, -150.0);
  ribbonPrimary.frustumCulled = false;
  group.add(ribbonPrimary);

  const ribbonSecondary = new THREE.Mesh(createCurvedAuroraRibbonGeo(235, 44, 20, 3.6), auroraMat);
  ribbonSecondary.position.set(-18, 86.0, -168.0);
  ribbonSecondary.rotation.z = 0.045;
  ribbonSecondary.frustumCulled = false;
  group.add(ribbonSecondary);

  const ribbonTertiary = new THREE.Mesh(createCurvedAuroraRibbonGeo(210, 40, 18, 2.3), auroraMat);
  ribbonTertiary.position.set(22, 81.0, -162.0);
  ribbonTertiary.rotation.z = -0.04;
  ribbonTertiary.frustumCulled = false;
  group.add(ribbonTertiary);

  return {
    group,
    update: (elapsed: number, nightOpacity: number, qualityMultiplier = 1.0) => {
      const op = THREE.MathUtils.clamp(nightOpacity, 0, 1);
      group.visible = op > 0.01;
      if (!group.visible) return;

      sharedNightUniforms.uTime.value = elapsed;
      sharedNightUniforms.uOpacity.value = op;
      sharedNightUniforms.uQuality.value = qualityMultiplier;

      // A Lua sobe suavemente enquanto a noite se aprofunda
      moonQuad.position.y = 28.0 + op * 48.0;
      ribbonSecondary.visible = qualityMultiplier >= 0.4;
      ribbonTertiary.visible = qualityMultiplier >= 0.65;
    },
  };
}

/**
 * Denominações oficiais das notas brasileiras espalhadas pelo mapa:
 * - R$ 10: Vermelha rosada
 * - R$ 50: Meio alaranjada
 * - R$ 100: Azulada
 * - R$ 200: Bordô (Mais rara — aparece com maior frequência no modo Difícil!)
 */
export type CashDenomination = 10 | 50 | 100 | 200;

interface CashPaletteSpec {
  outerFill: string;
  innerFill: string;
  darkAccent: string;
  cornerText: string;
  strapBorder: string;
  strapBg: string;
  strapText: string;
  sideColorHex: number;
  glowColorHex: number;
}

const CASH_PALETTES: Record<CashDenomination, CashPaletteSpec> = {
  10: {
    outerFill: '#fda4af',
    innerFill: '#f43f5e',
    darkAccent: '#9f1239',
    cornerText: '#ffe4e6',
    strapBorder: '#e11d48',
    strapBg: '#fff1f2',
    strapText: '#881337',
    sideColorHex: 0xb5997d,
    glowColorHex: 0xe7d5c0,
  },
  50: {
    outerFill: '#fdba74',
    innerFill: '#f97316',
    darkAccent: '#9a3412',
    cornerText: '#ffedd5',
    strapBorder: '#ea580c',
    strapBg: '#fffbeb',
    strapText: '#7c2d12',
    sideColorHex: 0xd97706,
    glowColorHex: 0xfacc15,
  },
  100: {
    outerFill: '#7dd3fc',
    innerFill: '#0ea5e9',
    darkAccent: '#075985',
    cornerText: '#e0f2fe',
    strapBorder: '#0284c7',
    strapBg: '#f0f9ff',
    strapText: '#0c4a6e',
    sideColorHex: 0x94a3b8,
    glowColorHex: 0xe2e8f0,
  },
  200: {
    outerFill: '#e11d48',
    innerFill: '#881337',
    darkAccent: '#4c0519',
    cornerText: '#fef08a',
    strapBorder: '#eab308',
    strapBg: '#fef9c3',
    strapText: '#881337',
    sideColorHex: 0x9333ea,
    glowColorHex: 0xc084fc,
  },
};

const ossoCoinTexCache = new Map<CashDenomination, THREE.Texture>();
const sharedTextureLoader = new THREE.TextureLoader();

function getOssoCoinTexture(denomination: CashDenomination): THREE.Texture {
  const cached = ossoCoinTexCache.get(denomination);
  if (cached) return cached;
  const url = `/images/coins/coin_${denomination}.png`;
  const tex = sharedTextureLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  ossoCoinTexCache.set(denomination, tex);
  return tex;
}

const cashStackTexCache = new Map<CashDenomination, THREE.CanvasTexture>();

function getCartoonBrazilianCashTexture(denomination: CashDenomination): THREE.CanvasTexture {
  const cached = cashStackTexCache.get(denomination);
  if (cached) return cached;

  const p = CASH_PALETTES[denomination] || CASH_PALETTES[50];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  // Fundo externo da cédula na paleta brasileira correspondente
  ctx.fillStyle = p.outerFill;
  ctx.fillRect(0, 0, 256, 144);

  // Moldura interna escura cartoon
  ctx.strokeStyle = p.darkAccent;
  ctx.lineWidth = 9;
  ctx.strokeRect(14, 14, 228, 116);

  ctx.fillStyle = p.innerFill;
  ctx.fillRect(22, 22, 212, 100);

  // Detalhes circulares nos cantos e medalhão central
  ctx.fillStyle = p.darkAccent;
  for (const [cx, cy] of [
    [34, 34],
    [222, 34],
    [34, 110],
    [222, 110],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(58, 72, 12, 0, Math.PI * 2);
  ctx.arc(198, 72, 12, 0, Math.PI * 2);
  ctx.fill();

  // Medalhão central (com aro dourado especial na nota rara bordô de R$ 200!)
  ctx.beginPath();
  ctx.arc(128, 72, 32, 0, Math.PI * 2);
  ctx.fill();
  if (denomination === 200) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Valor nítido nos cantos da cédula
  ctx.fillStyle = p.cornerText;
  ctx.font = '900 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${denomination}`, 62, 38);
  ctx.fillText(`${denomination}`, 194, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cashStackTexCache.set(denomination, tex);
  return tex;
}

const cashStrapTexCache = new Map<CashDenomination, THREE.CanvasTexture>();

function getCartoonCashStrapTexture(denomination: CashDenomination): THREE.CanvasTexture {
  const cached = cashStrapTexCache.get(denomination);
  if (cached) return cached;

  const p = CASH_PALETTES[denomination] || CASH_PALETTES[50];
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = p.strapBorder;
  ctx.fillRect(0, 0, 128, 160);
  ctx.fillStyle = p.strapBg;
  ctx.fillRect(10, 0, 108, 160);

  ctx.fillStyle = p.strapText;
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 64);

  ctx.font = '900 24px sans-serif';
  ctx.fillText(`R$${denomination}`, 64, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cashStrapTexCache.set(denomination, tex);
  return tex;
}

interface CachedCashMatSet {
  billMaterials: THREE.Material[];
  strapMaterials: THREE.Material[];
  glowRingMat: THREE.MeshBasicMaterial;
}

const cashMatSetCache = new Map<CashDenomination, CachedCashMatSet>();
let sharedCashRingGeo: THREE.RingGeometry | null = null;

function getCashMatSet(denomination: CashDenomination): CachedCashMatSet {
  const cached = cashMatSetCache.get(denomination);
  if (cached) return cached;

  const p = CASH_PALETTES[denomination] || CASH_PALETTES[50];
  const sideMat = new THREE.MeshToonMaterial({ color: p.sideColorHex });
  const faceMat = new THREE.MeshToonMaterial({
    map: getCartoonBrazilianCashTexture(denomination),
    color: 0xffffff,
  });
  const strapTopMat = new THREE.MeshToonMaterial({
    map: getCartoonCashStrapTexture(denomination),
    color: 0xffffff,
  });
  const strapSideMat = new THREE.MeshToonMaterial({ color: p.strapBg });
  const glowRingMat = new THREE.MeshBasicMaterial({
    color: p.glowColorHex,
    transparent: true,
    opacity: denomination === 200 ? 0.56 : 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const set: CachedCashMatSet = {
    billMaterials: [sideMat, sideMat, faceMat, faceMat, sideMat, sideMat],
    strapMaterials: [strapSideMat, strapSideMat, strapTopMat, strapSideMat, strapSideMat, strapSideMat],
    glowRingMat,
  };
  cashMatSetCache.set(denomination, set);
  return set;
}

interface CachedCoinStackAssets {
  rimGeo: THREE.BufferGeometry;
  faceGeo: THREE.BufferGeometry;
  outlineGeo: THREE.BufferGeometry;
  rimMat: THREE.Material;
  faceMat: THREE.MeshToonMaterial;
  outlineMat: THREE.MeshBasicMaterial;
}

const coinStackAssetsCache = new Map<CashDenomination, CachedCoinStackAssets>();
let sharedCoinOutlineMat: THREE.MeshBasicMaterial | null = null;

function extractIndexedMaterialSubGeo(
  src: THREE.BufferGeometry,
  targetMatIndices: number[]
): THREE.BufferGeometry {
  const index = src.getIndex()!;
  const pos = src.attributes.position;
  const norm = src.attributes.normal;
  const uv = src.attributes.uv;
  const outPositions: number[] = [];
  const outNormals: number[] = [];
  const outUvs: number[] = [];
  for (const grp of src.groups) {
    if (!targetMatIndices.includes(grp.materialIndex ?? 0)) continue;
    for (let i = 0; i < grp.count; i++) {
      const vi = index.getX(grp.start + i);
      outPositions.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
      outNormals.push(norm.getX(vi), norm.getY(vi), norm.getZ(vi));
      outUvs.push(uv.getX(vi), uv.getY(vi));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(outNormals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(outUvs, 2));
  return g;
}

function getCoinStackAssets(denomination: CashDenomination): CachedCoinStackAssets {
  const cached = coinStackAssetsCache.get(denomination);
  if (cached) return cached;

  const matSet = getCashMatSet(denomination);
  const coinRadius = denomination === 200 ? 0.39 : 0.36;
  const coinThick = 0.082;
  const coinGeo = new THREE.CylinderGeometry(coinRadius, coinRadius, coinThick, 24);
  const rimSubGeo = extractIndexedMaterialSubGeo(coinGeo, [0]);
  const faceSubGeo = extractIndexedMaterialSubGeo(coinGeo, [1, 2]);
  const outlineCylGeo = new THREE.CylinderGeometry(
    coinRadius * 1.052,
    coinRadius * 1.052,
    coinThick * 1.15,
    24
  );

  const rimMat = matSet.billMaterials[0];
  const coinTex = getOssoCoinTexture(denomination);
  const faceMat = new THREE.MeshToonMaterial({
    map: coinTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.05,
  });
  if (!sharedCoinOutlineMat) {
    sharedCoinOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x180c05,
      side: THREE.BackSide,
    });
  }
  const outlineMat = sharedCoinOutlineMat;

  const tmpHolder = new THREE.Group();
  const addPair = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const front = new THREE.Mesh(geo, mat);
    front.rotation.x = Math.PI / 2;
    const back = new THREE.Mesh(geo, mat);
    back.rotation.x = Math.PI / 2;
    back.rotation.z = 0.24;
    back.position.set(0.13, -0.05, -0.09);
    back.scale.setScalar(0.86);
    tmpHolder.add(front, back);
  };

  addPair(rimSubGeo, rimMat);
  addPair(faceSubGeo, faceMat);
  addPair(outlineCylGeo, outlineMat);

  mergeStaticMeshesInGroup(tmpHolder, { preserveLodBuckets: false, bakeVertexColors: false });

  let rimGeo = rimSubGeo;
  let faceGeo = faceSubGeo;
  let outlineGeo = outlineCylGeo;
  for (const ch of tmpHolder.children) {
    if (!(ch instanceof THREE.Mesh)) continue;
    if (ch.material === rimMat) rimGeo = ch.geometry;
    else if (ch.material === faceMat) faceGeo = ch.geometry;
    else if (ch.material === outlineMat) outlineGeo = ch.geometry;
  }

  coinGeo.dispose();
  if (rimGeo !== rimSubGeo) rimSubGeo.dispose();
  if (faceGeo !== faceSubGeo) faceSubGeo.dispose();
  if (outlineGeo !== outlineCylGeo) outlineCylGeo.dispose();

  const built: CachedCoinStackAssets = {
    rimGeo,
    faceGeo,
    outlineGeo,
    rimMat,
    faceMat,
    outlineMat,
  };
  coinStackAssetsCache.set(denomination, built);
  return built;
}

/**
 * Constrói a Moeda 3D Cartoon de OssoCoin (10, 50, 100 e 200) com Bordas Pretas Leves:
 * - Em pé girando com o osso e a numeração nítidos nas faces
 * - Borda metálica cel-shaded cartoon e contorno preto leve
 * - Moedinha secundária inclinada atrás dando profundidade de colecionável arcade
 */
export function buildCartoonCashStackMesh(denomination: CashDenomination = 50): THREE.Group {
  const root = new THREE.Group();
  root.name = `CartoonOssoCoin_${denomination}`;

  const matSet = getCashMatSet(denomination);
  const assets = getCoinStackAssets(denomination);
  if (!sharedCashRingGeo) {
    sharedCashRingGeo = new THREE.RingGeometry(0.32, 0.58, 20);
  }

  const shadow = new THREE.Mesh(sharedGeos.contactShadow, sharedMats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.64, 0.64, 1);
  shadow.position.set(0, 0.018, 0);
  root.add(shadow);

  const glowRing = new THREE.Mesh(sharedCashRingGeo, matSet.glowRingMat);
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.set(0, 0.026, 0);
  glowRing.userData.noCartoonOutline = true;
  root.add(glowRing);

  const holder = new THREE.Group();
  holder.name = 'CashVisualSpinHolder';
  holder.position.set(0, 0.52, 0);

  const rimMesh = new THREE.Mesh(assets.rimGeo, assets.rimMat);
  const faceMesh = new THREE.Mesh(assets.faceGeo, assets.faceMat);
  const outlineMesh = new THREE.Mesh(assets.outlineGeo, assets.outlineMat);
  holder.add(rimMesh, faceMesh, outlineMesh);

  root.add(holder);
  applyWorldCurvatureToGroup(root);
  return root;
}

export interface CoinInstancingDenomAssets {
  denomination: CashDenomination;
  rimGeo: THREE.BufferGeometry;
  faceGeo: THREE.BufferGeometry;
  rimMat: THREE.Material;
  faceMat: THREE.MeshToonMaterial;
  glowRingMat: THREE.MeshBasicMaterial;
}

export function getSharedCoinInstancingAssets(): {
  shadowGeo: THREE.BufferGeometry;
  shadowMat: THREE.Material;
  glowRingGeo: THREE.RingGeometry;
  outlineGeo: THREE.BufferGeometry;
  outlineMat: THREE.MeshBasicMaterial;
  byDenom: Record<CashDenomination, CoinInstancingDenomAssets>;
} {
  if (!sharedCashRingGeo) {
    sharedCashRingGeo = new THREE.RingGeometry(0.32, 0.58, 20);
  }
  applyWorldCurvatureToMaterial(sharedMats.contactShadow);

  const denoms: CashDenomination[] = [10, 50, 100, 200];
  const byDenom = {} as Record<CashDenomination, CoinInstancingDenomAssets>;
  for (const denom of denoms) {
    const matSet = getCashMatSet(denom);
    const assets = getCoinStackAssets(denom);
    applyWorldCurvatureToMaterial(assets.rimMat);
    applyWorldCurvatureToMaterial(assets.faceMat);
    applyWorldCurvatureToMaterial(assets.outlineMat);
    applyWorldCurvatureToMaterial(matSet.glowRingMat);
    byDenom[denom] = {
      denomination: denom,
      rimGeo: assets.rimGeo,
      faceGeo: assets.faceGeo,
      rimMat: assets.rimMat,
      faceMat: assets.faceMat,
      glowRingMat: matSet.glowRingMat,
    };
  }
  const baseAssets = getCoinStackAssets(10);
  return {
    shadowGeo: sharedGeos.contactShadow,
    shadowMat: sharedMats.contactShadow,
    glowRingGeo: sharedCashRingGeo,
    outlineGeo: baseAssets.outlineGeo,
    outlineMat: baseAssets.outlineMat,
    byDenom,
  };
}

/**
 * Geometria 3D Unificada de Nuvem de Fumaça Cartoon com Contorno Preto Embutido (1 Único Draw Call via InstancedMesh!):
 * Combina 3 lóbulos esféricos macios (cor de vértice clara cel-shaded) + casca externa inflada com normais/faces invertidas
 * (cor de vértice grafite/preta cartoon), permitindo desenhar dezenas de nuvens de fumaça cartoon no escapamento com ZERO custo extra!
 */
export function createCartoonSmokePuffGeometry(): THREE.BufferGeometry {
  const lobes = [
    { r: 0.095, x: 0.0, y: 0.0, z: 0.0 },
    { r: 0.072, x: 0.055, y: 0.032, z: -0.025 },
    { r: 0.068, x: -0.052, y: -0.018, z: 0.028 },
  ];

  const baseSpheres = lobes.map((l) => {
    const g = new THREE.IcosahedronGeometry(l.r, 1);
    g.translate(l.x, l.y, l.z);
    return g;
  });

  let singleVerts = 0;
  let singleIndices = 0;
  for (const g of baseSpheres) {
    const p = g.attributes.position;
    singleVerts += p.count;
    singleIndices += g.index ? g.index.count : p.count;
  }

  // Camada interna clara + Camada externa invertida preta (2x vértices e índices na mesma geometria)
  const totalVerts = singleVerts * 2;
  const totalIndices = singleIndices * 2;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint16Array(totalIndices);

  let vOff = 0;
  let iOff = 0;

  // 1ª Passada: Lóbulos brancos/creme da fumaça cartoon
  for (const g of baseSpheres) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const k = (vOff + i) * 3;
      positions[k + 0] = pos.getX(i);
      positions[k + 1] = pos.getY(i);
      positions[k + 2] = pos.getZ(i);

      normals[k + 0] = norm.getX(i);
      normals[k + 1] = norm.getY(i);
      normals[k + 2] = norm.getZ(i);

      // Branco quente / cinza perolado cartoon
      const shade = 0.94 + (pos.getY(i) > 0 ? 0.06 : -0.04);
      colors[k + 0] = shade;
      colors[k + 1] = shade;
      colors[k + 2] = Math.min(1.0, shade + 0.02);
    }

    if (g.index) {
      for (let j = 0; j < g.index.count; j++) {
        indices[iOff + j] = vOff + g.index.getX(j);
      }
      iOff += g.index.count;
    } else {
      for (let j = 0; j < pos.count; j++) {
        indices[iOff + j] = vOff + j;
      }
      iOff += pos.count;
    }
    vOff += pos.count;
  }

  // 2ª Passada: Casca externa inflada (+0.015m) com winding invertido para contorno preto cartoon!
  const outlineThickness = 0.015;
  for (const g of baseSpheres) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const k = (vOff + i) * 3;
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);

      positions[k + 0] = pos.getX(i) + nx * outlineThickness;
      positions[k + 1] = pos.getY(i) + ny * outlineThickness;
      positions[k + 2] = pos.getZ(i) + nz * outlineThickness;

      normals[k + 0] = -nx;
      normals[k + 1] = -ny;
      normals[k + 2] = -nz;

      // Borda grafite-escura cartoon
      colors[k + 0] = 0.11;
      colors[k + 1] = 0.12;
      colors[k + 2] = 0.15;
    }

    if (g.index) {
      for (let j = 0; j < g.index.count; j += 3) {
        indices[iOff + j + 0] = vOff + g.index.getX(j + 0);
        indices[iOff + j + 1] = vOff + g.index.getX(j + 2); // Winding invertido!
        indices[iOff + j + 2] = vOff + g.index.getX(j + 1);
      }
      iOff += g.index.count;
    } else {
      for (let j = 0; j < pos.count; j += 3) {
        indices[iOff + j + 0] = vOff + j + 0;
        indices[iOff + j + 1] = vOff + j + 2; // Winding invertido!
        indices[iOff + j + 2] = vOff + j + 1;
      }
      iOff += pos.count;
    }
    vOff += pos.count;
    g.dispose();
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  outGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  outGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  outGeo.setIndex(new THREE.BufferAttribute(indices, 1));
  outGeo.computeBoundingSphere();
  return outGeo;
}

export interface ManholeDropletMeta {
  baseSizeMult: number;
  speedMult: number;
  radialSpread: number;
  heightMult: number;
  phaseSeed: number;
}

export interface CartoonManholeHazardRig {
  root: THREE.Group;
  warningRing: THREE.Mesh;
  exclamationGroup: THREE.Group;
  lidGroup: THREE.Group;
  geyserGroup: THREE.Group;
  coreColumn: THREE.Group;
  foamCrown: THREE.Group;
  baseSplashRing: THREE.Group;
  sideDropletInst: THREE.InstancedMesh;
  sideDropletOutlineInst: THREE.InstancedMesh;
  sideDropletSpecInst: THREE.InstancedMesh;
  sideDropletMeta: ManholeDropletMeta[];
}

let cachedManholeShared: {
  rimGeo: THREE.CylinderGeometry;
  holeGeo: THREE.CircleGeometry;
  warnRingGeo: THREE.RingGeometry;
  lidGeo: THREE.CylinderGeometry;
  lidInnerGeo: THREE.CylinderGeometry;
  exclBarGeo: THREE.CylinderGeometry;
  exclDotGeo: THREE.SphereGeometry;
  coreWaterGeo: THREE.CylinderGeometry;
  outerWaterGeo: THREE.CylinderGeometry;
  plumeCardGeo: THREE.PlaneGeometry;
  puddlePlaneGeo: THREE.PlaneGeometry;
  crownFoamGeo: THREE.IcosahedronGeometry;
  dropletGeo: THREE.SphereGeometry;
  splashRingGeo: THREE.RingGeometry;
  ironDarkMat: THREE.MeshToonMaterial;
  ironLidMat: THREE.MeshToonMaterial;
  abyssMat: THREE.MeshBasicMaterial;
  warnRedMat: THREE.MeshBasicMaterial;
  exclRedMat: THREE.MeshToonMaterial;
  exclYellowMat: THREE.MeshBasicMaterial;
  waterCyanMat: THREE.MeshToonMaterial;
  waterRoyalMat: THREE.MeshToonMaterial;
  waterLightMat: THREE.MeshBasicMaterial;
  foamWhiteMat: THREE.MeshBasicMaterial;
  outlineBlackMat: THREE.MeshBasicMaterial;
  outlineWhiteMat: THREE.MeshBasicMaterial;
  plumeCutoutMat: THREE.MeshBasicMaterial;
  puddleCutoutMat: THREE.MeshBasicMaterial;
} | null = null;

function createCartoonGeyserPlumeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPlumeArch = (
      startX: number,
      startY: number,
      cp1X: number,
      cp1Y: number,
      cp2X: number,
      cp2Y: number,
      endX: number,
      endY: number,
      baseWidth: number,
      tipRadius: number,
      curlDir: number,
    ) => {
      // 1. Contorno preto/azul-marinho grosso estilo HQ
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
      ctx.lineWidth = baseWidth + 18;
      ctx.strokeStyle = '#061229';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endX, endY, tipRadius + 9, 0, Math.PI * 2);
      ctx.fillStyle = '#061229';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(
        endX + curlDir * (tipRadius * 0.65),
        endY + tipRadius * 0.55,
        tipRadius * 0.68 + 8,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = '#061229';
      ctx.fill();

      // 2. Corpo externo azul royal vibrante
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX, endY);
      ctx.lineWidth = baseWidth;
      ctx.strokeStyle = '#0284c7';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endX, endY, tipRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#0284c7';
      ctx.fill();

      // 3. Camada intermediária azul ciano luminoso
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, endX - curlDir * 4, endY + 4);
      ctx.lineWidth = baseWidth * 0.64;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      // 4. Crista de espuma branca na ponta curvada + filete central de espuma
      ctx.beginPath();
      ctx.arc(endX - curlDir * 3, endY - 4, tipRadius * 0.86, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(
        endX + curlDir * (tipRadius * 0.65),
        endY + tipRadius * 0.55,
        tipRadius * 0.64,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(cp1X, cp1Y - 6, cp2X, cp2Y - 8, endX - curlDir * 4, endY - 4);
      ctx.lineWidth = baseWidth * 0.28;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    };

    // Plumas laterais inferiores (esquerda e direita)
    drawPlumeArch(246, 488, 210, 390, 130, 310, 82, 342, 42, 24, -1);
    drawPlumeArch(266, 488, 305, 390, 385, 305, 434, 336, 42, 24, 1);

    // Plumas médias (esquerda e direita)
    drawPlumeArch(250, 492, 215, 320, 145, 195, 96, 224, 52, 30, -1);
    drawPlumeArch(262, 492, 302, 315, 372, 185, 420, 212, 52, 30, 1);

    // Plumas superiores altas (centro-esquerda, topo-direito e topo-central)
    drawPlumeArch(252, 496, 232, 260, 180, 108, 148, 128, 58, 33, -1);
    drawPlumeArch(260, 496, 286, 250, 338, 95, 368, 118, 58, 33, 1);
    drawPlumeArch(256, 498, 252, 240, 258, 82, 286, 62, 68, 38, 1);
    drawPlumeArch(256, 498, 256, 255, 232, 86, 222, 68, 62, 36, -1);

    // Jorro branco central de alta pressão na base até o meio
    ctx.beginPath();
    ctx.moveTo(236, 498);
    ctx.quadraticCurveTo(248, 310, 238, 165);
    ctx.moveTo(256, 502);
    ctx.quadraticCurveTo(256, 290, 262, 120);
    ctx.moveTo(276, 498);
    ctx.quadraticCurveTo(268, 320, 288, 175);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Nuvens de espuma branca com contorno preto na base do jato
    const foamPuffs = [
      { x: 170, y: 472, r: 28 },
      { x: 205, y: 482, r: 24 },
      { x: 308, y: 482, r: 24 },
      { x: 344, y: 470, r: 29 },
      { x: 145, y: 484, r: 20 },
      { x: 368, y: 484, r: 20 },
    ];
    for (const p of foamPuffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 7, 0, Math.PI * 2);
      ctx.fillStyle = '#061229';
      ctx.fill();
    }
    for (const p of foamPuffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x - 3, p.y - 4, p.r * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    // Gotas cartoon em formato de lágrima com contorno preto e brilho branco
    const drawTeardrop = (x: number, y: number, angle: number, len: number, r: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.quadraticCurveTo(r + 6, 0, 0, r + 6);
      ctx.quadraticCurveTo(-r - 6, 0, 0, -len);
      ctx.fillStyle = '#061229';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -len + 6);
      ctx.quadraticCurveTo(r, 0, 0, r);
      ctx.quadraticCurveTo(-r, 0, 0, -len + 6);
      ctx.fillStyle = '#0284c7';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-r * 0.22, r * 0.25, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    };

    drawTeardrop(54, 272, 1.15, 42, 15);
    drawTeardrop(46, 365, 1.32, 46, 16);
    drawTeardrop(196, 48, 0.35, 38, 14);
    drawTeardrop(398, 52, -0.55, 38, 14);
    drawTeardrop(458, 258, -1.15, 42, 15);
    drawTeardrop(464, 358, -1.32, 46, 16);

    // Pontos de exclamação amarelos estilo HQ (! !) nas laterais superiores
    const drawComicExclamation = (x: number, y: number, angle: number, scale: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      // Barra trapezoidal com contorno preto grosso
      ctx.beginPath();
      ctx.moveTo(-14, -48);
      ctx.lineTo(14, -48);
      ctx.lineTo(7, 10);
      ctx.lineTo(-7, 10);
      ctx.closePath();
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#061229';
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fill();

      // Ponto inferior
      ctx.beginPath();
      ctx.arc(0, 30, 9, 0, Math.PI * 2);
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#061229';
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fill();

      ctx.restore();
    };

    drawComicExclamation(78, 172, -0.58, 0.92);
    drawComicExclamation(114, 148, -0.25, 0.76);
    drawComicExclamation(422, 146, 0.32, 0.92);
    drawComicExclamation(452, 174, 0.65, 0.74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCartoonGeyserPuddleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const blobs = [
      { x: 128, y: 128, rx: 92, ry: 68 },
      { x: 64, y: 118, rx: 48, ry: 32 },
      { x: 192, y: 134, rx: 46, ry: 30 },
      { x: 96, y: 168, rx: 45, ry: 26 },
      { x: 164, y: 92, rx: 42, ry: 25 },
    ];
    // Contorno escuro da poça no asfalto
    ctx.fillStyle = '#061229';
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx + 7, b.ry + 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Azul royal da poça
    ctx.fillStyle = '#0284c7';
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Reflexo ciano interno
    ctx.fillStyle = '#38bdf8';
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 2, b.rx * 0.72, b.ry * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Anéis de espuma branca ao redor do bueiro
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(128, 128, 56, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Constrói a Tampa de Bueiro Explosiva Cartoon na rua:
 * - Antes de estourar: tampa de ferro no asfalto + anel vermelho + Ponto de Exclamação (!) vermelho 3D pulsando acima!
 * - Quando o jogador se aproxima: a tampa voa girando pros ares e um jato de água cartoon estilizado jorra alto com arcos de espuma, gotículas e sinais de impacto!
 */
export function buildCartoonManholeHazard(): CartoonManholeHazardRig {
  if (!cachedManholeShared) {
    const rimGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.045, 14);
    const holeGeo = new THREE.CircleGeometry(0.58, 14);
    holeGeo.rotateX(-Math.PI / 2);

    const warnRingGeo = new THREE.RingGeometry(0.74, 0.92, 16);
    warnRingGeo.rotateX(-Math.PI / 2);

    const lidGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.055, 14);
    const lidInnerGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.068, 10);

    // Ponto de Exclamação 3D Vermelho Cartoon (!)
    const exclBarGeo = new THREE.CylinderGeometry(0.135, 0.075, 0.68, 8);
    const exclDotGeo = new THREE.SphereGeometry(0.125, 7, 5);

    // Coluna central 3D afunilada na base e abrindo no topo (formato chafariz cartoon)
    const coreWaterGeo = new THREE.CylinderGeometry(0.46, 0.24, 0.95, 10, 1, true);
    coreWaterGeo.translate(0, 0.475, 0);

    const outerWaterGeo = new THREE.CylinderGeometry(0.62, 0.30, 0.88, 10, 1, true);
    outerWaterGeo.translate(0, 0.44, 0);

    // Painel ilustrado HQ com pivô na base (y = 0 -> y = 1.18)
    const plumeCardGeo = new THREE.PlaneGeometry(2.65, 1.22);
    plumeCardGeo.translate(0, 0.58, 0);

    const puddlePlaneGeo = new THREE.PlaneGeometry(3.4, 2.5);
    puddlePlaneGeo.rotateX(-Math.PI / 2);

    const crownFoamGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const dropletGeo = new THREE.SphereGeometry(0.125, 7, 5);
    dropletGeo.scale(0.82, 1.45, 0.82);

    const splashRingGeo = new THREE.RingGeometry(0.32, 0.96, 14);
    splashRingGeo.rotateX(-Math.PI / 2);

    const plumeTex = createCartoonGeyserPlumeTexture();
    const puddleTex = createCartoonGeyserPuddleTexture();

    cachedManholeShared = {
      rimGeo,
      holeGeo,
      warnRingGeo,
      lidGeo,
      lidInnerGeo,
      exclBarGeo,
      exclDotGeo,
      coreWaterGeo,
      outerWaterGeo,
      plumeCardGeo,
      puddlePlaneGeo,
      crownFoamGeo,
      dropletGeo,
      splashRingGeo,
      ironDarkMat: new THREE.MeshToonMaterial({ color: 0x1e293b }),
      ironLidMat: new THREE.MeshToonMaterial({ color: 0x475569 }),
      abyssMat: new THREE.MeshBasicMaterial({ color: 0x090d16 }),
      warnRedMat: new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
      exclRedMat: new THREE.MeshToonMaterial({
        color: 0xff1e27,
        emissive: new THREE.Color(0x991b1b),
        emissiveIntensity: 0.45,
      }),
      exclYellowMat: new THREE.MeshBasicMaterial({
        color: 0xfacc15,
      }),
      waterCyanMat: new THREE.MeshToonMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.42,
        transparent: false,
        side: THREE.FrontSide,
      }),
      waterRoyalMat: new THREE.MeshToonMaterial({
        color: 0x0284c7,
        emissive: new THREE.Color(0x0369a1),
        emissiveIntensity: 0.35,
        side: THREE.FrontSide,
      }),
      waterLightMat: new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: false,
        side: THREE.FrontSide,
      }),
      foamWhiteMat: new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
      outlineBlackMat: new THREE.MeshBasicMaterial({
        color: 0x061229,
        side: THREE.BackSide,
      }),
      outlineWhiteMat: new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.BackSide,
      }),
      plumeCutoutMat: new THREE.MeshBasicMaterial({
        map: plumeTex,
        transparent: true,
        alphaTest: 0.08,
        side: THREE.DoubleSide,
      }),
      puddleCutoutMat: new THREE.MeshBasicMaterial({
        map: puddleTex,
        transparent: true,
        alphaTest: 0.06,
        depthWrite: false,
      }),
    };
  }

  const s = cachedManholeShared;
  const root = new THREE.Group();
  root.name = 'CartoonManholeHazard';

  // 1. Aro metálico fixo no asfalto + buraco escuro do bueiro
  const rimMesh = new THREE.Mesh(s.rimGeo, s.ironDarkMat);
  rimMesh.position.y = 0.022;
  const rimOutline = new THREE.Mesh(s.rimGeo, s.outlineBlackMat);
  rimOutline.scale.set(1.06, 1.18, 1.06);
  rimMesh.add(rimOutline);
  root.add(rimMesh);

  const holeMesh = new THREE.Mesh(s.holeGeo, s.abyssMat);
  holeMesh.position.y = 0.046;
  root.add(holeMesh);

  // 2. Anel vermelho de alerta pulsando no chão
  const warningRing = new THREE.Mesh(s.warnRingGeo, s.warnRedMat);
  warningRing.position.y = 0.03;
  root.add(warningRing);

  // 3. Tampa de ferro destacável que voa pros ares quando estoura!
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.052, 0);
  const lidMain = new THREE.Mesh(s.lidGeo, s.ironLidMat);
  const lidHull = new THREE.Mesh(s.lidGeo, s.outlineBlackMat);
  lidHull.scale.set(1.06, 1.22, 1.06);
  lidMain.add(lidHull);
  lidGroup.add(lidMain);

  const lidCenter = new THREE.Mesh(s.lidInnerGeo, s.ironDarkMat);
  lidGroup.add(lidCenter);
  root.add(lidGroup);

  // 4. Ponto de Exclamação Vermelho Cartoon (!) flutuando acima da tampa
  const exclamationGroup = new THREE.Group();
  exclamationGroup.position.set(0, 1.55, 0);

  const barMesh = new THREE.Mesh(s.exclBarGeo, s.exclRedMat);
  barMesh.position.y = 0.24;
  const barWhiteHull = new THREE.Mesh(s.exclBarGeo, s.outlineWhiteMat);
  barWhiteHull.scale.set(1.18, 1.06, 1.18);
  const barBlackHull = new THREE.Mesh(s.exclBarGeo, s.outlineBlackMat);
  barBlackHull.scale.set(1.34, 1.12, 1.34);
  barMesh.add(barWhiteHull, barBlackHull);
  exclamationGroup.add(barMesh);

  const dotMesh = new THREE.Mesh(s.exclDotGeo, s.exclRedMat);
  dotMesh.position.y = -0.28;
  const dotWhiteHull = new THREE.Mesh(s.exclDotGeo, s.outlineWhiteMat);
  dotWhiteHull.scale.setScalar(1.18);
  const dotBlackHull = new THREE.Mesh(s.exclDotGeo, s.outlineBlackMat);
  dotBlackHull.scale.setScalar(1.34);
  dotMesh.add(dotWhiteHull, dotBlackHull);
  exclamationGroup.add(dotMesh);

  root.add(exclamationGroup);

  // 5. Jato de Água Cartoon/HQ 100% 3D Animado (sem PNG estático! Coluna de água viva + jatos curvos 3D + anéis ascendentes + gotas voando!)
  const geyserGroup = new THREE.Group();
  geyserGroup.visible = false;

  const coreColumn = new THREE.Group();
  const coreColumnCenterMesh = new THREE.Mesh(s.coreWaterGeo, s.waterCyanMat);
  const columnBlackOutline = new THREE.Mesh(s.coreWaterGeo, s.outlineBlackMat);
  columnBlackOutline.scale.set(1.16, 1.02, 1.16);
  coreColumn.add(coreColumnCenterMesh, columnBlackOutline);

  // Jatos laterais curvos em 3D (mesmo formato de chafariz cartoon, porém 100% 3D com volume e animação real!)
  for (let p = 0; p < 6; p++) {
    const pAngle = (p / 6) * Math.PI * 2;
    const plumePivot = new THREE.Group();
    plumePivot.rotation.y = pAngle;

    const streamJet = new THREE.Mesh(
      s.coreWaterGeo,
      p % 2 === 0 ? s.waterRoyalMat : s.waterCyanMat,
    );
    streamJet.scale.set(0.38, 0.78 + (p % 2) * 0.14, 0.38);
    streamJet.position.set(0.16, 0.08, 0);
    streamJet.rotation.z = -0.34 - (p % 2) * 0.08;
    const streamOut = new THREE.Mesh(s.coreWaterGeo, s.outlineBlackMat);
    streamOut.scale.set(1.22, 1.04, 1.22);
    streamJet.add(streamOut);

    // Crista de espuma branca na ponta de cada jato curvo lateral
    const curlTip = new THREE.Mesh(s.crownFoamGeo, s.foamWhiteMat);
    curlTip.scale.set(0.58, 0.48, 0.58);
    curlTip.position.set(0.42, 0.72 + (p % 2) * 0.12, 0);
    const curlTipOut = new THREE.Mesh(s.crownFoamGeo, s.outlineBlackMat);
    curlTipOut.scale.setScalar(1.22);
    curlTip.add(curlTipOut);

    plumePivot.add(streamJet, curlTip);
    coreColumn.add(plumePivot);
  }

  // Filetes verticais brancos de espuma subindo pela coluna 3D
  for (let f = 0; f < 4; f++) {
    const fAng = (f / 4) * Math.PI * 2 + 0.4;
    const foamStreak = new THREE.Mesh(s.exclBarGeo, s.foamWhiteMat);
    foamStreak.scale.set(0.65, 1.18, 0.65);
    foamStreak.position.set(Math.cos(fAng) * 0.28, 0.52, Math.sin(fAng) * 0.28);
    foamStreak.rotation.z = -Math.cos(fAng) * 0.16;
    foamStreak.rotation.x = Math.sin(fAng) * 0.16;
    coreColumn.add(foamStreak);
  }

  geyserGroup.add(coreColumn);

  // Crista superior de espuma branca e azul com contornos pretos marcantes
  const foamCrown = new THREE.Group();
  const crownMainMesh = new THREE.Mesh(s.crownFoamGeo, s.foamWhiteMat);
  const crownOutline = new THREE.Mesh(s.crownFoamGeo, s.outlineBlackMat);
  crownOutline.scale.setScalar(1.16);
  foamCrown.add(crownMainMesh, crownOutline);

  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * Math.PI * 2 + 0.35;
    const subPuff = new THREE.Mesh(
      s.crownFoamGeo,
      c % 2 === 0 ? s.foamWhiteMat : s.waterCyanMat,
    );
    subPuff.scale.setScalar(0.64 + (c % 2) * 0.18);
    subPuff.position.set(
      Math.cos(ang) * 0.38,
      -0.14 + (c % 2) * 0.2,
      Math.sin(ang) * 0.38,
    );
    const subOut = new THREE.Mesh(s.crownFoamGeo, s.outlineBlackMat);
    subOut.scale.setScalar(1.18);
    subPuff.add(subOut);
    foamCrown.add(subPuff);
  }
  geyserGroup.add(foamCrown);

  // Poça de água cartoon no asfalto + anel de espuma e tufos de espuma 3D na base
  const baseSplashRing = new THREE.Group();
  const baseSplashMainMesh = new THREE.Mesh(s.splashRingGeo, s.foamWhiteMat);
  baseSplashMainMesh.position.y = 0.055;
  const baseSplashOut = new THREE.Mesh(s.splashRingGeo, s.outlineBlackMat);
  baseSplashOut.scale.set(1.08, 1.08, 1.08);
  baseSplashOut.position.y = 0.05;
  baseSplashRing.add(baseSplashMainMesh, baseSplashOut);

  const puddleMesh = new THREE.Mesh(s.puddlePlaneGeo, s.puddleCutoutMat);
  puddleMesh.position.y = 0.037;
  baseSplashRing.add(puddleMesh);

  // Nuvens de espuma 3D contornadas ao redor da boca do bueiro
  for (let b = 0; b < 8; b++) {
    const bAng = (b / 8) * Math.PI * 2;
    const radius = 0.64 + (b % 2) * 0.14;
    const basePuff = new THREE.Mesh(
      s.crownFoamGeo,
      b % 3 === 0 ? s.waterLightMat : s.foamWhiteMat,
    );
    const puffScale = 0.38 + (b % 2) * 0.12;
    basePuff.scale.set(puffScale * 1.15, puffScale * 0.85, puffScale * 1.15);
    basePuff.position.set(Math.cos(bAng) * radius, 0.11, Math.sin(bAng) * radius);
    const puffOut = new THREE.Mesh(s.crownFoamGeo, s.outlineBlackMat);
    puffOut.scale.setScalar(1.22);
    basePuff.add(puffOut);
    baseSplashRing.add(basePuff);
  }
  geyserGroup.add(baseSplashRing);

  // 14 Gotas 3D em formato de lágrima consolidadas em 3 InstancedMesh (42 draw calls -> 3 draw calls!)
  const DROPLET_COUNT = 14;
  const dropletInstMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.36,
    side: THREE.DoubleSide,
  });
  const sideDropletInst = new THREE.InstancedMesh(s.dropletGeo, dropletInstMat, DROPLET_COUNT);
  const sideDropletOutlineInst = new THREE.InstancedMesh(s.dropletGeo, s.outlineBlackMat, DROPLET_COUNT);
  const sideDropletSpecInst = new THREE.InstancedMesh(s.exclDotGeo, s.foamWhiteMat, DROPLET_COUNT);
  sideDropletInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sideDropletOutlineInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sideDropletSpecInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const sideDropletMeta: ManholeDropletMeta[] = [];
  const paletteColors = [
    new THREE.Color(0xffffff),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0x0284c7),
  ];
  const initMat = new THREE.Matrix4();
  for (let i = 0; i < DROPLET_COUNT; i++) {
    sideDropletInst.setColorAt(i, paletteColors[i % 3]);
    sideDropletInst.setMatrixAt(i, initMat);
    sideDropletOutlineInst.setMatrixAt(i, initMat);
    sideDropletSpecInst.setMatrixAt(i, initMat);
    sideDropletMeta.push({
      baseSizeMult: i < 4 ? 1.56 : i < 9 ? 1.22 : 0.92,
      speedMult: 1.85 + (i % 5) * 0.34,
      radialSpread: 1.35 + (i % 4) * 0.48,
      heightMult: 0.72 + (i % 3) * 0.24,
      phaseSeed: i / DROPLET_COUNT + (i % 5) * 0.11,
    });
  }
  if (sideDropletInst.instanceColor) sideDropletInst.instanceColor.needsUpdate = true;
  sideDropletInst.instanceMatrix.needsUpdate = true;
  sideDropletOutlineInst.instanceMatrix.needsUpdate = true;
  sideDropletSpecInst.instanceMatrix.needsUpdate = true;
  geyserGroup.add(sideDropletInst, sideDropletOutlineInst, sideDropletSpecInst);

  mergeStaticMeshesInGroup(lidGroup, { preserveLodBuckets: false });
  mergeStaticMeshesInGroup(exclamationGroup, { preserveLodBuckets: false });
  mergeStaticMeshesInGroup(coreColumn, { preserveLodBuckets: false });
  mergeStaticMeshesInGroup(foamCrown, { preserveLodBuckets: false });
  mergeStaticMeshesInGroup(baseSplashRing, { preserveLodBuckets: false });

  geyserGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.frustumCulled = false;
    }
  });

  root.add(geyserGroup);
  applyWorldCurvatureToGroup(root);

  return {
    root,
    warningRing,
    exclamationGroup,
    lidGroup,
    geyserGroup,
    coreColumn,
    foamCrown,
    baseSplashRing,
    sideDropletInst,
    sideDropletOutlineInst,
    sideDropletSpecInst,
    sideDropletMeta,
  };
}

// ============================================================================
// NOVOS ATIVOS 3D CARTOON: OSSO BRANCO, CARNE VERMELHA E INDICADOR DE ATAQUE
// ============================================================================
interface SharedDogCollectibleResources {
  boneShaftGeo: THREE.CylinderGeometry;
  boneKnobGeo: THREE.SphereGeometry;
  boneWhiteMat: THREE.MeshToonMaterial;
  boneShadowRingGeo: THREE.RingGeometry;
  boneShadowRingMat: THREE.MeshBasicMaterial;
  meatBodyGeo: THREE.CylinderGeometry;
  meatFatRimGeo: THREE.CylinderGeometry;
  meatMarrowBoneGeo: THREE.CylinderGeometry;
  meatMarrowCoreGeo: THREE.CylinderGeometry;
  meatRubyMat: THREE.MeshToonMaterial;
  meatCreamFatMat: THREE.MeshToonMaterial;
  meatMarrowPinkMat: THREE.MeshToonMaterial;
  meatAuraRingGeo: THREE.RingGeometry;
  meatAuraRingMat: THREE.MeshBasicMaterial;
  outlineBlackMat: THREE.MeshBasicMaterial;
  warnBadgeGeo: THREE.BoxGeometry;
  warnBarGeo: THREE.CylinderGeometry;
  warnDotGeo: THREE.SphereGeometry;
  warnFangGeo: THREE.ConeGeometry;
  warnYellowMat: THREE.MeshBasicMaterial;
  warnRedMat: THREE.MeshBasicMaterial;
  warnWhiteMat: THREE.MeshBasicMaterial;
}

let _sharedDogCollectibleRes: SharedDogCollectibleResources | null = null;

function getSharedDogCollectibleRes(): SharedDogCollectibleResources {
  if (_sharedDogCollectibleRes) return _sharedDogCollectibleRes;

  const boneShaftGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.56, 10);
  boneShaftGeo.rotateZ(Math.PI * 0.5);

  const boneKnobGeo = new THREE.SphereGeometry(0.118, 10, 8);

  const boneWhiteMat = new THREE.MeshToonMaterial({
    color: 0xfefce8,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.22,
  });

  const boneShadowRingGeo = new THREE.RingGeometry(0.16, 0.38, 18);
  boneShadowRingGeo.rotateX(-Math.PI * 0.5);
  const boneShadowRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Carne Vermelha suculenta estilo desenho animado (bife alto marmorizado c/ osso central!)
  const meatBodyGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.19, 14);
  meatBodyGeo.scale(1.22, 1.0, 0.88);

  const meatFatRimGeo = new THREE.CylinderGeometry(0.395, 0.41, 0.15, 14);
  meatFatRimGeo.scale(1.22, 1.0, 0.88);

  const meatMarrowBoneGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.215, 12);
  const meatMarrowCoreGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.225, 10);

  const meatRubyMat = new THREE.MeshToonMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.28,
  });

  const meatCreamFatMat = new THREE.MeshToonMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.18,
  });

  const meatMarrowPinkMat = new THREE.MeshToonMaterial({
    color: 0xfca5a5,
  });

  const meatAuraRingGeo = new THREE.RingGeometry(0.32, 0.58, 22);
  meatAuraRingGeo.rotateX(-Math.PI * 0.5);
  const meatAuraRingMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const outlineBlackMat = new THREE.MeshBasicMaterial({
    color: 0x110c08,
    side: THREE.BackSide,
  });

  const warnBadgeGeo = new THREE.BoxGeometry(0.46, 0.46, 0.08);
  warnBadgeGeo.rotateZ(Math.PI * 0.25); // Losango cômico estilo quadrinhos!
  const warnBarGeo = new THREE.CylinderGeometry(0.058, 0.036, 0.24, 8);
  const warnDotGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const warnFangGeo = new THREE.ConeGeometry(0.055, 0.14, 6);

  const warnYellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const warnRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const warnWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  _sharedDogCollectibleRes = {
    boneShaftGeo,
    boneKnobGeo,
    boneWhiteMat,
    boneShadowRingGeo,
    boneShadowRingMat,
    meatBodyGeo,
    meatFatRimGeo,
    meatMarrowBoneGeo,
    meatMarrowCoreGeo,
    meatRubyMat,
    meatCreamFatMat,
    meatMarrowPinkMat,
    meatAuraRingGeo,
    meatAuraRingMat,
    outlineBlackMat,
    warnBadgeGeo,
    warnBarGeo,
    warnDotGeo,
    warnFangGeo,
    warnYellowMat,
    warnRedMat,
    warnWhiteMat,
  };
  return _sharedDogCollectibleRes;
}

let _mergedBoneWhiteGeo: THREE.BufferGeometry | null = null;
let _mergedBoneOutlineGeo: THREE.BufferGeometry | null = null;

function ensureMergedBoneGeometries(res: SharedDogCollectibleResources): {
  whiteGeo: THREE.BufferGeometry;
  outlineGeo: THREE.BufferGeometry;
} {
  if (_mergedBoneWhiteGeo && _mergedBoneOutlineGeo) {
    return { whiteGeo: _mergedBoneWhiteGeo, outlineGeo: _mergedBoneOutlineGeo };
  }
  const tmpGroup = new THREE.Group();
  const shaft = new THREE.Mesh(res.boneShaftGeo, res.boneWhiteMat);
  const shaftOut = new THREE.Mesh(res.boneShaftGeo, res.outlineBlackMat);
  shaftOut.scale.set(1.04, 1.24, 1.24);
  shaft.add(shaftOut);
  tmpGroup.add(shaft);

  const knobOffsets: Array<[number, number, number]> = [
    [-0.27, 0.065, 0.035],
    [-0.27, -0.065, -0.035],
    [0.27, 0.065, -0.035],
    [0.27, -0.065, 0.035],
  ];
  for (let i = 0; i < knobOffsets.length; i++) {
    const [kx, ky, kz] = knobOffsets[i];
    const knob = new THREE.Mesh(res.boneKnobGeo, res.boneWhiteMat);
    knob.position.set(kx, ky, kz);
    const knobOut = new THREE.Mesh(res.boneKnobGeo, res.outlineBlackMat);
    knobOut.scale.setScalar(1.18);
    knob.add(knobOut);
    tmpGroup.add(knob);
  }
  mergeStaticMeshesInGroup(tmpGroup, { preserveLodBuckets: false, bakeVertexColors: false });
  for (const child of tmpGroup.children) {
    if (child instanceof THREE.Mesh) {
      if (child.material === res.outlineBlackMat) {
        _mergedBoneOutlineGeo = child.geometry;
      } else if (child.material === res.boneWhiteMat) {
        _mergedBoneWhiteGeo = child.geometry;
      }
    }
  }
  if (!_mergedBoneWhiteGeo) _mergedBoneWhiteGeo = res.boneShaftGeo;
  if (!_mergedBoneOutlineGeo) _mergedBoneOutlineGeo = res.boneShaftGeo;
  return { whiteGeo: _mergedBoneWhiteGeo, outlineGeo: _mergedBoneOutlineGeo };
}

export function getSharedBoneInstancingAssets(): {
  whiteGeo: THREE.BufferGeometry;
  whiteMat: THREE.MeshToonMaterial;
  outlineGeo: THREE.BufferGeometry;
  outlineMat: THREE.MeshBasicMaterial;
  haloGeo: THREE.RingGeometry;
  haloMat: THREE.MeshBasicMaterial;
} {
  const res = getSharedDogCollectibleRes();
  const { whiteGeo, outlineGeo } = ensureMergedBoneGeometries(res);
  applyWorldCurvatureToMaterial(res.boneWhiteMat);
  applyWorldCurvatureToMaterial(res.outlineBlackMat);
  applyWorldCurvatureToMaterial(res.boneShadowRingMat);
  return {
    whiteGeo,
    whiteMat: res.boneWhiteMat,
    outlineGeo,
    outlineMat: res.outlineBlackMat,
    haloGeo: res.boneShadowRingGeo,
    haloMat: res.boneShadowRingMat,
  };
}

export function getSharedStreetMotionInstancingAssets(): {
  baseGeo: THREE.BufferGeometry;
  baseMat: THREE.Material;
  glowGeo: THREE.BufferGeometry;
  glowMat: THREE.Material;
} {
  const row = buildStreetMotionRow();
  let baseGeo: THREE.BufferGeometry = sharedGeos.unitBox;
  let baseMat: THREE.Material = sharedMats.darkMetal;
  let glowGeo: THREE.BufferGeometry = sharedGeos.unitBox;
  let glowMat: THREE.Material = sharedMats.lampGlow;
  for (const c of row.children) {
    if (c instanceof THREE.Mesh) {
      if (c.material === sharedMats.lampGlow) {
        glowGeo = c.geometry;
        glowMat = c.material;
      } else {
        baseGeo = c.geometry;
        baseMat = c.material;
      }
    }
  }
  return { baseGeo, baseMat, glowGeo, glowMat };
}

/**
 * Constrói um Osso Branco 3D Cartoon (com contorno preto e halo dourado suave no asfalto)
 * para substituir as cédulas de dinheiro quando jogando no Modo Caramelo!
 */
export function buildCartoonWhiteBoneMesh(): { root: THREE.Group; spinVisual: THREE.Group } {
  const res = getSharedDogCollectibleRes();
  const { whiteGeo, outlineGeo } = ensureMergedBoneGeometries(res);
  const root = new THREE.Group();
  root.name = 'CartoonWhiteBone';

  const groundHalo = new THREE.Mesh(res.boneShadowRingGeo, res.boneShadowRingMat);
  groundHalo.position.y = 0.04;
  root.add(groundHalo);

  const spinVisual = new THREE.Group();
  spinVisual.position.y = 0.56;
  spinVisual.rotation.z = 0.22;

  const boneMesh = new THREE.Mesh(whiteGeo, res.boneWhiteMat);
  const boneOutlineMesh = new THREE.Mesh(outlineGeo, res.outlineBlackMat);
  boneOutlineMesh.userData.isOutlineMesh = true;
  spinVisual.add(boneMesh, boneOutlineMesh);

  root.add(spinVisual);
  applyWorldCurvatureToGroup(root);
  return { root, spinVisual };
}

/**
 * Constrói uma Peça Suculenta de Carne Vermelha 3D Cartoon (bife grosso com borda creme e osso branco central)
 * espalhada estrategicamente pela rua no Modo Caramelo para recuperar Estamina + Turbo!
 */
export function buildCartoonMeatMesh(): { root: THREE.Group; spinVisual: THREE.Group } {
  const res = getSharedDogCollectibleRes();
  const root = new THREE.Group();
  root.name = 'CartoonRedMeat';

  const aura = new THREE.Mesh(res.meatAuraRingGeo, res.meatAuraRingMat);
  aura.position.y = 0.045;
  root.add(aura);

  const spinVisual = new THREE.Group();
  spinVisual.position.y = 0.62;
  spinVisual.rotation.x = 0.36;
  spinVisual.rotation.z = -0.18;

  // Borda de gordura creme + contorno preto externo
  const fatRim = new THREE.Mesh(res.meatFatRimGeo, res.meatCreamFatMat);
  const fatOut = new THREE.Mesh(res.meatFatRimGeo, res.outlineBlackMat);
  fatOut.scale.set(1.07, 1.18, 1.07);
  fatRim.add(fatOut);
  spinVisual.add(fatRim);

  // Miolo vermelho rubi suculento
  const meatCore = new THREE.Mesh(res.meatBodyGeo, res.meatRubyMat);
  spinVisual.add(meatCore);

  // Osso branco redondo central com tutano rosado (clássico desenho animado!)
  const marrowBone = new THREE.Mesh(res.meatMarrowBoneGeo, res.boneWhiteMat);
  marrowBone.position.set(0.11, 0, 0.04);
  const marrowCenter = new THREE.Mesh(res.meatMarrowCoreGeo, res.meatMarrowPinkMat);
  marrowBone.add(marrowCenter);
  spinVisual.add(marrowBone);

  root.add(spinVisual);
  applyWorldCurvatureToGroup(root);
  return { root, spinVisual };
}

let cachedHeartPickupRes: {
  heartGeo: THREE.BufferGeometry;
  shineGeo: THREE.SphereGeometry;
  ringGeo: THREE.RingGeometry;
  heartMat: THREE.MeshToonMaterial;
  outlineMat: THREE.MeshBasicMaterial;
  shineMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
} | null = null;

function getSharedHeartPickupRes() {
  if (cachedHeartPickupRes) return cachedHeartPickupRes;

  const shape = new THREE.Shape();
  shape.moveTo(0, -0.34);
  shape.bezierCurveTo(0.42, -0.06, 0.46, 0.30, 0.22, 0.34);
  shape.bezierCurveTo(0.08, 0.36, 0.0, 0.22, 0.0, 0.16);
  shape.bezierCurveTo(0.0, 0.22, -0.08, 0.36, -0.22, 0.34);
  shape.bezierCurveTo(-0.46, 0.30, -0.42, -0.06, 0, -0.34);

  const heartGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.055,
    bevelThickness: 0.055,
  });
  heartGeo.center();

  const shineGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const ringGeo = new THREE.RingGeometry(0.32, 0.50, 20);
  ringGeo.rotateX(-Math.PI / 2);

  const heartMat = new THREE.MeshToonMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.35,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x140702,
    side: THREE.BackSide,
  });
  const shineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  applyWorldCurvatureToMaterial(heartMat);
  applyWorldCurvatureToMaterial(outlineMat);
  applyWorldCurvatureToMaterial(shineMat);
  applyWorldCurvatureToMaterial(ringMat);

  cachedHeartPickupRes = {
    heartGeo,
    shineGeo,
    ringGeo,
    heartMat,
    outlineMat,
    shineMat,
    ringMat,
  };
  return cachedHeartPickupRes;
}

/**
 * Constrói um Coração 3D Cartoon Giratório com bordas pretas suaves e brilho especular
 * espalhado estrategicamente pela pista para recuperar +1 de vida!
 */
export function buildCartoonHeartPickupMesh(): { root: THREE.Group; spinVisual: THREE.Group } {
  const res = getSharedHeartPickupRes();
  const root = new THREE.Group();
  root.name = 'CartoonHeartPickup';

  const aura = new THREE.Mesh(res.ringGeo, res.ringMat);
  aura.position.y = 0.05;
  root.add(aura);

  const spinVisual = new THREE.Group();
  spinVisual.position.y = 0.68;

  const heartCore = new THREE.Mesh(res.heartGeo, res.heartMat);
  heartCore.scale.setScalar(1.05);
  spinVisual.add(heartCore);

  const heartOutline = new THREE.Mesh(res.heartGeo, res.outlineMat);
  heartOutline.scale.set(1.18, 1.18, 1.24);
  spinVisual.add(heartOutline);

  const shine = new THREE.Mesh(res.shineGeo, res.shineMat);
  shine.position.set(-0.14, 0.16, 0.12);
  shine.scale.set(1.2, 0.85, 0.6);
  spinVisual.add(shine);

  root.add(spinVisual);
  return { root, spinVisual };
}

interface SharedMagnetPickupRes {
  archGeo: THREE.BufferGeometry;
  armGeo: THREE.BufferGeometry;
  tipGeo: THREE.BufferGeometry;
  sparkGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  redMat: THREE.MeshToonMaterial;
  steelMat: THREE.MeshToonMaterial;
  goldMat: THREE.MeshToonMaterial;
  sparkMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  outlineMat: THREE.MeshBasicMaterial;
}

let cachedMagnetPickupRes: SharedMagnetPickupRes | null = null;

function getSharedMagnetPickupRes(): SharedMagnetPickupRes {
  if (cachedMagnetPickupRes) return cachedMagnetPickupRes;
  const archGeo = new THREE.TorusGeometry(0.24, 0.085, 10, 18, Math.PI);
  const armGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.22, 12);
  const tipGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.12, 12);
  const sparkGeo = new THREE.OctahedronGeometry(0.06, 0);
  const ringGeo = new THREE.RingGeometry(0.32, 0.44, 24).rotateX(-Math.PI / 2);

  const redMat = new THREE.MeshToonMaterial({
    color: 0xef4444,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
  });
  const steelMat = new THREE.MeshToonMaterial({
    color: 0xe2e8f0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
  });
  const goldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.25,
  });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.BackSide });

  applyWorldCurvatureToMaterial(redMat);
  applyWorldCurvatureToMaterial(steelMat);
  applyWorldCurvatureToMaterial(goldMat);
  applyWorldCurvatureToMaterial(sparkMat);
  applyWorldCurvatureToMaterial(ringMat);
  applyWorldCurvatureToMaterial(outlineMat);

  cachedMagnetPickupRes = {
    archGeo,
    armGeo,
    tipGeo,
    sparkGeo,
    ringGeo,
    redMat,
    steelMat,
    goldMat,
    sparkMat,
    ringMat,
    outlineMat,
  };
  return cachedMagnetPickupRes;
}

/**
 * Constrói um Ímã 3D Cartoon em ferradura vermelho/aço com contorno preto e aura ciano
 * para atrair moedas e ossos durante o jogo (power-up raro!).
 */
export function buildCartoonMagnetPickupMesh(): { root: THREE.Group; spinVisual: THREE.Group } {
  const res = getSharedMagnetPickupRes();
  const root = new THREE.Group();
  root.name = 'CartoonMagnetPickup';

  const groundAura = new THREE.Mesh(res.ringGeo, res.ringMat);
  groundAura.position.y = 0.05;
  root.add(groundAura);

  const spinVisual = new THREE.Group();
  spinVisual.position.y = 0.72;
  spinVisual.rotation.z = 0.28;

  const arch = new THREE.Mesh(res.archGeo, res.redMat);
  arch.position.y = 0.04;
  const archOut = new THREE.Mesh(res.archGeo, res.outlineMat);
  archOut.scale.set(1.16, 1.16, 1.24);
  arch.add(archOut);
  spinVisual.add(arch);

  for (const side of [-1, 1] as const) {
    const x = side * 0.24;
    const arm = new THREE.Mesh(res.armGeo, res.redMat);
    arm.position.set(x, -0.07, 0);
    const armOut = new THREE.Mesh(res.armGeo, res.outlineMat);
    armOut.scale.set(1.18, 1.08, 1.18);
    arm.add(armOut);
    spinVisual.add(arm);

    const tip = new THREE.Mesh(res.tipGeo, res.steelMat);
    tip.position.set(x, -0.24, 0);
    const tipOut = new THREE.Mesh(res.tipGeo, res.outlineMat);
    tipOut.scale.set(1.18, 1.12, 1.18);
    tip.add(tipOut);
    spinVisual.add(tip);

    const band = new THREE.Mesh(res.tipGeo, res.goldMat);
    band.scale.set(1.06, 0.25, 1.06);
    band.position.set(x, -0.17, 0);
    spinVisual.add(band);

    const spark = new THREE.Mesh(res.sparkGeo, res.sparkMat);
    spark.position.set(x * 1.35, -0.34, 0.06);
    spinVisual.add(spark);
  }

  root.add(spinVisual);
  return { root, spinVisual };
}

/**
 * Constrói o Indicador Cômico e Diagonal ("!" + presas de quadrinho inclinado na diagonal)
 * exibido acima da cabeça do Caramelo momentos antes dele saltar nas costas do Motoboy!
 */
export function buildCarameloAttackIndicator(): {
  root: THREE.Group;
  diagonalBadge: THREE.Group;
} {
  const res = getSharedDogCollectibleRes();
  const root = new THREE.Group();
  root.name = 'CarameloDiagonalAttackIndicator';
  root.visible = false;

  const diagonalBadge = new THREE.Group();
  // Inclinação cômica diagonal (-28 graus) estilo mangá/cartoon!
  diagonalBadge.rotation.z = -0.49;

  // Losango amarelo vibrante com bordas branca e preta
  const diamond = new THREE.Mesh(res.warnBadgeGeo, res.warnYellowMat);
  const diamondBlack = new THREE.Mesh(res.warnBadgeGeo, res.outlineBlackMat);
  diamondBlack.scale.set(1.16, 1.16, 1.3);
  diamond.add(diamondBlack);
  diagonalBadge.add(diamond);

  // Ponto de exclamação vermelho gigante no centro
  const bar = new THREE.Mesh(res.warnBarGeo, res.warnRedMat);
  bar.position.set(0, 0.075, 0.055);
  const barWhite = new THREE.Mesh(res.warnBarGeo, res.warnWhiteMat);
  barWhite.scale.set(1.25, 1.08, 1.1);
  barWhite.position.z = -0.01;
  bar.add(barWhite);
  diagonalBadge.add(bar);

  const dot = new THREE.Mesh(res.warnDotGeo, res.warnRedMat);
  dot.position.set(0, -0.115, 0.055);
  diagonalBadge.add(dot);

  // Duas presinhas brancas cômicas nas pontas inferiores do alerta!
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(res.warnFangGeo, res.warnWhiteMat);
    fang.rotation.z = Math.PI + side * 0.22;
    fang.position.set(side * 0.14, -0.26, 0.03);
    const fangOut = new THREE.Mesh(res.warnFangGeo, res.outlineBlackMat);
    fangOut.scale.setScalar(1.24);
    fang.add(fangOut);
    diagonalBadge.add(fang);
  }

  root.add(diagonalBadge);
  return { root, diagonalBadge };
}

/**
 * Item 5: Faixa Vermelha Piscante de Zona de Perigo no Chão (Modo Motoboy)
 * Indica exatamente a área onde o bote do Caramelo vai atingir, piscando cada vez mais rápido!
 */
export interface DangerGroundStripRig {
  root: THREE.Group;
  fillMat: THREE.MeshBasicMaterial;
  borderMat: THREE.MeshBasicMaterial;
  chevronMat: THREE.MeshBasicMaterial;
}

export function buildDangerLaneGroundStrip(): DangerGroundStripRig {
  const root = new THREE.Group();
  root.name = 'CarameloDangerGroundStrip';
  root.visible = false;

  const stripW = 2.36;
  const stripL = 6.2;

  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldCurvatureToMaterial(fillMat);

  const borderMat = new THREE.MeshBasicMaterial({
    color: 0xff2a2a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  applyWorldCurvatureToMaterial(borderMat);

  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  applyWorldCurvatureToMaterial(chevronMat);

  const fillGeo = new THREE.PlaneGeometry(stripW, stripL, 2, 8);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.034;
  root.add(fillMesh);

  // Bordas laterais e frontais demarcando nitidamente a zona real de impacto
  const sideGeo = new THREE.PlaneGeometry(0.14, stripL, 1, 8);
  sideGeo.rotateX(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(sideGeo, borderMat);
    rail.position.set(s * (stripW * 0.5 - 0.07), 0.036, 0);
    root.add(rail);
  }

  const capGeo = new THREE.PlaneGeometry(stripW, 0.16);
  capGeo.rotateX(-Math.PI / 2);
  for (const zCap of [-stripL * 0.5 + 0.08, stripL * 0.5 - 0.08]) {
    const cap = new THREE.Mesh(capGeo, borderMat);
    cap.position.set(0, 0.036, zCap);
    root.add(cap);
  }

  // Chevrons diagonais de alerta dentro da faixa de perigo
  const chevArmGeo = new THREE.PlaneGeometry(0.95, 0.18);
  chevArmGeo.rotateX(-Math.PI / 2);
  for (const zOff of [-1.85, 0.0, 1.85]) {
    const chevGroup = new THREE.Group();
    chevGroup.position.set(0, 0.038, zOff);
    const leftArm = new THREE.Mesh(chevArmGeo, chevronMat);
    leftArm.position.set(-0.36, 0, 0);
    leftArm.rotation.y = 0.48;
    const rightArm = new THREE.Mesh(chevArmGeo, chevronMat);
    rightArm.position.set(0.36, 0, 0);
    rightArm.rotation.y = -0.48;
    chevGroup.add(leftArm, rightArm);
    root.add(chevGroup);
  }

  return { root, fillMat, borderMat, chevronMat };
}

/**
 * Item 7: Cédula 3D Individual Flutuante Acima da Cabeça do Motoboy na Coleta
 * Sobe suavemente com rotação leve e desaparece gradualmente (fade-out limpo)!
 */
export interface FloatingHeadBanknoteRig {
  root: THREE.Group;
  setAppearance: (hexColor: number, opacity: number) => void;
}

let _sharedFloatingNoteGeos: {
  noteGeo: THREE.BoxGeometry;
  bandGeo: THREE.BoxGeometry;
  outGeo: THREE.BoxGeometry;
} | null = null;

export function buildFloatingHeadBanknote(): FloatingHeadBanknoteRig {
  if (!_sharedFloatingNoteGeos) {
    _sharedFloatingNoteGeos = {
      noteGeo: new THREE.BoxGeometry(0.44, 0.018, 0.23),
      bandGeo: new THREE.BoxGeometry(0.11, 0.022, 0.236),
      outGeo: new THREE.BoxGeometry(0.475, 0.032, 0.262),
    };
  }
  const root = new THREE.Group();
  root.visible = false;

  const noteMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    fog: false,
  });
  const bandMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    fog: false,
  });
  const outMat = new THREE.MeshBasicMaterial({
    color: 0x0d0b0a,
    side: THREE.BackSide,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    fog: false,
  });

  const noteMesh = new THREE.Mesh(_sharedFloatingNoteGeos.noteGeo, noteMat);
  const bandMesh = new THREE.Mesh(_sharedFloatingNoteGeos.bandGeo, bandMat);
  const outMesh = new THREE.Mesh(_sharedFloatingNoteGeos.outGeo, outMat);
  root.add(noteMesh, bandMesh, outMesh);

  const setAppearance = (hexColor: number, opacity: number) => {
    const a = THREE.MathUtils.clamp(opacity, 0, 1);
    noteMat.color.setHex(hexColor);
    noteMat.opacity = a;
    bandMat.opacity = a;
    outMat.opacity = a * 0.92;
  };

  return { root, setAppearance };
}

/**
 * Item 6: Sequência Final Cômica e Cinematográfica (Briga Cartoon na Nuvem de Poeira Branca + Peças da Moto Voando!)
 */
export interface BrawlFlyingPart {
  group: THREE.Group;
  kind: 'wheel_front' | 'wheel_rear' | 'crate' | 'handlebar' | 'muffler' | 'fender';
  radius: number;
  restitution: number;
}

export interface CartoonBrawlFinaleRig {
  root: THREE.Group;
  dustCloudGroup: THREE.Group;
  dustPuffs: Array<{
    group: THREE.Group;
    mat: THREE.MeshToonMaterial;
    outMat: THREE.MeshBasicMaterial;
    orbitAngle: number;
    orbitRadius: number;
    orbitHeight: number;
    speed: number;
    baseScale: number;
  }>;
  comicSpikes: THREE.Mesh[];
  flyingParts: BrawlFlyingPart[];
}

export function buildCartoonBrawlFinaleRig(): CartoonBrawlFinaleRig {
  const res = getSharedDogCollectibleRes();
  const root = new THREE.Group();
  root.name = 'CartoonBrawlFinaleRig';
  root.visible = false;

  const dustCloudGroup = new THREE.Group();
  root.add(dustCloudGroup);

  const puffGeo = new THREE.SphereGeometry(0.62, 14, 12);
  const puffOutGeo = new THREE.SphereGeometry(0.68, 12, 10);
  const dustColors = [0xffffff, 0xf8fafc, 0xfffbeb, 0xf1f5f9];
  const dustPuffs: CartoonBrawlFinaleRig['dustPuffs'] = [];

  for (let i = 0; i < 16; i++) {
    const pGroup = new THREE.Group();
    const mat = new THREE.MeshToonMaterial({
      color: dustColors[i % dustColors.length],
      transparent: true,
      opacity: 1.0,
    });
    const outMat = new THREE.MeshBasicMaterial({
      color: 0x0d0b0a,
      side: THREE.BackSide,
      transparent: true,
      opacity: 1.0,
    });
    const m = new THREE.Mesh(puffGeo, mat);
    const o = new THREE.Mesh(puffOutGeo, outMat);
    pGroup.add(m, o);
    dustCloudGroup.add(pGroup);
    dustPuffs.push({
      group: pGroup,
      mat,
      outMat,
      orbitAngle: (i / 16) * Math.PI * 2,
      orbitRadius: i < 4 ? 0.28 : 0.65 + (i % 4) * 0.24,
      orbitHeight: 0.42 + (i % 5) * 0.22,
      speed: (i % 2 === 0 ? 1 : -1) * (4.8 + (i % 4) * 1.3),
      baseScale: i < 4 ? 1.35 : 0.78 + (i % 3) * 0.24,
    });
  }

  // Estrelas / Faíscas de Impacto Cartoon + Onomatopeias "POW!", "BAM!", "BIF!" + Punhos/Botas (Referência 1!)
  const spikeGeo = new THREE.OctahedronGeometry(0.20, 0);
  const spikePalette = [0xfde047, 0xf97316, 0x38bdf8, 0xf43f5e];
  const comicSpikes: THREE.Mesh[] = [];
  for (let s = 0; s < 6; s++) {
    const sMat = new THREE.MeshBasicMaterial({ color: spikePalette[s % spikePalette.length] });
    const sMesh = new THREE.Mesh(spikeGeo, sMat);
    const sOut = new THREE.Mesh(spikeGeo, res.outlineBlackMat);
    sOut.scale.setScalar(1.22);
    sMesh.add(sOut);
    dustCloudGroup.add(sMesh);
    comicSpikes.push(sMesh);
  }

  // Onomatopeias cômicas "POW!", "BAM!", "BIF!" (Referência 1) saltando ao redor da nuvem de pancadaria!
  const createComicWordBadge = (word: string, bgHex: string, textHex: string): THREE.Mesh => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 128);

    // Explosão estrelada de fundo estilo quadrinhos
    ctx.save();
    ctx.translate(128, 64);
    ctx.beginPath();
    const pts = 14;
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? 112 : 76;
      const a = (i * Math.PI) / pts;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * (r * 0.52);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0d0b0a';
    ctx.stroke();

    ctx.font = 'italic 900 54px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#0d0b0a';
    ctx.strokeText(word, 0, 4);
    ctx.fillStyle = textHex;
    ctx.fillText(word, 0, 4);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.59), mat);
  };

  const powBadge = createComicWordBadge('POW!', '#fef08a', '#ef4444');
  const bamBadge = createComicWordBadge('BAM!', '#bbf7d0', '#16a34a');
  const bifBadge = createComicWordBadge('BIF!', '#fed7aa', '#f59e0b');
  dustCloudGroup.add(powBadge, bamBadge, bifBadge);
  comicSpikes.push(powBadge, bamBadge, bifBadge);

  // Punhos e botas cartoon saindo da nuvem de poeira (Referência 1!)
  const bootMat = new THREE.MeshToonMaterial({ color: 0x78350f });
  const skinFistMat = new THREE.MeshToonMaterial({ color: 0xfdba74 });
  for (let lIdx = 0; lIdx < 2; lIdx++) {
    const limbMesh = new THREE.Mesh(
      lIdx === 0
        ? new THREE.BoxGeometry(0.32, 0.22, 0.44)
        : new THREE.SphereGeometry(0.20, 10, 8),
      lIdx === 0 ? bootMat : skinFistMat
    );
    const lOut = new THREE.Mesh(limbMesh.geometry, res.outlineBlackMat);
    lOut.scale.setScalar(1.14);
    limbMesh.add(lOut);
    dustCloudGroup.add(limbMesh);
    comicSpikes.push(limbMesh);
  }

  // Peças Icônicas da Moto Voando com Direção e Quique Convincente!
  const tireMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
  const chromeMat = new THREE.MeshToonMaterial({ color: 0xe2e8f0 });
  const crateRedMat = new THREE.MeshToonMaterial({ color: 0xef4444 });
  const crateYellowMat = new THREE.MeshToonMaterial({ color: 0xfacc15 });
  const fenderBlueMat = new THREE.MeshToonMaterial({ color: 0x2563eb });

  const addPartOutline = (mesh: THREE.Mesh, scale = 1.12) => {
    const out = new THREE.Mesh(mesh.geometry, res.outlineBlackMat);
    out.scale.setScalar(scale);
    mesh.add(out);
  };

  const buildWheelPart = (kind: 'wheel_front' | 'wheel_rear'): BrawlFlyingPart => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.10, 10, 20), tireMat);
    addPartOutline(tire, 1.10);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.08, 12), chromeMat);
    rim.rotation.x = Math.PI / 2;
    g.add(tire, rim);
    root.add(g);
    return { group: g, kind, radius: 0.38, restitution: 0.68 };
  };

  const crateG = new THREE.Group();
  const crateBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.48), crateRedMat);
  addPartOutline(crateBody, 1.09);
  const crateLid = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.52), crateYellowMat);
  crateLid.position.y = 0.24;
  addPartOutline(crateLid, 1.09);
  crateG.add(crateBody, crateLid);
  root.add(crateG);

  const barG = new THREE.Group();
  const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 8), chromeMat);
  barTube.rotation.z = Math.PI / 2;
  addPartOutline(barTube, 1.18);
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.16, 8), tireMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.x = side * 0.34;
    barG.add(grip);
  }
  barG.add(barTube);
  root.add(barG);

  const mufflerG = new THREE.Group();
  const mufflerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.56, 10), chromeMat);
  mufflerBody.rotation.z = Math.PI / 2;
  addPartOutline(mufflerBody, 1.12);
  mufflerG.add(mufflerBody);
  root.add(mufflerG);

  const fenderG = new THREE.Group();
  const fenderBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.46), fenderBlueMat);
  addPartOutline(fenderBody, 1.12);
  fenderG.add(fenderBody);
  root.add(fenderG);

  const flyingParts: BrawlFlyingPart[] = [
    buildWheelPart('wheel_front'),
    buildWheelPart('wheel_rear'),
    { group: crateG, kind: 'crate', radius: 0.26, restitution: 0.52 },
    { group: barG, kind: 'handlebar', radius: 0.16, restitution: 0.56 },
    { group: mufflerG, kind: 'muffler', radius: 0.14, restitution: 0.50 },
    { group: fenderG, kind: 'fender', radius: 0.14, restitution: 0.48 },
  ];

  return { root, dustCloudGroup, dustPuffs, comicSpikes, flyingParts };
}

/**
 * Item 11: Caramelo Ambiente Cartoon Esparso nas Calçadas (apenas 2 unidades bem espaçadas no mapa,
 * preservando a presença charmosa deles no bairro sem jamais agrupar vários cachorros!)
 */
export function buildSparseSidewalkCarameloProp(): { root: THREE.Group; tailPivot: THREE.Group } {
  const root = new THREE.Group();
  root.name = 'SparseSidewalkCaramelo';

  const whiteOutlineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.BackSide,
  });
  const coatMat = new THREE.MeshToonMaterial({ color: 0xd97706 });
  const chestMat = new THREE.MeshToonMaterial({ color: 0xfbbf24 });
  const noseMat = new THREE.MeshToonMaterial({ color: 0x1e293b });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.28, 6, 10), coatMat);
  body.position.set(0, 0.28, 0);
  body.rotation.x = -0.52;
  const bodyOut = new THREE.Mesh(body.geometry, whiteOutlineMat);
  bodyOut.scale.setScalar(1.10);
  body.add(bodyOut);
  root.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), chestMat);
  chest.position.set(0, 0.34, 0.10);
  root.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), coatMat);
  head.position.set(0, 0.52, 0.14);
  const headOut = new THREE.Mesh(head.geometry, whiteOutlineMat);
  headOut.scale.setScalar(1.10);
  head.add(headOut);
  root.add(head);

  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.09, 6, 8), chestMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.49, 0.27);
  root.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), noseMat);
  nose.position.set(0, 0.51, 0.34);
  root.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.05), coatMat);
    ear.position.set(s * 0.12, 0.59, 0.11);
    ear.rotation.z = s * 0.42;
    root.add(ear);

    const fLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.26, 8), coatMat);
    fLeg.position.set(s * 0.085, 0.13, 0.14);
    root.add(fLeg);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.22, -0.16);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 6), coatMat);
  tail.position.set(0, 0.10, -0.06);
  tail.rotation.x = -0.65;
  tailPivot.add(tail);
  root.add(tailPivot);

  applyWorldCurvatureToGroup(root);
  mergeStaticMeshesInGroup(root, {
    preserveLodBuckets: false,
    bakeVertexColors: true,
    shouldSkipSubtree: (obj) => obj === tailPivot,
  });
  freezeStaticSubtreeMatrices(root, true, (obj) => obj === tailPivot);
  return { root, tailPivot };
}

// ============================================================================
// ITEM 8: NOVO SISTEMA DE MISSÕES — ZONA VERDE PISCANTE NO CHÃO + NPC CLIENTE
// ============================================================================

export interface PizzaDeliveryZoneRig {
  root: THREE.Group;
  floorZoneGroup: THREE.Group;
  floorFillMat: THREE.MeshBasicMaterial;
  floorBorderMat: THREE.MeshBasicMaterial;
  floorBeaconMat: THREE.MeshBasicMaterial;
  npcGroup: THREE.Group;
  wavingArmPivot: THREE.Group;
  catchingArmPivot: THREE.Group;
  orderBadgeMesh: THREE.Mesh;
  deliveredBadgeMesh: THREE.Mesh;
}

let sharedPizzaZoneBadges: {
  orderMat: THREE.MeshBasicMaterial;
  deliveredMat: THREE.MeshBasicMaterial;
} | null = null;

function getSharedPizzaZoneBadges() {
  if (sharedPizzaZoneBadges) return sharedPizzaZoneBadges;

  const makeBadgeTex = (topText: string, subText: string, bgStart: string, bgEnd: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 320, 128);

    const grad = ctx.createLinearGradient(0, 8, 0, 120);
    grad.addColorStop(0, bgStart);
    grad.addColorStop(1, bgEnd);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(10, 10, 300, 108, 28);
    ctx.fill();

    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#0d0b0a';
    ctx.lineWidth = 7;
    ctx.strokeText(topText, 160, 48);
    ctx.fillText(topText, 160, 48);

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 24px sans-serif';
    ctx.strokeText(subText, 160, 88);
    ctx.fillText(subText, 160, 88);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  };

  sharedPizzaZoneBadges = {
    orderMat: makeBadgeTex('🍕 PEDIDO AQUI!', 'ENTREGAR PIZZA', '#22c55e', '#15803d'),
    deliveredMat: makeBadgeTex('🍕 ENTREGUE!', '+BÔNUS VIP!', '#f59e0b', '#b45309'),
  };
  return sharedPizzaZoneBadges;
}

export function buildPizzaDeliveryZoneRig(
  side: 'left' | 'right',
  variantIdx = 0
): PizzaDeliveryZoneRig {
  const root = new THREE.Group();
  root.name = `PizzaDeliveryZone_${side}_${variantIdx}`;
  root.visible = false;

  const sideSign = side === 'left' ? -1 : 1;
  // 1) Área Verde Piscante no Chão na faixa da rua próxima à casa (x = ±3.15m)
  const floorZoneGroup = new THREE.Group();
  floorZoneGroup.position.set(sideSign * 3.15, 0.032, 0);
  root.add(floorZoneGroup);

  const floorFillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const floorBorderMat = new THREE.MeshBasicMaterial({
    color: 0x86efac,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const floorBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const zoneW = 2.85;
  const zoneL = 6.2;
  const fillPlane = new THREE.Mesh(new THREE.PlaneGeometry(zoneW, zoneL), floorFillMat);
  fillPlane.rotation.x = -Math.PI * 0.5;
  floorZoneGroup.add(fillPlane);

  // Moldura verde luminosa piscante no asfalto
  const bThick = 0.16;
  const leftEdge = new THREE.Mesh(new THREE.PlaneGeometry(bThick, zoneL), floorBorderMat);
  leftEdge.rotation.x = -Math.PI * 0.5;
  leftEdge.position.set(-zoneW * 0.5, 0.004, 0);
  const rightEdge = new THREE.Mesh(new THREE.PlaneGeometry(bThick, zoneL), floorBorderMat);
  rightEdge.rotation.x = -Math.PI * 0.5;
  rightEdge.position.set(zoneW * 0.5, 0.004, 0);
  const frontEdge = new THREE.Mesh(new THREE.PlaneGeometry(zoneW, bThick), floorBorderMat);
  frontEdge.rotation.x = -Math.PI * 0.5;
  frontEdge.position.set(0, 0.004, zoneL * 0.5);
  const backEdge = new THREE.Mesh(new THREE.PlaneGeometry(zoneW, bThick), floorBorderMat);
  backEdge.rotation.x = -Math.PI * 0.5;
  backEdge.position.set(0, 0.004, -zoneL * 0.5);
  floorZoneGroup.add(leftEdge, rightEdge, frontEdge, backEdge);

  // Halo vertical suave demarcando a área de entrega
  const beaconCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.35, 1.15, 18, 1, true),
    floorBeaconMat
  );
  beaconCylinder.position.set(0, 0.58, 0);
  floorZoneGroup.add(beaconCylinder);

  // 2) NPC Cliente Cartoon esperando na calçada em frente à casa (com BORDAS BRANCAS estilo cartoon!)
  const npcGroup = new THREE.Group();
  npcGroup.position.set(sideSign * 5.65, 0.16, 0);
  // Olha em direção à rua e ao motoboy que vem se aproximando
  npcGroup.rotation.y = side === 'left' ? Math.PI * 0.35 : -Math.PI * 0.35;
  root.add(npcGroup);

  const whiteOutlineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.BackSide,
  });

  const shirtPalette = [0xef4444, 0x3b82f6, 0xf59e0b, 0xec4899, 0x8b5cf6, 0x10b981];
  const pantsPalette = [0x1e3a8a, 0x334155, 0x475569, 0x78350f];
  const skinPalette = [0xfdba74, 0xd97706, 0xfed7aa, 0x92400e];

  const shirtMat = new THREE.MeshToonMaterial({
    color: shirtPalette[variantIdx % shirtPalette.length],
  });
  const pantsMat = new THREE.MeshToonMaterial({
    color: pantsPalette[variantIdx % pantsPalette.length],
  });
  const skinMat = new THREE.MeshToonMaterial({
    color: skinPalette[variantIdx % skinPalette.length],
  });
  const hairMat = new THREE.MeshToonMaterial({ color: 0x1e1b18 });
  const shoeMat = new THREE.MeshToonMaterial({ color: 0xf8fafc });

  const addWhiteOutlinedMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    outScale = 1.12
  ) => {
    const m = new THREE.Mesh(geo, mat);
    const hull = new THREE.Mesh(geo, whiteOutlineMat);
    hull.scale.setScalar(outScale);
    m.add(hull);
    parent.add(m);
    return m;
  };

  // Pernas e tênis
  for (const s of [-1, 1]) {
    const leg = addWhiteOutlinedMesh(
      new THREE.CapsuleGeometry(0.085, 0.42, 6, 8),
      pantsMat,
      npcGroup
    );
    leg.position.set(s * 0.12, 0.36, 0);

    const shoe = addWhiteOutlinedMesh(
      new THREE.BoxGeometry(0.14, 0.10, 0.24),
      shoeMat,
      npcGroup
    );
    shoe.position.set(s * 0.12, 0.06, 0.04);
  }

  // Tronco
  const torso = addWhiteOutlinedMesh(
    new THREE.CapsuleGeometry(0.19, 0.38, 8, 12),
    shirtMat,
    npcGroup,
    1.10
  );
  torso.position.set(0, 0.88, 0);

  // Cabeça e Cabelo/Boné
  const head = addWhiteOutlinedMesh(
    new THREE.SphereGeometry(0.185, 12, 10),
    skinMat,
    npcGroup,
    1.11
  );
  head.position.set(0, 1.34, 0);

  const hair = addWhiteOutlinedMesh(
    new THREE.SphereGeometry(0.192, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
    npcGroup,
    1.08
  );
  hair.position.set(0, 1.36, -0.01);

  // Braço que acena pedindo a pizza!
  const wavingArmPivot = new THREE.Group();
  wavingArmPivot.userData.noStaticMerge = true;
  wavingArmPivot.position.set(-sideSign * 0.24, 1.06, 0);
  npcGroup.add(wavingArmPivot);
  const waveArm = addWhiteOutlinedMesh(
    new THREE.CapsuleGeometry(0.068, 0.34, 6, 8),
    skinMat,
    wavingArmPivot
  );
  waveArm.position.set(0, 0.20, 0);

  // Segundo braço pronto para receber a caixa de pizza
  const catchingArmPivot = new THREE.Group();
  catchingArmPivot.userData.noStaticMerge = true;
  catchingArmPivot.position.set(sideSign * 0.24, 1.04, 0);
  npcGroup.add(catchingArmPivot);
  const catchArm = addWhiteOutlinedMesh(
    new THREE.CapsuleGeometry(0.068, 0.32, 6, 8),
    skinMat,
    catchingArmPivot
  );
  catchArm.position.set(0, -0.14, 0.10);
  catchArm.rotation.x = -0.65;

  // Placa Flutuante de Pedido / Entrega Concluída acima do NPC
  const badges = getSharedPizzaZoneBadges();
  const badgePlaneGeo = new THREE.PlaneGeometry(1.55, 0.62);
  const orderBadgeMesh = new THREE.Mesh(badgePlaneGeo, badges.orderMat);
  orderBadgeMesh.position.set(sideSign * 4.85, 2.25, 0);
  root.add(orderBadgeMesh);

  const deliveredBadgeMesh = new THREE.Mesh(badgePlaneGeo, badges.deliveredMat);
  deliveredBadgeMesh.position.set(sideSign * 4.85, 2.35, 0);
  deliveredBadgeMesh.visible = false;
  root.add(deliveredBadgeMesh);

  applyWorldCurvatureToGroup(root);
  mergeStaticMeshesInGroup(floorZoneGroup, { preserveLodBuckets: false });
  mergeStaticMeshesInGroup(npcGroup, { preserveLodBuckets: false });

  return {
    root,
    floorZoneGroup,
    floorFillMat,
    floorBorderMat,
    floorBeaconMat,
    npcGroup,
    wavingArmPivot,
    catchingArmPivot,
    orderBadgeMesh,
    deliveredBadgeMesh,
  };
}

/* =========================================================================================
 * VILA TROPICAL PRAIA (MAPA 2: ORLA DE COPACABANA & MAR CARIOCA) BUILDERS & SCENERY
 * ========================================================================================= */

const condoSlabMat = new THREE.MeshStandardMaterial({
  color: 0xf1f5f9,
  roughness: 0.48,
  metalness: 0.06,
  fog: false,
});

const condoWarmCreamMat = new THREE.MeshStandardMaterial({
  color: 0xfef3c7,
  roughness: 0.52,
  metalness: 0.05,
  fog: false,
});

const condoBalconyGlassMat = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  roughness: 0.22,
  metalness: 0.25,
  fog: false,
});

const condoDarkWindowMat = new THREE.MeshStandardMaterial({
  color: 0x1e3a5f,
  roughness: 0.3,
  metalness: 0.2,
  fog: false,
});

/**
 * Builds a Rio Coastal Condominium Apartment Building ("Prédios de Condomínio Diferentes")
 */
export function buildCoastalCondominiumBuilding(
  variantIndex: number,
  maxAnisotropy = 4,
  isDistantHorizon = false,
): THREE.Group {
  const group = new THREE.Group();
  const v = ((variantIndex % 4) + 4) % 4;
  group.name = `Coastal_Condominium_${v}`;

  const facadeTex = getCoastalCondoFacadeTexture(v, maxAnisotropy);
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.08,
    fog: true,
  });

  const W = v === 0 ? 8.8 : v === 1 ? 9.2 : v === 2 ? 8.4 : 8.8;
  const D = 6.8;
  const H = v === 0 ? 25.0 : v === 1 ? 21.5 : v === 2 ? 23.0 : 18.5;

  // 1. Base Arquitetônica Cartoon com Textura de Fachada, Molduras Quentes e Vitrines Térreas
  // (substituindo paredes cinzas lisas por acabamento detalhado de orla carioca!)
  const foundation = new THREE.Mesh(sharedGeos.tallBox, facadeMat);
  foundation.scale.set(W + 0.16, 16.0, D + 0.16);
  foundation.position.set(0, -8.0, 0);
  group.add(foundation);

  for (const bandY of [0.15, -2.8, -5.8]) {
    const baseCornice = new THREE.Mesh(sharedGeos.unitBox, condoWarmCreamMat);
    baseCornice.scale.set(W + 0.56, 0.42, D + 0.56);
    baseCornice.position.set(0, bandY, 0);
    group.add(baseCornice);
  }
  if (!isDistantHorizon) {
    // Vitrines azuis e floreiras tropicais na base voltada para a avenida da praia (+X e +Z)
    const lobbyGlass = new THREE.Mesh(sharedGeos.unitBox, condoBalconyGlassMat);
    lobbyGlass.scale.set(0.24, 2.2, D * 0.68);
    lobbyGlass.position.set(W * 0.5 + 0.12, -1.35, 0);
    group.add(lobbyGlass);
  }

  // 2. Main Residential Apartment Tower Shaft
  const mainShaft = new THREE.Mesh(sharedGeos.tallBox, facadeMat);
  mainShaft.scale.set(W, H, D);
  mainShaft.position.set(0, H * 0.5, 0);
  group.add(mainShaft);

  const slabMat = v % 2 === 0 ? condoSlabMat : condoWarmCreamMat;

  // 3. Projecting 3D Coastal Balconies ("Varandas de Condomínio" usando smallBox 12-tri super leve)
  if (!isDistantHorizon) {
    const numBalconyFloors = v === 3 ? 5 : 6;
    const floorStepY = (H - 2.6) / numBalconyFloors;

    for (let fl = 1; fl <= numBalconyFloors; fl++) {
      const by = fl * floorStepY + 0.6;

      // Beach-facing (+X) projecting concrete balcony slab & glass railing
      const beachSlab = new THREE.Mesh(sharedGeos.smallBox, slabMat);
      beachSlab.scale.set(0.68, 0.32, D * 0.78);
      beachSlab.position.set(W * 0.5 + 0.24, by, 0);
      beachSlab.userData.lod2MaxNode = true;
      group.add(beachSlab);

      const beachRail = new THREE.Mesh(sharedGeos.smallBox, condoBalconyGlassMat);
      beachRail.scale.set(0.12, 0.58, D * 0.76);
      beachRail.position.set(W * 0.5 + 0.52, by + 0.42, 0);
      beachRail.userData.lod2MaxNode = true;
      group.add(beachRail);

      // Camera-facing (+Z) twin recessed window & balcony ledges
      for (const bx of [-W * 0.25, W * 0.25]) {
        const frontBalcony = new THREE.Mesh(sharedGeos.smallBox, slabMat);
        frontBalcony.scale.set(W * 0.34, 0.30, 0.58);
        frontBalcony.position.set(bx, by, D * 0.5 + 0.20);
        frontBalcony.userData.lod2MaxNode = true;
        group.add(frontBalcony);

        const frontWindow = new THREE.Mesh(sharedGeos.smallBox, condoDarkWindowMat);
        frontWindow.scale.set(W * 0.28, floorStepY * 0.50, 0.14);
        frontWindow.position.set(bx, by + floorStepY * 0.34, D * 0.5 + 0.05);
        frontWindow.userData.lod2MaxNode = true;
        group.add(frontWindow);
      }
    }
  }

  // 4. Clean Full-Width Flat Modernist Roofline Cornice Cap
  const roofCornice = new THREE.Mesh(sharedGeos.unitBox, slabMat);
  roofCornice.scale.set(W + 0.52, 0.68, D + 0.52);
  roofCornice.position.set(0, H + 0.34, 0);
  group.add(roofCornice);

  if (isDistantHorizon) {
    applyWorldCurvatureToGroup(group);
  } else {
    applyWorldCurvatureToGroup(group, {
      minFog: 0.04,
      maxFog: 0.26,
      clearHeightY: 36.0,
    });
  }
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: true });
  // Otimização Casca Frontal nos condomínios da esquerda (remove lado externo -X, base -Y e fundo -Z no horizonte)
  stripHiddenCorridorFacesFromGroup(
    group,
    isDistantHorizon
      ? [
          [-1, 0, 0],
          [0, 0, -1],
          [0, -1, 0],
        ]
      : [
          [-1, 0, 0],
          [0, -1, 0],
        ],
  );
  return group;
}

/**
 * Builds the Distant Bay Condominium Skyline starting strictly BEYOND the scrolling hillside condo row
 */
export function buildCoastalHorizonCitySkyline(maxAnisotropy = 4): {
  group: THREE.Group;
  update: (elapsed: number, playerX: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Rio_Coastal_Condominium_Bay_Skyline';

  const condoSpecs = [
    { x: -27.5, z: -168, baseY: -1.4, variant: 0, scale: 0.72, hMult: 0.78 },
    { x: -20.5, z: -178, baseY: -1.4, variant: 1, scale: 0.64, hMult: 0.68 },
    { x: -14.0, z: -188, baseY: -1.4, variant: 2, scale: 0.56, hMult: 0.58 },
    { x: -8.5, z: -198, baseY: -1.4, variant: 0, scale: 0.48, hMult: 0.50 },
  ];

  for (let i = 0; i < condoSpecs.length; i++) {
    const spec = condoSpecs[i];
    const bldg = buildCoastalCondominiumBuilding(spec.variant, maxAnisotropy, true);
    bldg.scale.set(spec.scale, spec.scale * spec.hMult, spec.scale);
    bldg.position.set(spec.x, spec.baseY, spec.z);
    bldg.rotation.y = 0.18;
    bldg.updateMatrix();
    bldg.matrixAutoUpdate = false;
    group.add(bldg);
  }
  group.updateMatrix();
  group.matrixAutoUpdate = false;

  return {
    group,
    update: (_elapsed: number, _playerX: number) => {},
  };
}

const coastalWallStoneMat = new THREE.MeshStandardMaterial({
  color: 0xe9b872,
  roughness: 0.76,
  metalness: 0.04,
});

const coastalWallCapMat = new THREE.MeshStandardMaterial({
  color: 0xd97706,
  roughness: 0.72,
  metalness: 0.05,
});

const benchWoodMat = new THREE.MeshStandardMaterial({
  color: 0xc27838,
  roughness: 0.72,
  metalness: 0.05,
});

const trashBinBodyMat = new THREE.MeshStandardMaterial({
  color: 0x27272a,
  roughness: 0.65,
  metalness: 0.25,
});

const palmTrunkRingMat = new THREE.MeshStandardMaterial({
  color: 0x784421,
  roughness: 0.85,
  metalness: 0.03,
});

const palmTrunkDarkMat = new THREE.MeshStandardMaterial({
  color: 0x5c3216,
  roughness: 0.88,
  metalness: 0.02,
});

const palmFrondBrightMat = new THREE.MeshStandardMaterial({
  color: 0x22c55e,
  roughness: 0.58,
  metalness: 0.04,
});
palmFrondBrightMat.userData.isPalmFrondMat = true;

const palmFrondDeepMat = new THREE.MeshStandardMaterial({
  color: 0x15803d,
  roughness: 0.62,
  metalness: 0.04,
});
palmFrondDeepMat.userData.isPalmFrondMat = true;

const coconutBrownMat = new THREE.MeshStandardMaterial({
  color: 0x451a03,
  roughness: 0.8,
});

const lifeguardWoodMat = new THREE.MeshStandardMaterial({
  color: 0xb4692e,
  roughness: 0.76,
  metalness: 0.05,
});

const lifeguardRoofWoodMat = new THREE.MeshStandardMaterial({
  color: 0x8c4a1c,
  roughness: 0.8,
  metalness: 0.04,
});

const beachPoleWhiteMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  roughness: 0.4,
  metalness: 0.2,
});

const umbrellaStripePalettes: Array<[number, number]> = [
  [0xef4444, 0xffffff], // Red & White
  [0x0284c7, 0xffffff], // Cobalt Ocean Blue & White
  [0xfacc15, 0x16a34a], // Brasil Yellow & Green
  [0x06b6d4, 0xffffff], // Tropical Turquoise & White
  [0xf97316, 0xfffbeb], // Sunset Tangerine & Cream
  [0x2563eb, 0xfacc15], // Royal Blue & Sun Gold
];

/**
 * Builds a Tall, Curved Tropical Coconut Palm Tree ("Palmeira / Coqueiro da Praia")
 */
export function buildCoastalCoconutPalm(
  variantIndex = 0,
  scale = 1.0,
  leanX = 0.22,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Coastal_Coconut_Palm_${variantIndex}`;

  const geos = getSculptedTreeGeos();

  const rootCollar = new THREE.Mesh(geos.canopyLobe, palmTrunkDarkMat);
  rootCollar.scale.set(0.42 * scale, 0.17 * scale, 0.42 * scale);
  rootCollar.position.set(0, 0.08 * scale, 0);
  tagTreeMeshForCartoonInk(rootCollar);
  group.add(rootCollar);

  const segCount = 8;
  let curX = 0;
  let curY = 0;
  let curZ = 0;
  const zLean = ((variantIndex % 3) - 1) * 0.05;

  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const segH = 0.84 * scale;
    const r = (0.26 - t * 0.10) * scale;

    const segMesh = new THREE.Mesh(
      geos.palmBarkRing,
      i % 2 === 0 ? palmTrunkRingMat : palmTrunkDarkMat,
    );
    segMesh.scale.set(r, segH, r);
    segMesh.position.set(curX, curY + segH * 0.48, curZ);
    segMesh.rotation.y = i * 0.42 + variantIndex * 0.2;
    segMesh.rotation.z = -leanX * (t * 0.72 + 0.16);
    segMesh.rotation.x = zLean * t;
    tagTreeMeshForCartoonInk(segMesh);
    group.add(segMesh);

    curX += Math.sin(leanX * (t * 0.72 + 0.16)) * (segH * 0.94);
    curY += Math.cos(leanX * (t * 0.72 + 0.16)) * (segH * 0.94);
    curZ -= Math.sin(zLean * t) * (segH * 0.85);
  }

  // Sculpted coconut cluster at the crown heart
  for (let c = 0; c < 5; c++) {
    const a = (c / 5) * Math.PI * 2 + variantIndex * 0.35;
    const nut = new THREE.Mesh(sharedGeos.sphere, coconutBrownMat);
    nut.scale.set(0.19 * scale, 0.23 * scale, 0.19 * scale);
    nut.position.set(
      curX + Math.cos(a) * 0.24 * scale,
      curY - 0.12 * scale,
      curZ + Math.sin(a) * 0.24 * scale,
    );
    tagTreeMeshForCartoonInk(nut);
    group.add(nut);
  }

  // Dual-tier Articulated Sculpted Palm Crown
  const crownPivot = new THREE.Group();
  crownPivot.position.set(curX, curY + 0.05 * scale, curZ);
  crownPivot.userData.isPalmCrown = true;
  crownPivot.userData.baseRotZ = -leanX * 0.45;
  crownPivot.rotation.z = -leanX * 0.45;

  const numFronds = 10;
  for (let f = 0; f < numFronds; f++) {
    const isUpper = f % 2 === 0;
    const angle = (f / numFronds) * Math.PI * 2 + (isUpper ? 0.18 : 0.5) + (variantIndex % 2) * 0.25;
    const frondMat = isUpper ? palmFrondBrightMat : palmFrondDeepMat;

    const frond = new THREE.Mesh(geos.palmFrond, frondMat);
    const fScale = (isUpper ? 0.92 : 1.12) * scale;
    frond.scale.set(fScale, fScale, fScale * 1.06);
    frond.rotation.y = angle;
    frond.rotation.z = isUpper ? 0.36 : -0.02;
    frond.rotation.x = isUpper ? 0.09 : -0.09;
    tagTreeMeshForCartoonInk(frond, true);
    crownPivot.add(frond);
  }

  group.add(crownPivot);
  return group;
}

/**
 * Builds a Dynamic Coastal Wooden-Support Outdoor Billboard
 */
export function buildWoodenBeachBillboard(
  variantIndex = 0,
  side: 'left' | 'right' = 'right',
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Wooden_Beach_Billboard_${side}_${variantIndex}`;

  const boardW = 4.55;
  const boardH = 2.32;
  const postH = 2.85;
  const postSpanX = boardW * 0.62;

  for (const px of [-postSpanX * 0.5, postSpanX * 0.5]) {
    const baseBlock = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
    baseBlock.scale.set(0.42, 0.36, 0.56);
    baseBlock.position.set(px, 0.18, 0);
    group.add(baseBlock);

    const timberPost = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
    timberPost.scale.set(0.26, postH + boardH * 0.85, 0.26);
    timberPost.position.set(px, (postH + boardH * 0.85) * 0.5, -0.14);
    group.add(timberPost);

    const rearStrut = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
    rearStrut.scale.set(0.20, postH * 1.18, 0.20);
    rearStrut.position.set(px, postH * 0.52, -0.78);
    rearStrut.rotation.x = 0.42;
    group.add(rearStrut);

    const kneeBrace = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
    kneeBrace.scale.set(0.16, 1.15, 0.16);
    kneeBrace.position.set(px + (px < 0 ? 0.38 : -0.38), postH - 0.32, -0.14);
    kneeBrace.rotation.z = px < 0 ? -0.68 : 0.68;
    group.add(kneeBrace);
  }

  for (const cy of [1.15, postH - 0.12]) {
    const crossBeam = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
    crossBeam.scale.set(postSpanX + 0.65, 0.22, 0.24);
    crossBeam.position.set(0, cy, -0.14);
    group.add(crossBeam);
  }

  const boardPivot = new THREE.Group();
  boardPivot.position.set(0, postH + boardH * 0.5, 0.06);
  boardPivot.userData.isDynamicBillboard = true;
  boardPivot.userData.billboardPhase = variantIndex * 1.25 + (side === 'right' ? 0.0 : 1.5);

  const woodFrameOuter = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
  woodFrameOuter.scale.set(boardW + 0.38, boardH + 0.36, 0.22);
  boardPivot.add(woodFrameOuter);

  const woodFrameInner = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
  woodFrameInner.scale.set(boardW + 0.14, boardH + 0.14, 0.26);
  boardPivot.add(woodFrameInner);

  const adTex = createBillboardAdTexture(variantIndex, maxAnisotropy);
  const adMat = new THREE.MeshBasicMaterial({
    map: adTex,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldCurvatureToMaterial(adMat);

  const adPlaneFront = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), adMat);
  adPlaneFront.position.set(0, 0, 0.15);
  adPlaneFront.userData.noCartoonOutline = true;
  boardPivot.add(adPlaneFront);

  const woodCatwalk = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
  woodCatwalk.scale.set(boardW + 0.25, 0.14, 0.52);
  woodCatwalk.position.set(0, -boardH * 0.5 - 0.22, 0.18);
  boardPivot.add(woodCatwalk);

  for (const lx of [-boardW * 0.32, 0, boardW * 0.32]) {
    const lightArm = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    lightArm.scale.set(0.08, 0.36, 0.52);
    lightArm.position.set(lx, boardH * 0.5 + 0.24, 0.22);
    lightArm.rotation.x = 0.32;
    boardPivot.add(lightArm);

    const lightHood = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
    lightHood.scale.set(0.34, 0.12, 0.24);
    lightHood.position.set(lx, boardH * 0.5 + 0.36, 0.44);
    boardPivot.add(lightHood);
  }

  group.add(boardPivot);
  group.rotation.y = side === 'right' ? -0.36 : 0.36;
  return group;
}

function buildSingleBrazilianKiteWithRabiola(
  parentGroup: THREE.Group,
  _handX: number,
  _handY: number,
  _handZ: number,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  texVariant: number,
  maxAnisotropy = 4,
  facingSign = 1,
): void {
  const kitePivot = new THREE.Group();
  kitePivot.position.set(anchorX, anchorY, anchorZ);
  kitePivot.userData.isDynamicBeachKite = true;
  kitePivot.userData.kiteVariant = texVariant;
  kitePivot.userData.baseX = anchorX;
  kitePivot.userData.baseY = anchorY;
  kitePivot.userData.baseZ = anchorZ;
  kitePivot.userData.noCartoonOutline = true;
  kitePivot.userData.lod1MaxNode = true;

  const key = ((texVariant % 6) + 6) % 6;
  const kiteTex = createCartoonKiteTexture(key, maxAnisotropy);
  const kiteCanopyMat = new THREE.MeshBasicMaterial({
    map: kiteTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
  });

  const isHexPipa = key === 0 || key === 1 || key === 3 || key === 5;
  const canopyW = isHexPipa ? 2.28 : 2.52;
  const canopyH = isHexPipa ? 2.48 : 2.28;
  const canopyMesh = new THREE.Mesh(new THREE.PlaneGeometry(canopyW, canopyH), kiteCanopyMat);
  canopyMesh.rotation.y = -0.18 * facingSign;
  canopyMesh.rotation.x = 0.22;
  canopyMesh.userData.noCartoonOutline = true;
  canopyMesh.userData.keepVisibleAtAllLods = true;
  kitePivot.add(canopyMesh);

  const ribbonTailGroup = new THREE.Group();
  ribbonTailGroup.position.set(0, -canopyH * 0.45, 0);
  ribbonTailGroup.userData.isKiteRibbonGroup = true;
  ribbonTailGroup.userData.keepVisibleAtAllLods = true;
  canopyMesh.add(ribbonTailGroup);

  const rabiolaLen = 3.45;
  const rabiolaGeo = new THREE.PlaneGeometry(0.56, rabiolaLen, 1, 10);
  rabiolaGeo.translate(0, -rabiolaLen * 0.5, 0);

  const rabiolaTex = createKiteRabiolaTexture(key, maxAnisotropy);
  const rabiolaMat = new THREE.MeshBasicMaterial({
    map: rabiolaTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
  });
  rabiolaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = worldCurveUniforms.uPalmWindTime;
    shader.uniforms.uRibbonSeed = { value: key * 1.15 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uRibbonSeed;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float trailFrac = clamp(-position.y / 3.45, 0.0, 1.0);
        float waveX = sin(trailFrac * 8.2 - uWindTime * 9.0 + uRibbonSeed) * 0.52 * pow(trailFrac, 1.15) + trailFrac * 0.48;
        float waveZ = cos(trailFrac * 6.5 - uWindTime * 7.4 + uRibbonSeed * 1.3) * 0.24 * trailFrac;
        transformed.x += waveX;
        transformed.z += waveZ;`,
      );
  };
  rabiolaMat.customProgramCacheKey = () => `kite-rabiola-main-${key}`;
  applyWorldCurvatureToMaterial(rabiolaMat);

  const rabiolaMesh = new THREE.Mesh(rabiolaGeo, rabiolaMat);
  rabiolaMesh.rotation.z = 0.18 * facingSign;
  rabiolaMesh.userData.noCartoonOutline = true;
  rabiolaMesh.userData.keepVisibleAtAllLods = true;
  ribbonTailGroup.add(rabiolaMesh);

  parentGroup.add(kitePivot);
}

/**
 * Builds the Left Sidewalk Retaining Wall Segment ("Muro de Contenção com Escadaria e Grafite")
 */
export function buildLeftCoastalRetainingWallSegment(
  variantIndex: number,
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Left_Coastal_Retaining_Wall_${variantIndex}`;
  group.userData.keepAllMeshesVisible = true;

  const segLenZ = 15.6;
  const wallH = 2.45;
  const wallThick = 1.15;

  const wallPal = FAVELA_PALETTES[variantIndex % 4];
  const wallTex = getFavelaHouseTexture(wallPal.wall, wallPal.trim, true, maxAnisotropy, variantIndex + 20);
  const texturedWallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.04,
  });

  const mainWall = new THREE.Mesh(sharedGeos.unitBox, texturedWallMat);
  mainWall.scale.set(wallThick, wallH, segLenZ);
  mainWall.position.set(-wallThick * 0.5, wallH * 0.5, 0);
  group.add(mainWall);

  const topCap = new THREE.Mesh(sharedGeos.unitBox, coastalWallCapMat);
  topCap.scale.set(wallThick + 0.24, 0.26, segLenZ);
  topCap.position.set(-wallThick * 0.5, wallH + 0.13, 0);
  group.add(topCap);

  // Pilastras coloniais creme e floreiras tropicais ao longo da base do muro
  for (const pz of [-6.8, -2.2, 2.2, 6.8]) {
    const pilaster = new THREE.Mesh(sharedGeos.unitBox, condoWarmCreamMat);
    pilaster.scale.set(0.28, wallH + 0.18, 0.55);
    pilaster.position.set(0.06, wallH * 0.5, pz);
    group.add(pilaster);
  }

  // Escadaria colonial em terracota e madeira quente (substituindo blocos cinzas!)
  const stairStartZ = 1.2;
  for (let s = 0; s < 6; s++) {
    const stepY = 0.35 + s * 0.38;
    const stepZ = stairStartZ - s * 0.68;
    const stepMesh = new THREE.Mesh(sharedGeos.unitBox, sharedMats.clayBrick);
    stepMesh.scale.set(1.25, 0.36, 0.68);
    stepMesh.position.set(-0.45, stepY, stepZ);
    stepMesh.userData.lod2MaxNode = true;
    group.add(stepMesh);

    const baluster = new THREE.Mesh(sharedGeos.unitBox, condoWarmCreamMat);
    baluster.scale.set(0.24, stepY + 0.52, 0.72);
    baluster.position.set(0.08, (stepY + 0.52) * 0.5, stepZ);
    baluster.userData.lod2MaxNode = true;
    group.add(baluster);
  }

  // Street-art graffiti mural
  const gamefyTex = createRioWallGraffitiTexture(maxAnisotropy);
  const gamefyMat = new THREE.MeshBasicMaterial({
    map: gamefyTex,
    transparent: true,
    alphaTest: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWorldCurvatureToMaterial(gamefyMat);

  const muralPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.15, 2.34), gamefyMat);
  muralPlane.rotation.y = Math.PI / 2;
  muralPlane.position.set(0.04, 1.32, 4.75);
  muralPlane.userData.noCartoonOutline = true;
  group.add(muralPlane);

  // Wooden park bench
  if (variantIndex % 2 === 0) {
    const benchGroup = new THREE.Group();
    benchGroup.position.set(0.62, 0, -4.5);

    const seat = new THREE.Mesh(sharedGeos.unitBox, benchWoodMat);
    seat.scale.set(0.68, 0.1, 2.15);
    seat.position.set(0, 0.48, 0);
    benchGroup.add(seat);

    const back = new THREE.Mesh(sharedGeos.unitBox, benchWoodMat);
    back.scale.set(0.1, 0.48, 2.15);
    back.position.set(-0.28, 0.76, 0);
    back.rotation.z = 0.12;
    benchGroup.add(back);

    for (const lz of [-0.88, 0, 0.88]) {
      const legF = new THREE.Mesh(sharedGeos.unitBox, benchWoodMat);
      legF.scale.set(0.12, 0.48, 0.12);
      legF.position.set(0.22, 0.24, lz);
      benchGroup.add(legF);

      const legB = new THREE.Mesh(sharedGeos.unitBox, benchWoodMat);
      legB.scale.set(0.12, 0.48, 0.12);
      legB.position.set(-0.22, 0.24, lz);
      benchGroup.add(legB);
    }
    group.add(benchGroup);
  }

  // Trash bin
  const binGroup = new THREE.Group();
  binGroup.position.set(0.45, 0, -2.35);
  const binBody = new THREE.Mesh(sharedGeos.unitBox, trashBinBodyMat);
  binBody.scale.set(0.58, 0.96, 0.62);
  binBody.position.set(0, 0.48, 0);
  binBody.userData.lod2MaxNode = true;
  binGroup.add(binBody);

  const binLid = new THREE.Mesh(sharedGeos.unitBox, sharedMats.darkMetal);
  binLid.scale.set(0.64, 0.1, 0.68);
  binLid.position.set(0, 0.98, 0);
  binLid.userData.lod2MaxNode = true;
  binGroup.add(binLid);
  group.add(binGroup);

  // Left palm
  const leftPalm = buildCoastalCoconutPalm(variantIndex, 0.94, 0.14);
  leftPalm.position.set(0.55, 0, -6.2);
  group.add(leftPalm);

  addCartoonOutlinesToGroup(group);

  if (variantIndex === 0) {
    buildSingleBrazilianKiteWithRabiola(
      group,
      -1.2,
      3.6,
      -1.8,
      -1.4,
      12.8,
      -1.2,
      1,
      maxAnisotropy,
      -1,
    );
  }

  applyWorldCurvatureToGroup(group);
  return group;
}

function buildBeachUmbrellaSet(variantIndex: number): THREE.Group {
  const group = new THREE.Group();
  const [colA, colB] = umbrellaStripePalettes[variantIndex % umbrellaStripePalettes.length];
  const matA = new THREE.MeshStandardMaterial({ color: colA, roughness: 0.55 });
  const matB = new THREE.MeshStandardMaterial({ color: colB, roughness: 0.55 });

  const shadow = new THREE.Mesh(sharedGeos.contactShadow, sharedMats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.55, 1.55, 1);
  shadow.position.set(0, 0.03, 0);
  group.add(shadow);

  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.rotation.z = ((variantIndex % 3) - 1) * 0.12;
  umbrellaPivot.rotation.x = ((variantIndex % 2) - 0.5) * 0.1;

  const pole = new THREE.Mesh(sharedGeos.cylinder, beachPoleWhiteMat);
  pole.scale.set(0.055, 2.35, 0.055);
  pole.position.set(0, 1.15, 0);
  umbrellaPivot.add(pole);

  const numPanels = 8;
  const radius = 1.62;
  for (let p = 0; p < numPanels; p++) {
    const a = (p / numPanels) * Math.PI * 2;
    const panel = new THREE.Mesh(sharedGeos.unitBox, p % 2 === 0 ? matA : matB);
    panel.scale.set(radius * 0.62, 0.09, radius * 0.44);
    panel.position.set(Math.cos(a) * radius * 0.46, 2.18, Math.sin(a) * radius * 0.46);
    panel.rotation.y = -a;
    panel.rotation.z = -0.32;
    panel.userData.keepVisibleAtAllLods = true;
    umbrellaPivot.add(panel);
  }

  const cap = new THREE.Mesh(sharedGeos.cone, matA);
  cap.scale.set(0.28, 0.22, 0.28);
  cap.position.set(0, 2.38, 0);
  umbrellaPivot.add(cap);

  group.add(umbrellaPivot);

  const chairColors = [0x0284c7, 0xef4444, 0xfacc15];
  for (const sideDir of [-1, 1]) {
    const chairMat = new THREE.MeshStandardMaterial({
      color: chairColors[(variantIndex + (sideDir > 0 ? 1 : 0)) % chairColors.length],
      roughness: 0.6,
    });
    const chair = new THREE.Group();
    chair.position.set(sideDir * 0.72, 0.18, 0.15);
    chair.rotation.y = 0.35 + sideDir * 0.12;

    const seat = new THREE.Mesh(sharedGeos.unitBox, chairMat);
    seat.scale.set(0.56, 0.08, 1.05);
    seat.position.set(0, 0.06, 0);
    seat.userData.lod2MaxNode = true;
    chair.add(seat);

    const backrest = new THREE.Mesh(sharedGeos.unitBox, chairMat);
    backrest.scale.set(0.56, 0.62, 0.08);
    backrest.position.set(0, 0.32, -0.45);
    backrest.rotation.x = -0.45;
    backrest.userData.lod2MaxNode = true;
    chair.add(backrest);

    group.add(chair);
  }

  return group;
}

function buildBeachTentGazebo(variantIndex: number): THREE.Group {
  const group = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: variantIndex % 2 === 0 ? 0x0ea5e9 : 0xfacc15,
    roughness: 0.55,
  });

  const W = 2.55;
  const H = 2.25;
  for (const lx of [-W * 0.46, W * 0.46]) {
    for (const lz of [-W * 0.46, W * 0.46]) {
      const leg = new THREE.Mesh(sharedGeos.cylinder, beachPoleWhiteMat);
      leg.scale.set(0.045, H, 0.045);
      leg.position.set(lx, H * 0.5, lz);
      group.add(leg);
    }
  }

  const roof = new THREE.Mesh(sharedGeos.cone, canopyMat);
  roof.scale.set(W * 0.82, 0.95, W * 0.82);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.set(0, H + 0.42, 0);
  roof.userData.keepVisibleAtAllLods = true;
  group.add(roof);

  const towelMat = new THREE.MeshStandardMaterial({
    color: variantIndex % 2 === 0 ? 0xf43f5e : 0x06b6d4,
    roughness: 0.8,
  });
  const towel = new THREE.Mesh(sharedGeos.unitBox, towelMat);
  towel.scale.set(1.25, 0.04, 1.75);
  towel.position.set(0, 0.04, 0);
  towel.userData.lod2MaxNode = true;
  group.add(towel);

  return group;
}

/**
 * Builds the Iconic Elevated Wooden Lifeguard Tower ("Posto Salva-Vidas de Madeira")
 */
export function buildWoodenLifeguardTower(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Wooden_Beach_Lifeguard_Tower';

  const stiltH = 2.45;
  const deckW = 2.65;
  const deckD = 2.65;

  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.95, 0.95]) {
      const stilt = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
      stilt.scale.set(0.24, stiltH + 0.6, 0.24);
      stilt.position.set(sx, (stiltH - 0.3) * 0.5, sz);
      stilt.userData.keepVisibleAtAllLods = true;
      group.add(stilt);
    }
  }

  for (const sz of [-0.95, 0.95]) {
    for (const dir of [-1, 1]) {
      const brace = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
      brace.scale.set(2.45, 0.14, 0.14);
      brace.position.set(0, stiltH * 0.52, sz);
      brace.rotation.z = dir * 0.68;
      brace.userData.lod2MaxNode = true;
      group.add(brace);
    }
  }
  for (const sx of [-0.95, 0.95]) {
    for (const dir of [-1, 1]) {
      const brace = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
      brace.scale.set(0.14, 0.14, 2.45);
      brace.position.set(sx, stiltH * 0.52, 0);
      brace.rotation.x = dir * 0.68;
      brace.userData.lod2MaxNode = true;
      group.add(brace);
    }
  }

  const deckPlatform = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
  deckPlatform.scale.set(deckW, 0.24, deckD);
  deckPlatform.position.set(0, stiltH, 0);
  deckPlatform.userData.keepVisibleAtAllLods = true;
  group.add(deckPlatform);

  const railH = 0.82;
  for (const rx of [-deckW * 0.46, deckW * 0.46]) {
    for (const rz of [-deckD * 0.46, deckD * 0.46]) {
      const post = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
      post.scale.set(0.14, railH, 0.14);
      post.position.set(rx, stiltH + railH * 0.5, rz);
      post.userData.lod2MaxNode = true;
      group.add(post);
    }
  }
  for (const rz of [-deckD * 0.46, deckD * 0.46]) {
    const railBar = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
    railBar.scale.set(deckW, 0.12, 0.12);
    railBar.position.set(0, stiltH + railH, rz);
    railBar.userData.lod2MaxNode = true;
    group.add(railBar);
  }
  for (const rx of [-deckW * 0.46, deckW * 0.46]) {
    const railBar = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
    railBar.scale.set(0.12, 0.12, deckD);
    railBar.position.set(rx, stiltH + railH, 0);
    railBar.userData.lod2MaxNode = true;
    group.add(railBar);
  }

  const cabW = 1.82;
  const cabH = 1.95;
  const cabD = 1.82;
  const cabin = new THREE.Mesh(sharedGeos.unitBox, lifeguardWoodMat);
  cabin.scale.set(cabW, cabH, cabD);
  cabin.position.set(0, stiltH + cabH * 0.5 + 0.1, 0);
  cabin.userData.keepVisibleAtAllLods = true;
  group.add(cabin);

  const winFront = new THREE.Mesh(sharedGeos.unitBox, condoDarkWindowMat);
  winFront.scale.set(cabW * 0.65, 0.68, cabD + 0.08);
  winFront.position.set(0, stiltH + cabH * 0.64, 0);
  group.add(winFront);

  const winSide = new THREE.Mesh(sharedGeos.unitBox, condoDarkWindowMat);
  winSide.scale.set(cabW + 0.08, 0.68, cabD * 0.65);
  winSide.position.set(0, stiltH + cabH * 0.64, 0);
  group.add(winSide);

  const roofBaseY = stiltH + cabH + 0.12;
  const roofL = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
  roofL.scale.set(1.55, 0.18, 2.45);
  roofL.position.set(-0.62, roofBaseY + 0.28, 0);
  roofL.rotation.z = 0.36;
  roofL.userData.keepVisibleAtAllLods = true;
  group.add(roofL);

  const roofR = new THREE.Mesh(sharedGeos.unitBox, lifeguardRoofWoodMat);
  roofR.scale.set(1.55, 0.18, 2.45);
  roofR.position.set(0.62, roofBaseY + 0.28, 0);
  roofR.rotation.z = -0.36;
  roofR.userData.keepVisibleAtAllLods = true;
  group.add(roofR);

  return group;
}

let sharedSandDriftRoadMat: THREE.MeshBasicMaterial | null = null;
function getSharedSandDriftRoadMat(maxAnisotropy = 4): THREE.MeshBasicMaterial {
  if (!sharedSandDriftRoadMat) {
    const driftTex = createBlownSandRoadDriftTexture(maxAnisotropy);
    sharedSandDriftRoadMat = new THREE.MeshBasicMaterial({
      map: driftTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    applyWorldCurvatureToMaterial(sharedSandDriftRoadMat);
  }
  return sharedSandDriftRoadMat;
}

function buildBeachKiteAndSoftFocusBeachgoers(
  variantIndex: number,
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Beach_Kite_And_Beachgoers_${variantIndex}`;
  group.userData.keepAllMeshesVisible = true;
  group.userData.noCartoonOutline = true;

  const sandYAtX = (x: number) => Math.min(0.08, -(x - 9.85) * 0.03);

  const personX = 16.55 + (variantIndex % 3) * 0.55;
  const personZ = -1.2 + (variantIndex % 2) * 2.4;

  const shirtColors = [0xff4d6d, 0x00b4d8, 0xffbe0b, 0x8338ec, 0x06d6a0, 0xfb5607];
  const shortsColors = [0x1d3557, 0xf1faee, 0x2b2d42, 0x023e8a, 0x3a0ca3, 0x118ab2];

  const createSoftFocusPerson = (
    px: number,
    pz: number,
    shirtHex: number,
    shortsHex: number,
    isFlyingKite: boolean,
    scale = 1.0,
  ) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, sandYAtX(px), pz);
    pGroup.scale.setScalar(scale);
    pGroup.userData.noCartoonOutline = true;

    const shells: Array<[number, number, boolean]> = [
      [1.0, 0.76, false],
      [1.46, 0.28, true],
    ];
    for (const [shellScale, shellOpacity, isOuterBokeh] of shells) {
      const skinMat = new THREE.MeshBasicMaterial({
        color: 0xd99b72,
        transparent: true,
        opacity: shellOpacity,
        depthWrite: false,
      });
      const shirtMat = new THREE.MeshBasicMaterial({
        color: shirtHex,
        transparent: true,
        opacity: shellOpacity,
        depthWrite: false,
      });
      const shortsMat = new THREE.MeshBasicMaterial({
        color: shortsHex,
        transparent: true,
        opacity: shellOpacity,
        depthWrite: false,
      });

      const torso = new THREE.Mesh(sharedGeos.cylinder, shirtMat);
      torso.scale.set(0.14 * shellScale, 0.42 * shellScale, 0.11 * shellScale);
      torso.position.set(0, 0.88, 0);
      torso.userData.noCartoonOutline = true;
      torso.userData.lod2MaxNode = isOuterBokeh;
      pGroup.add(torso);

      const shorts = new THREE.Mesh(sharedGeos.unitBox, shortsMat);
      shorts.scale.set(0.26 * shellScale, 0.24 * shellScale, 0.19 * shellScale);
      shorts.position.set(0, 0.56, 0);
      shorts.userData.noCartoonOutline = true;
      shorts.userData.lod2MaxNode = isOuterBokeh;
      pGroup.add(shorts);

      for (const lx of [-0.07, 0.07]) {
        const leg = new THREE.Mesh(sharedGeos.cylinder, skinMat);
        leg.scale.set(0.055 * shellScale, 0.46, 0.055 * shellScale);
        leg.position.set(lx, 0.24, 0);
        leg.userData.noCartoonOutline = true;
        leg.userData.lod2MaxNode = isOuterBokeh;
        pGroup.add(leg);
      }

      const head = new THREE.Mesh(sharedGeos.sphere, skinMat);
      head.scale.setScalar(0.145 * shellScale);
      head.position.set(0, 1.28, 0);
      head.userData.noCartoonOutline = true;
      head.userData.lod2MaxNode = isOuterBokeh;
      pGroup.add(head);

      if (isFlyingKite && !isOuterBokeh) {
        const arm = new THREE.Mesh(sharedGeos.cylinder, skinMat);
        arm.scale.set(0.048 * shellScale, 0.42, 0.048 * shellScale);
        arm.position.set(0.16, 1.18, -0.05);
        arm.rotation.z = -0.52;
        arm.userData.noCartoonOutline = true;
        arm.userData.lod2MaxNode = true;
        pGroup.add(arm);
      }
    }
    return pGroup;
  };

  const kiteFlyer = createSoftFocusPerson(
    personX,
    personZ,
    shirtColors[variantIndex % shirtColors.length],
    shortsColors[variantIndex % shortsColors.length],
    true,
    0.95,
  );
  group.add(kiteFlyer);

  const companionX = personX + 1.15;
  const companionZ = personZ + 2.2;
  const companion = createSoftFocusPerson(
    companionX,
    companionZ,
    shirtColors[(variantIndex + 2) % shirtColors.length],
    shortsColors[(variantIndex + 3) % shortsColors.length],
    true,
    0.9,
  );
  group.add(companion);

  if (variantIndex % 2 === 0) {
    const kiteVariants = [1, 0, 2];
    const slotIdx = (variantIndex >> 1) % kiteVariants.length;
    buildSingleBrazilianKiteWithRabiola(
      group,
      personX + 0.35,
      sandYAtX(personX) + 1.28,
      personZ - 0.05,
      13.2 + slotIdx * 1.4,
      12.6 + slotIdx * 3.2,
      personZ - 1.5,
      kiteVariants[slotIdx],
      maxAnisotropy,
      1,
    );
  }

  return group;
}

export function buildBeachfrontPropCluster(variantIndex: number, maxAnisotropy = 4): THREE.Group {
  const group = new THREE.Group();
  group.name = `Beachfront_Prop_Cluster_${variantIndex}`;
  group.userData.keepAllMeshesVisible = true;

  const sandYAtX = (x: number) => Math.min(0.08, -(x - 9.85) * 0.03);

  const sandDriftRoadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 15.2, 2, 2),
    getSharedSandDriftRoadMat(maxAnisotropy),
  );
  sandDriftRoadMesh.rotation.x = -Math.PI / 2;
  sandDriftRoadMesh.position.set(6.25, 0.238, 0);
  sandDriftRoadMesh.userData.noCartoonOutline = true;
  sandDriftRoadMesh.userData.lod2MaxNode = true;
  group.add(sandDriftRoadMesh);

  for (const bz of [-5.2, 0.0, 5.2]) {
    const bollardRoad = new THREE.Mesh(sharedGeos.cylinder, lifeguardWoodMat);
    bollardRoad.scale.set(0.11, 0.68, 0.11);
    bollardRoad.position.set(6.36, 0.45, bz);
    bollardRoad.userData.lod2MaxNode = true;
    group.add(bollardRoad);

    const bollardSand = new THREE.Mesh(sharedGeos.cylinder, coastalWallStoneMat);
    bollardSand.scale.set(0.1, 0.56, 0.1);
    bollardSand.position.set(9.78, 0.38, bz + 2.6);
    bollardSand.userData.lod2MaxNode = true;
    group.add(bollardSand);
  }

  if (variantIndex % 3 === 0) {
    const beachBillboard = buildWoodenBeachBillboard(variantIndex, 'right', maxAnisotropy);
    beachBillboard.scale.setScalar(0.84);
    beachBillboard.position.set(10.05, 0.08, 3.6);
    beachBillboard.rotation.y = -0.34;
    group.add(beachBillboard);
  }

  const palmX = 10.85 + (variantIndex % 2) * 0.95;
  const promenadePalm = buildCoastalCoconutPalm(
    variantIndex,
    1.04 + (variantIndex % 3) * 0.07,
    0.26,
  );
  promenadePalm.position.set(palmX, sandYAtX(palmX), -2.4);
  group.add(promenadePalm);

  if (variantIndex % 2 === 1) {
    const palm2X = 13.05;
    const sandPalm = buildCoastalCoconutPalm(variantIndex + 3, 0.92, -0.16);
    sandPalm.position.set(palm2X, sandYAtX(palm2X), 4.4);
    group.add(sandPalm);
  }

  const umb1X = 12.6 + (variantIndex % 3) * 0.75;
  const umb1 = buildBeachUmbrellaSet(variantIndex * 2);
  umb1.position.set(umb1X, sandYAtX(umb1X), 2.8);
  group.add(umb1);

  const umb2X = 14.45 + ((variantIndex + 1) % 3) * 0.65;
  const umb2 = buildBeachUmbrellaSet(variantIndex * 2 + 1);
  umb2.position.set(umb2X, sandYAtX(umb2X), -3.6);
  group.add(umb2);

  if (variantIndex % 3 === 0) {
    const towerX = 15.85;
    const lifeguardTower = buildWoodenLifeguardTower();
    lifeguardTower.position.set(towerX, sandYAtX(towerX), 0.8);
    lifeguardTower.rotation.y = -0.16;
    group.add(lifeguardTower);
  } else if (variantIndex % 3 === 1) {
    const tentX = 15.25;
    const beachTent = buildBeachTentGazebo(variantIndex);
    beachTent.position.set(tentX, sandYAtX(tentX), 1.6);
    beachTent.rotation.y = 0.22;
    group.add(beachTent);
  }

  addCartoonOutlinesToGroup(group);

  const kiteAndBeachgoers = buildBeachKiteAndSoftFocusBeachgoers(variantIndex, maxAnisotropy);
  group.add(kiteAndBeachgoers);

  applyWorldCurvatureToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: true });
  // Otimização Casca Frontal na orla direita: remove fundo voltado ao oceano (+X) e faces inferiores (-Y)
  stripHiddenCorridorFacesFromGroup(group, [
    [1, 0, 0],
    [0, -1, 0],
  ]);
  return group;
}

/**
 * Builds the Complete Right-Side Golden Beach Sand, Dynamic Animated Ocean with Shimmering Solar Reflection
 */
export function buildBeachSandAndOceanBackdrop(maxAnisotropy = 4): {
  group: THREE.Group;
  sandTex: THREE.CanvasTexture;
  update: (elapsed: number, moveZ: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Rio_Golden_Beach_And_Dynamic_Ocean';

  const sandTex = createGoldenBeachSandTexture(maxAnisotropy);
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04,
    fog: false,
  });
  applyWorldCurvatureToMaterial(sandMat);

  const sandGeo = new THREE.PlaneGeometry(38.0, 330.0, 18, 72);
  sandGeo.rotateX(-Math.PI / 2);
  const sandPos = sandGeo.attributes.position;
  for (let i = 0; i < sandPos.count; i++) {
    const lx = sandPos.getX(i);
    const lz = sandPos.getZ(i);
    const bayCurveX = -Math.pow(Math.max(0, -lz - 20.0) / 235.0, 1.35) * 2.8;
    const worldX = 27.0 + lx + bayCurveX;
    const slopeY = Math.min(0.1, -(worldX - 9.85) * 0.03);
    sandPos.setX(i, lx + bayCurveX);
    sandPos.setY(i, slopeY);
  }
  sandGeo.computeVertexNormals();

  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.position.set(27.0, 0, -142.0);
  sandMesh.updateMatrix();
  sandMesh.matrixAutoUpdate = false;
  group.add(sandMesh);

  const oceanUniforms = {
    uTime: { value: 0 },
    uWorldCurveY: worldCurveUniforms.uWorldCurveY,
    uWorldCurveX: worldCurveUniforms.uWorldCurveX,
    uCurveStartZ: worldCurveUniforms.uCurveStartZ,
    uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
    uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
    uSunsetOrangeMix: worldCurveUniforms.uSunsetOrangeMix,
    uNightDarknessMix: worldCurveUniforms.uNightDarknessMix,
    uSunWorldPos: worldCurveUniforms.uSunWorldPos,
    uSunActiveOpacity: worldCurveUniforms.uSunActiveOpacity,
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    depthWrite: true,
    fog: false,
    vertexShader: `
      uniform float uTime;
      uniform float uWorldCurveY;
      uniform float uWorldCurveX;
      uniform float uCurveStartZ;
      uniform float uLadeiraSlope;
      uniform float uRoadWindPhase;
      varying vec3 vOceanWorldPos;
      varying float vShoreDist;
      varying float vWaveCrest;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);

        float bayShiftX = -pow(max(0.0, -wp.z - 20.0) / 235.0, 1.35) * 2.8;
        float shorelineX = 17.8 + bayShiftX;
        float shoreDist = wp.x - shorelineX;
        vShoreDist = shoreDist;

        float swellEnv = smoothstep(-2.0, 10.0, shoreDist);
        float wave1 = sin(wp.x * 0.28 + wp.z * 0.09 + uTime * 2.15) * 0.18 * swellEnv;
        float wave2 = cos(wp.x * 0.16 - wp.z * 0.14 + uTime * 1.55) * 0.13 * swellEnv;
        float surfSurge = sin(shoreDist * 0.65 + uTime * 2.6 + sin(wp.z * 0.08) * 1.4) * 0.06;
        vWaveCrest = (wave1 + wave2) / max(0.01, 0.31 * swellEnv);

        wp.y += wave1 + wave2 + surfSurge;
        vOceanWorldPos = wp.xyz;

        float curveDist = max(0.0, -(wp.z - uCurveStartZ));
        float curveDistSq = curveDist * curveDist;
        float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
        float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
        float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;

        float heatMask = smoothstep(85.0, 165.0, curveDist);
        float heatWaveY = sin(wp.x * 0.38 + wp.z * 0.15 - uTime * 5.2) * 0.24 * heatMask;
        float heatWaveX = cos(wp.z * 0.22 + uTime * 4.4) * 0.32 * heatMask;

        wp.y -= uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope - heatWaveY;
        wp.x += uWorldCurveX * curveDistSq + sCurveNear + sCurveFar + heatWaveX;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunWorldPos;
      uniform float uSunActiveOpacity;
      varying vec3 vOceanWorldPos;
      varying float vShoreDist;
      varying float vWaveCrest;
      ${GLSL_TROPICAL_CINEMATIC_GRADE}

      void main() {
        float distZ = max(0.0, -vOceanWorldPos.z);
        float horizonHeat = smoothstep(80.0, 175.0, distZ);
        float heatShimmer = sin(vOceanWorldPos.z * 0.45 - uTime * 6.2 + vOceanWorldPos.x * 0.3) * 0.55 * horizonHeat;

        float zWave = sin(vOceanWorldPos.z * 0.095 + uTime * 0.75) * 1.05
                    + cos(vOceanWorldPos.z * 0.21 - uTime * 1.15) * 0.45;
        float swash = sin(uTime * 2.2 + vOceanWorldPos.z * 0.06) * 0.85;
        float d = vShoreDist + zWave + swash + heatShimmer * 0.35;

        if (d < -1.35) discard;

        vec3 shallowTurquoise = vec3(0.16, 0.78, 0.89);
        vec3 midAquaCyan      = vec3(0.02, 0.62, 0.82);
        vec3 richCerulean     = vec3(0.02, 0.43, 0.74);
        vec3 deepCobaltBlue   = vec3(0.02, 0.28, 0.58);

        vec3 waterCol = mix(shallowTurquoise, midAquaCyan, smoothstep(0.0, 6.5, d));
        waterCol = mix(waterCol, richCerulean, smoothstep(5.5, 16.0, d));
        waterCol = mix(waterCol, deepCobaltBlue, smoothstep(14.0, 42.0, d));

        float wavePhase1 = sin(d * 0.68 + uTime * 2.4 + sin(vOceanWorldPos.z * 0.11) * 1.6);
        float wavePhase2 = cos(vOceanWorldPos.x * 0.36 - vOceanWorldPos.z * 0.18 - uTime * 1.8);
        float crestHighlight = smoothstep(0.52, 0.88, wavePhase1 * 0.65 + wavePhase2 * 0.35);
        vec3 warmCrestRim = mix(vec3(0.24, 0.32, 0.36), vec3(0.98, 0.68, 0.25), 0.55 + 0.35 * uSunsetOrangeMix);
        waterCol = mix(waterCol, waterCol + warmCrestRim, crestHighlight * 0.62);

        float shoreEdgeFoam = smoothstep(1.95, -0.35, d);
        float breakingLine1 = smoothstep(0.72, 0.93, sin(d * 0.92 + uTime * 2.5)) * smoothstep(14.0, 1.0, d);
        float breakingLine2 = smoothstep(0.78, 0.95, cos(d * 0.52 + uTime * 1.9 - vOceanWorldPos.z * 0.08)) * smoothstep(26.0, 4.0, d) * 0.76;

        float totalFoam = clamp(shoreEdgeFoam + breakingLine1 + breakingLine2, 0.0, 1.0);
        vec3 foamColor = mix(vec3(0.98, 0.99, 1.0), vec3(1.0, 0.91, 0.74), 0.32 + 0.42 * uSunsetOrangeMix);
        vec3 finalCol = mix(waterCol, foamColor, totalFoam);

        float sunOverOceanFactor = smoothstep(18.0, 36.0, uSunWorldPos.x) * uSunActiveOpacity * (1.0 - uNightDarknessMix);
        if (sunOverOceanFactor > 0.005) {
          float camToWaterZ = max(1.0, 7.6 - vOceanWorldPos.z);
          float camToSunZ = max(1.0, 7.6 - uSunWorldPos.z);
          float rayFrac = clamp(camToWaterZ / camToSunZ, 0.24, 1.0);
          float sunCenterX = max(21.5, uSunWorldPos.x * rayFrac) + heatShimmer * 1.25;
          float distFromSunPathX = abs(vOceanWorldPos.x - sunCenterX);
          float pathWidth = mix(4.2, 16.5, clamp(distZ / 165.0, 0.0, 1.0));
          float sunPathEnvelope = exp(-pow(distFromSunPathX / max(1.0, pathWidth), 1.6)) * smoothstep(18.0, 52.0, distZ);

          float glitterWave = sin(vOceanWorldPos.z * 0.85 + uTime * 4.2 + sin(vOceanWorldPos.x * 1.4 - uTime * 2.8) * 1.8) * 0.5 + 0.5;
          float glitterFacet = smoothstep(0.24, 0.84, glitterWave * 0.65 + crestHighlight * 0.55);

          float wetSandMirror = smoothstep(5.5, -0.6, d) * exp(-pow(abs(vOceanWorldPos.x - (19.5 + heatShimmer * 0.4)) / 5.2, 1.5)) * smoothstep(22.0, 55.0, distZ);

          float totalSunReflection = clamp(sunPathEnvelope * (0.52 + 0.85 * glitterFacet) + wetSandMirror * 0.72, 0.0, 1.0) * sunOverOceanFactor;
          vec3 sunReflectDeepAmber = vec3(0.99, 0.56, 0.10);
          vec3 sunReflectBrightGold = vec3(1.0, 0.96, 0.72);
          vec3 sunReflectCol = mix(sunReflectDeepAmber, sunReflectBrightGold, clamp(glitterFacet * 0.78 + wetSandMirror * 0.5, 0.0, 1.0));
          finalCol = mix(finalCol, sunReflectCol, totalSunReflection * (0.88 + 0.12 * uSunsetOrangeMix));

          float horizonGlowMix = smoothstep(115.0, 205.0, distZ) * sunPathEnvelope * sunOverOceanFactor;
          vec3 horizonSunHaze = mix(vec3(1.0, 0.80, 0.44), vec3(1.0, 0.62, 0.20), uSunsetOrangeMix);
          finalCol = mix(finalCol, horizonSunHaze, horizonGlowMix * 0.54);
        }

        finalCol = applyTropicalCinematicGrade(finalCol);
        float alpha = smoothstep(-1.35, 0.22, d);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  const oceanGeo = new THREE.PlaneGeometry(240.0, 330.0, 54, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(126.0, -0.22, -142.0);
  oceanMesh.updateMatrix();
  oceanMesh.matrixAutoUpdate = false;
  group.add(oceanMesh);

  // Sculpted Rio Coastal Rocky Island on the Horizon
  const islandGroup = new THREE.Group();
  islandGroup.name = 'Sculpted_Coastal_Horizon_Island';
  islandGroup.position.set(66.0, -0.2, -184.0);
  islandGroup.rotation.y = -0.18;
  islandGroup.updateMatrix();
  islandGroup.matrixAutoUpdate = false;

  const islandShaderMat = createMountainSceneryShaderMat();
  const cragIslePeak = createSculptedMountainCragGeo(0.46, 1.0, 16, 10, 1.8, false);
  const cragIsleShoulder = createSculptedMountainCragGeo(0.38, 1.04, 14, 8, 3.2, false);
  const cragIsleApron = createSculptedMountainCragGeo(0.44, 1.24, 14, 8, 4.7, false);

  const islandMergedGeo = mergeMountainCragGeometries([
    { geo: cragIsleApron, x: -6.5, y: 4.2, z: 1.4, sx: 14.0, sy: 10.5, sz: 11.0, rotY: 0.45 },
    { geo: cragIsleApron, x: 5.5, y: 3.8, z: 1.0, sx: 13.5, sy: 9.2, sz: 10.5, rotY: 1.65 },
    { geo: cragIslePeak, x: 1.2, y: 9.8, z: 0.0, sx: 13.8, sy: 22.4, sz: 12.2, rotY: 0.72, rotZ: -0.04 },
    { geo: cragIsleShoulder, x: -8.6, y: 6.8, z: 0.6, sx: 11.2, sy: 15.6, sz: 10.6, rotY: 1.95, rotZ: 0.06 },
    { geo: cragIsleShoulder, x: 9.4, y: 5.6, z: -0.5, sx: 9.8, sy: 12.4, sz: 9.4, rotY: 1.15, rotZ: -0.08 },
  ]);
  cragIslePeak.dispose();
  cragIsleShoulder.dispose();
  cragIsleApron.dispose();

  const islandMassifMesh = new THREE.Mesh(islandMergedGeo, islandShaderMat);
  islandMassifMesh.matrixAutoUpdate = false;
  islandMassifMesh.updateMatrix();
  islandGroup.add(islandMassifMesh);

  const islandTreeCutoutMesh = buildMergedMountainTreeCutoutMesh([
    { x: -10.5, y: 4.2, z: 14.6, w: 12.5, h: 6.4, rotY: 0.16, rotZ: 0.05 },
    { x: -1.5, y: 4.8, z: 15.8, w: 14.2, h: 7.2, rotY: 0.0, rotZ: 0.0 },
    { x: 7.8, y: 4.0, z: 14.4, w: 12.0, h: 6.2, rotY: -0.16, rotZ: -0.05 },
  ]);
  islandGroup.add(islandTreeCutoutMesh);
  group.add(islandGroup);

  return {
    group,
    sandTex,
    update: (elapsed: number, moveZ: number) => {
      oceanUniforms.uTime.value = elapsed;
      if (moveZ > 0) {
        sandTex.offset.y = (sandTex.offset.y + moveZ / 24.0) % 1;
      }
    },
  };
}

let cachedCloudFbmNoiseTex: THREE.DataTexture | null = null;

function periodicHash21(ix: number, iy: number, period: number, seedOffset: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  const h = Math.sin(px * 127.1 + py * 311.7 + seedOffset) * 43758.5453123;
  return h - Math.floor(h);
}

function sampleTileableSmoothNoise(
  u: number,
  v: number,
  period: number,
  seedOffset: number
): number {
  const px = u * period;
  const py = v * period;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0);
  const uy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0);
  const a = periodicHash21(ix, iy, period, seedOffset);
  const b = periodicHash21(ix + 1, iy, period, seedOffset);
  const c = periodicHash21(ix, iy + 1, period, seedOffset);
  const d = periodicHash21(ix + 1, iy + 1, period, seedOffset);
  return (a + (b - a) * ux) * (1.0 - uy) + (c + (d - c) * ux) * uy;
}

function sampleTileableFbm(u: number, v: number, seedOffset: number): number {
  let sum = 0.0;
  let norm = 0.0;
  let amp = 0.52;
  let period = 6;
  for (let oct = 0; oct < 4; oct++) {
    sum +=
      amp *
      sampleTileableSmoothNoise(
        u + oct * 0.137,
        v + oct * 0.293,
        period,
        seedOffset + oct * 19.31
      );
    norm += amp;
    amp *= 0.48;
    period *= 2;
  }
  return Math.min(1.0, Math.max(0.0, sum / norm));
}

function getSharedCloudFbmNoiseTexture(): THREE.DataTexture {
  if (cachedCloudFbmNoiseTex) return cachedCloudFbmNoiseTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(sampleTileableFbm(u, v, 0.0) * 255);
      data[idx + 1] = Math.round(sampleTileableFbm(u, v, 47.7) * 255);
      data[idx + 2] = Math.round(sampleTileableFbm(u, v, 113.3) * 255);
      data[idx + 3] = Math.round(sampleTileableFbm(u, v, 197.9) * 255);
    }
  }
  const tex = new THREE.DataTexture(
    data,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedCloudFbmNoiseTex = tex;
  return tex;
}

/**
 * Builds the 3D Vaulted Overhead & Horizon Cloud Canopy ("nuvens desse mapa da praia")
 * Callable for BOTH Mapa da Favela and Mapa da Praia!
 */
export function buildVaultedCloudCanopy(): {
  mesh: THREE.Mesh;
  update: (elapsed: number, effSunset: number, effNight: number) => void;
} {
  const cloudNoiseTex = getSharedCloudFbmNoiseTexture();
  const cloudFlowUniforms = {
    uTime: { value: 0 },
    uCloudNoiseTex: { value: cloudNoiseTex },
    uSunWorldPos: { value: new THREE.Vector3(-102.0, 99.0, -252.0) },
    uCloudTopColor: { value: new THREE.Color('#FFFFFF') },
    uCloudMidColor: { value: new THREE.Color('#E0F2FE') },
    uCloudShadowColor: { value: new THREE.Color('#7DD3FC') },
    uSunGlowColor: { value: new THREE.Color('#FDE68A') },
    uCloudOpacity: { value: 0.64 },
  };

  const cloudFlowShaderMat = new THREE.ShaderMaterial({
    uniforms: cloudFlowUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uCloudNoiseTex;
      uniform vec3 uSunWorldPos;
      uniform vec3 uCloudTopColor;
      uniform vec3 uCloudMidColor;
      uniform vec3 uCloudShadowColor;
      uniform vec3 uSunGlowColor;
      uniform float uCloudOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float envY = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float envX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float envelope = envY * envX;
        if (envelope <= 0.005) discard;

        float perspFreqY = mix(1.0, 2.35, vUv.y * vUv.y);
        float perspFreqX = mix(0.72, 1.65, vUv.y);
        vec2 flowCoord = vec2(
          (vUv.x - 0.5) * 6.4 * perspFreqX - uTime * 0.025,
          vUv.y * 6.2 * perspFreqY - uTime * 0.014
        );

        vec2 tiledUv = flowCoord * 0.11;
        vec2 warp1 = texture2D(uCloudNoiseTex, tiledUv + vec2(0.0, uTime * 0.0018)).rg;
        vec2 warp2 = texture2D(
          uCloudNoiseTex,
          tiledUv * 1.32 + (warp1 - 0.5) * 0.34 + vec2(0.18, -uTime * 0.0021)
        ).ba;
        vec2 warpMixed = mix(warp1, warp2, 0.55);
        float cloudField = texture2D(
          uCloudNoiseTex,
          tiledUv * 1.08 + (warpMixed - 0.5) * 0.36
        ).r;

        float waveAll = 0.5 + 0.5 * sin(vUv.y * 22.0 * perspFreqY * 0.55 + warp1.x * 2.5 - uTime * 0.08);
        float waveCross = 0.5 + 0.5 * cos(vUv.x * 9.5 - vUv.y * 8.5 + warp1.y * 2.2 - uTime * 0.05);
        float horizonBoost = smoothstep(0.42, 0.88, vUv.y) * 0.14;
        float skyCoverage = 0.74 + 0.36 * (waveAll * 0.58 + waveCross * 0.42) + horizonBoost;

        float combinedDensity = cloudField * skyCoverage;
        float density = smoothstep(0.28, 0.66, combinedDensity) * envelope;
        density = pow(density, 1.06);
        if (density <= 0.008) discard;

        float lightGrad = clamp((1.0 - vUv.y * 0.65) * 0.28 + smoothstep(0.26, 0.74, combinedDensity) * 0.72, 0.0, 1.0);
        vec3 col = mix(uCloudShadowColor, uCloudMidColor, smoothstep(0.0, 0.48, lightGrad));
        col = mix(col, uCloudTopColor, smoothstep(0.40, 0.90, lightGrad));

        float sunDist = length(vec2((vWorldPos.x - uSunWorldPos.x) * 0.65, vWorldPos.y - uSunWorldPos.y));
        float sunHalo = exp(-sunDist * 0.018);
        col = mix(col, uSunGlowColor, sunHalo * 0.52);

        float alpha = clamp(density * uCloudOpacity, 0.0, 0.64);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const cloudVaultGeo = new THREE.PlaneGeometry(460, 296, 24, 32);
  const cPos = cloudVaultGeo.attributes.position;
  const cUv = cloudVaultGeo.attributes.uv;
  for (let i = 0; i < cPos.count; i++) {
    const u = cUv.getX(i);
    const v = cUv.getY(i);
    const invV = 1.0 - v;

    const wx = (u - 0.5) * 460.0;
    const wz = invV * invV * 28.0 + 2.0 * invV * v * -256.0 + v * v * -268.0;
    const lateralDome = Math.pow((u - 0.5) * 2.0, 2.0) * 9.0 * (1.0 - v * 0.65);
    const wy = invV * invV * 34.0 + 2.0 * invV * v * 68.0 + v * v * -6.0 - lateralDome;

    cPos.setXYZ(i, wx, wy, wz);
  }
  cloudVaultGeo.computeVertexNormals();

  const cloudPanoramaMesh = new THREE.Mesh(cloudVaultGeo, cloudFlowShaderMat);
  cloudPanoramaMesh.name = 'Vaulted_Overhead_Horizon_Cloud_Canopy';
  cloudPanoramaMesh.renderOrder = 1;
  cloudPanoramaMesh.frustumCulled = false;

  const cCloudTopDay = new THREE.Color('#FFFFFF');
  const cCloudTopSunset = new THREE.Color('#FFF7ED');
  const cCloudTopNight = new THREE.Color('#93C5FD');

  const cCloudMidDay = new THREE.Color('#E0F2FE');
  const cCloudMidSunset = new THREE.Color('#FDBA74');
  const cCloudMidNight = new THREE.Color('#3B82F6');

  const cCloudShadDay = new THREE.Color('#7DD3FC');
  const cCloudShadSunset = new THREE.Color('#C2410C');
  const cCloudShadNight = new THREE.Color('#1E3A8A');

  const cCloudGlowDay = new THREE.Color('#FEF08A');
  const cCloudGlowSunset = new THREE.Color('#FEF08A');
  const cCloudGlowNight = new THREE.Color('#60A5FA');

  return {
    mesh: cloudPanoramaMesh,
    update: (elapsed: number, effSunset: number, effNight: number) => {
      cloudFlowUniforms.uTime.value = elapsed;
      cloudFlowUniforms.uCloudTopColor.value
        .copy(cCloudTopDay)
        .lerp(cCloudTopSunset, effSunset)
        .lerp(cCloudTopNight, effNight);
      cloudFlowUniforms.uCloudMidColor.value
        .copy(cCloudMidDay)
        .lerp(cCloudMidSunset, effSunset)
        .lerp(cCloudMidNight, effNight);
      cloudFlowUniforms.uCloudShadowColor.value
        .copy(cCloudShadDay)
        .lerp(cCloudShadSunset, effSunset)
        .lerp(cCloudShadNight, effNight);
      cloudFlowUniforms.uSunGlowColor.value
        .copy(cCloudGlowDay)
        .lerp(cCloudGlowSunset, effSunset)
        .lerp(cCloudGlowNight, effNight);
      cloudFlowUniforms.uCloudOpacity.value =
        (0.64 - 0.02 * effSunset) * (1.0 - effNight) + 0.38 * effNight;
    },
  };
}

/**
 * Builds the Vibrant Cinematic Low Horizon Sun, Rising Moon, and Twinkling 3D Starfield
 */
export function buildCinematicOceanHorizonSun(): {
  group: THREE.Group;
  update: (
    elapsed: number,
    preset: 'tropical_morning' | 'sunset_dramatic' | 'violet_dusk',
    autoCycle?: boolean,
  ) => { effSunset: number; effNight: number; cyclePos: number };
} {
  const group = new THREE.Group();
  group.name = 'Cinematic_Ocean_Horizon_Sun_Moon_And_Twinkling_Stars';

  const sunUniforms = {
    uTime: { value: 0 },
    uCoreColor: { value: new THREE.Color('#FFFEFA') },
    uCoronaColor: { value: new THREE.Color('#FDE68A') },
    uOuterGlowColor: { value: new THREE.Color('#FDBA74') },
    uRayIntensity: { value: 0.78 },
    uSunOpacity: { value: 1.0 },
    uMoonOpacity: { value: 0.0 },
    uStarfieldOpacity: { value: 0.0 },
    uNightMix: { value: 0.0 },
  };

  const sunGlowMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uCoronaColor;
      uniform vec3 uOuterGlowColor;
      uniform float uRayIntensity;
      uniform float uSunOpacity;
      varying vec2 vUv;

      void main() {
        if (uSunOpacity <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float rAnamorphic = length(vec2(p.x * 0.76, p.y * 1.32));

        float ray1 = sin(angle * 12.0 - uTime * 0.28) * 0.5 + 0.5;
        float ray2 = cos(angle * 18.0 + uTime * 0.22) * 0.5 + 0.5;
        float ray3 = sin(angle * 6.0 + uTime * 0.12) * 0.5 + 0.5;
        float sunburstRays = (pow(ray1, 4.0) * 0.54 + pow(ray2, 3.5) * 0.32 + pow(ray3, 2.5) * 0.24)
                            * smoothstep(0.92, 0.18, r) * uRayIntensity;

        float coreDisk = smoothstep(0.22, 0.145, r);
        float innerCorona = exp(-r * 4.2) * 0.68;
        float outerBloom = exp(-rAnamorphic * 2.1) * 0.36;

        vec3 col = mix(uOuterGlowColor, uCoronaColor, smoothstep(0.78, 0.28, rAnamorphic));
        col = mix(col, uCoreColor, clamp(coreDisk * 1.25 + sunburstRays * 0.38, 0.0, 1.0));

        float alpha = clamp(coreDisk + innerCorona * 0.66 + sunburstRays * 0.56 + outerBloom * 0.40, 0.0, 1.0)
                    * smoothstep(1.0, 0.72, r) * uSunOpacity * 0.88;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const sunQuad = new THREE.Mesh(new THREE.PlaneGeometry(112, 112), sunGlowMat);
  sunQuad.position.set(-102.0, 99.0, -252.0);
  sunQuad.rotation.y = -0.14;
  sunQuad.renderOrder = 3;
  group.add(sunQuad);

  const moonGlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sunUniforms.uTime,
      uMoonOpacity: sunUniforms.uMoonOpacity,
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uMoonOpacity;
      varying vec2 vUv;

      void main() {
        if (uMoonOpacity <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float moonDisk = smoothstep(0.185, 0.155, r);
        float crater1 = smoothstep(0.08, 0.02, length(p - vec2(-0.05, 0.04))) * 0.16;
        float crater2 = smoothstep(0.07, 0.01, length(p - vec2(0.06, -0.03))) * 0.14;
        float crater3 = smoothstep(0.05, 0.01, length(p - vec2(0.02, 0.07))) * 0.12;
        float surfaceShade = 1.0 - (crater1 + crater2 + crater3);

        float innerHalo = exp(-r * 5.2) * 0.82;
        float outerHalo = exp(-r * 2.6) * 0.45 * smoothstep(1.0, 0.1, r);

        vec3 diskCol = vec3(0.96, 0.98, 1.0) * surfaceShade;
        vec3 haloCol = vec3(0.38, 0.76, 0.98);
        vec3 col = haloCol * (outerHalo + innerHalo * 0.65) + diskCol * (moonDisk * 1.25 + innerHalo * 0.35);

        float alpha = clamp(moonDisk * 0.96 + innerHalo * 0.72 + outerHalo * 0.48, 0.0, 1.0) * uMoonOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const moonQuad = new THREE.Mesh(new THREE.PlaneGeometry(88, 88), moonGlowMat);
  moonQuad.position.set(-68.0, 95.0, -248.0);
  moonQuad.rotation.y = 0.12;
  moonQuad.renderOrder = 3;
  group.add(moonQuad);

  const cloudCanopy = buildVaultedCloudCanopy();
  group.add(cloudCanopy.mesh);

  // Twinkling 3D Starfield
  const numStars = 520;
  const starBaseQuad = new THREE.PlaneGeometry(1.0, 1.0);
  const starPosCount = starBaseQuad.attributes.position.count;
  const starPositions = new Float32Array(numStars * starPosCount * 3);
  const starUvs = new Float32Array(numStars * starPosCount * 2);
  const starSeeds = new Float32Array(numStars * starPosCount);
  const starTints = new Float32Array(numStars * starPosCount * 3);
  const starIndices: number[] = [];

  let sSeed = 9001;
  const sRand = () => {
    sSeed = (sSeed * 1664525 + 1013904223) % 4294967296;
    return sSeed / 4294967296;
  };

  for (let i = 0; i < numStars; i++) {
    const sx = (sRand() - 0.5) * 320.0;
    const sy = -12.0 + sRand() * 96.0;
    const sz = -255.0 - sRand() * 12.0;
    const starSize = 0.48 + Math.pow(sRand(), 2.0) * 0.72;
    const seedVal = sRand() * 100.0;

    const tintRoll = i % 6;
    const tr = tintRoll === 0 ? 1.0 : tintRoll === 1 ? 0.78 : 0.96;
    const tg = tintRoll === 0 ? 0.94 : tintRoll === 1 ? 0.92 : 0.98;
    const tb = tintRoll === 0 ? 0.72 : 1.0;

    for (let v = 0; v < starPosCount; v++) {
      const lx = starBaseQuad.attributes.position.getX(v) * starSize;
      const ly = starBaseQuad.attributes.position.getY(v) * starSize;
      const idx3 = (i * starPosCount + v) * 3;
      starPositions[idx3] = sx + lx;
      starPositions[idx3 + 1] = sy + ly;
      starPositions[idx3 + 2] = sz;

      starTints[idx3] = tr;
      starTints[idx3 + 1] = tg;
      starTints[idx3 + 2] = tb;

      const idx2 = (i * starPosCount + v) * 2;
      starUvs[idx2] = starBaseQuad.attributes.uv.getX(v);
      starUvs[idx2 + 1] = starBaseQuad.attributes.uv.getY(v);

      starSeeds[i * starPosCount + v] = seedVal;
    }

    const bIdx = starBaseQuad.index!.array;
    for (let k = 0; k < bIdx.length; k++) {
      starIndices.push(i * starPosCount + bIdx[k]);
    }
  }
  starBaseQuad.dispose();

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('uv', new THREE.BufferAttribute(starUvs, 2));
  starGeo.setAttribute('aStarSeed', new THREE.BufferAttribute(starSeeds, 1));
  starGeo.setAttribute('aStarTint', new THREE.BufferAttribute(starTints, 3));
  starGeo.setIndex(starIndices);

  const starfieldMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sunUniforms.uTime,
      uStarfieldOpacity: sunUniforms.uStarfieldOpacity,
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aStarSeed;
      attribute vec3 aStarTint;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vTint;
      void main() {
        vUv = uv;
        vSeed = aStarSeed;
        vTint = aStarTint;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStarfieldOpacity;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vTint;
      void main() {
        if (uStarfieldOpacity <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float speed1 = 2.6 + mod(vSeed * 1.37, 4.2);
        float speed2 = 4.5 + mod(vSeed * 2.91, 4.8);
        float twinkle = 0.28 + 0.72 * pow(0.5 + 0.5 * sin(uTime * speed1 + vSeed) * cos(uTime * speed2 * 0.5 - vSeed * 0.7), 1.5);

        float core = exp(-r * r * 14.0);
        float crossGlint = (exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 3.6) + exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 3.6)) * 0.85;
        float alpha = clamp((core * 1.2 + crossGlint) * twinkle * uStarfieldOpacity, 0.0, 1.0);
        if (alpha < 0.02) discard;

        vec3 col = mix(vTint, vec3(1.0), core * 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const starfieldMesh = new THREE.Mesh(starGeo, starfieldMat);
  group.add(starfieldMesh);

  let currentCelestialPhase = 0.0;
  let lastElapsed = 0.0;
  let presetElapsed = 0.0;
  let lastPreset: 'tropical_morning' | 'sunset_dramatic' | 'violet_dusk' = 'tropical_morning';

  const cDayCore = new THREE.Color('#FFFEFA');
  const cSunsetCore = new THREE.Color('#FFFBEB');
  const cNightCore = new THREE.Color('#F8FAFC');

  const cDayCorona = new THREE.Color('#FDE68A');
  const cSunsetCorona = new THREE.Color('#FDBA74');
  const cNightCorona = new THREE.Color('#38BDF8');

  const cDayOuter = new THREE.Color('#FCD34D');
  const cSunsetOuter = new THREE.Color('#FB923C');
  const cNightOuter = new THREE.Color('#1D4ED8');

  return {
    group,
    update: (
      elapsed: number,
      preset: 'tropical_morning' | 'sunset_dramatic' | 'violet_dusk',
      autoCycle = false,
    ) => {
      const dt = Math.max(0.001, Math.min(0.1, elapsed - lastElapsed));
      lastElapsed = elapsed;
      sunUniforms.uTime.value = elapsed;

      const targetPhase =
        preset === 'tropical_morning' ? 0.0 : preset === 'sunset_dramatic' ? 0.5 : 1.0;
      if (preset !== lastPreset) {
        lastPreset = preset;
        currentCelestialPhase = targetPhase;
        presetElapsed = 0.0;
      } else {
        currentCelestialPhase += (targetPhase - currentCelestialPhase) * Math.min(1.0, dt * 6.0);
        presetElapsed += dt * (autoCycle ? 1.65 : 1.0);
      }

      const celPose = computeCelestialSunMoonDiagonalPose(currentCelestialPhase, presetElapsed);
      sunQuad.position.set(celPose.sunX, celPose.sunY, celPose.sunZ);
      sunQuad.rotation.y = -celPose.sunX * 0.0022;
      moonQuad.position.set(celPose.moonX, celPose.moonY, celPose.moonZ);
      moonQuad.rotation.y = -celPose.moonX * 0.0022;

      const effSunset = celPose.dynamicSunsetMix;
      const effNight = celPose.dynamicNightMix;

      worldCurveUniforms.uSunsetOrangeMix.value = effSunset;
      worldCurveUniforms.uNightDarknessMix.value = effNight;

      worldCurveUniforms.uSunWorldPos.value.set(celPose.sunX, celPose.sunY, celPose.sunZ);
      worldCurveUniforms.uSunActiveOpacity.value = celPose.sunOpacity;

      sunUniforms.uSunOpacity.value = celPose.sunOpacity;
      sunUniforms.uMoonOpacity.value = celPose.moonOpacity;
      sunUniforms.uStarfieldOpacity.value = celPose.starfieldOpacity;
      sunUniforms.uNightMix.value = effNight;

      sunUniforms.uCoreColor.value
        .copy(cDayCore)
        .lerp(cSunsetCore, effSunset)
        .lerp(cNightCore, effNight);
      sunUniforms.uCoronaColor.value
        .copy(cDayCorona)
        .lerp(cSunsetCorona, effSunset)
        .lerp(cNightCorona, effNight);
      sunUniforms.uOuterGlowColor.value
        .copy(cDayOuter)
        .lerp(cSunsetOuter, effSunset)
        .lerp(cNightOuter, effNight);
      sunUniforms.uRayIntensity.value =
        (0.78 + effSunset * 0.18) * (1.0 - effNight) + 0.45 * effNight;

      cloudCanopy.update(elapsed, effSunset, effNight);

      return {
        effSunset,
        effNight,
        cyclePos: celPose.cyclePos,
      };
    },
  };
}

/**
 * Builds a Subtle, Soft-Feathered Beach Sand Breeze Transition
 */
export function buildBlownBeachSandWindEffect(): {
  group: THREE.Group;
  update: (elapsed: number, moveZ: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Blown_Beach_Sand_To_Street_Effect';

  const sandWindUniforms = {
    uTime: { value: 0 },
    uScrollZ: { value: 0 },
    uWorldCurveY: worldCurveUniforms.uWorldCurveY,
    uWorldCurveX: worldCurveUniforms.uWorldCurveX,
    uCurveStartZ: worldCurveUniforms.uCurveStartZ,
    uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
    uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
    uSunsetOrangeMix: worldCurveUniforms.uSunsetOrangeMix,
    uNightDarknessMix: worldCurveUniforms.uNightDarknessMix,
  };

  const streamerMat = new THREE.ShaderMaterial({
    uniforms: sandWindUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `
      uniform float uWorldCurveY;
      uniform float uWorldCurveX;
      uniform float uCurveStartZ;
      uniform float uLadeiraSlope;
      uniform float uRoadWindPhase;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;

        float curveDist = max(0.0, -(wp.z - uCurveStartZ));
        float curveDistSq = curveDist * curveDist;
        float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
        float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
        float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
        wp.y -= uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope;
        wp.x += uWorldCurveX * curveDistSq + sCurveNear + sCurveFar;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uScrollZ;
      uniform float uSunsetOrangeMix;
      uniform float uNightDarknessMix;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float zCoord = vWorldPos.z + uScrollZ;
        float gentleWave = sin(zCoord * 0.12 + uTime * 0.45) * 0.08;
        float xGrad = smoothstep(0.05, 0.92, vUv.x + gentleWave) * smoothstep(1.0, 0.82, vUv.x);
        float zEnvelope = smoothstep(-145.0, -75.0, vWorldPos.z) * smoothstep(12.0, -2.0, vWorldPos.z);

        float alpha = xGrad * zEnvelope * 0.16 * (1.0 - uNightDarknessMix * 0.45);
        if (alpha < 0.005) discard;

        vec3 sandGold = mix(vec3(0.96, 0.80, 0.36), vec3(1.0, 0.68, 0.24), uSunsetOrangeMix * 0.65);
        gl_FragColor = vec4(sandGold, alpha);
      }
    `,
  });

  const sheetGeo = new THREE.PlaneGeometry(5.2, 150.0, 8, 48);
  sheetGeo.rotateX(-Math.PI / 2);
  const sheetMesh = new THREE.Mesh(sheetGeo, streamerMat);
  sheetMesh.position.set(8.2, 0.25, -64.0);
  group.add(sheetMesh);

  return {
    group,
    update: (elapsed: number, moveZ: number) => {
      sandWindUniforms.uTime.value = elapsed;
      sandWindUniforms.uScrollZ.value = (sandWindUniforms.uScrollZ.value + moveZ) % 1000.0;
    },
  };
}

/**
 * Builds a Stylized Rounded Cartoon Coastal Propeller Airplane towing an Animated Banner
 */
export function buildCoastalBannerAirplane(
  planeIndex = 0,
  maxAnisotropy = 4,
): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const rootGroup = new THREE.Group();
  rootGroup.name = `Coastal_Banner_Airplane_${planeIndex}`;

  const planeBody = new THREE.Group();

  // Paleta cartoon vibrante combinando com o estilo da Vila Tropical & Praia
  const fuselageRedMat = new THREE.MeshToonMaterial({
    color: 0xef4444,
    fog: false,
  });
  const wingCreamMat = new THREE.MeshToonMaterial({
    color: 0xfef3c7,
    fog: false,
  });
  const sunnyGoldMat = new THREE.MeshToonMaterial({
    color: 0xfacc15,
    fog: false,
  });
  const oceanBlueMat = new THREE.MeshToonMaterial({
    color: 0x0284c7,
    fog: false,
  });
  const cockpitGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.28,
    fog: false,
  });
  const tireBlackMat = new THREE.MeshToonMaterial({
    color: 0x18181b,
    fog: false,
  });
  const metalSilverMat = new THREE.MeshToonMaterial({
    color: 0xe2e8f0,
    fog: false,
  });
  const outlineHullMat = new THREE.MeshBasicMaterial({
    color: 0x140702,
    side: THREE.BackSide,
    fog: false,
  });

  const addToonOutlineHull = (mesh: THREE.Mesh, thickness = 1.075) => {
    const hull = new THREE.Mesh(mesh.geometry, outlineHullMat);
    hull.scale.setScalar(thickness);
    mesh.add(hull);
  };

  // 1. Fuselagem torneada curva e gorducha (estilo avião cartoon clássico)
  const fuselageProfile = [
    new THREE.Vector2(0.01, -3.55), // Ponta traseira da cauda
    new THREE.Vector2(0.18, -3.25),
    new THREE.Vector2(0.38, -2.15),
    new THREE.Vector2(0.64, -0.75),
    new THREE.Vector2(0.74, 0.35),  // Barriga larga da cabine
    new THREE.Vector2(0.71, 1.35),
    new THREE.Vector2(0.58, 2.08),  // Capô radial frontal
    new THREE.Vector2(0.42, 2.38),
    new THREE.Vector2(0.01, 2.45),
  ];
  const fuselageGeo = new THREE.LatheGeometry(fuselageProfile, 16);
  fuselageGeo.rotateZ(-Math.PI / 2); // Orienta nariz para +X e cauda para -X
  const fuselageMesh = new THREE.Mesh(fuselageGeo, fuselageRedMat);
  fuselageMesh.scale.set(1.0, 1.06, 0.94);
  addToonOutlineHull(fuselageMesh, 1.055);
  planeBody.add(fuselageMesh);

  // Faixa creme lateral + anel dourado de nariz
  const bellyBandGeo = new THREE.CylinderGeometry(0.72, 0.56, 2.35, 16);
  bellyBandGeo.rotateZ(-Math.PI / 2);
  const bellyBand = new THREE.Mesh(bellyBandGeo, wingCreamMat);
  bellyBand.position.set(0.38, -0.06, 0);
  bellyBand.scale.set(1.0, 0.96, 1.01);
  planeBody.add(bellyBand);

  const cowlRingGeo = new THREE.TorusGeometry(0.55, 0.11, 10, 18);
  cowlRingGeo.rotateY(Math.PI / 2);
  const cowlRing = new THREE.Mesh(cowlRingGeo, sunnyGoldMat);
  cowlRing.position.set(2.05, 0, 0);
  addToonOutlineHull(cowlRing, 1.09);
  planeBody.add(cowlRing);

  // Detalhe cômico de escapamento lateral cromado dos dois lados do motor
  for (const zSide of [-1, 1]) {
    const exhaustPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.075, 0.55, 8),
      metalSilverMat,
    );
    exhaustPipe.rotation.z = Math.PI / 2 + 0.18;
    exhaustPipe.position.set(1.55, -0.34, zSide * 0.52);
    addToonOutlineHull(exhaustPipe, 1.15);
    planeBody.add(exhaustPipe);
  }

  // 2. Domo de Cabine (Canopy) azul celeste brilhante + silhueta de piloto cartoon c/ óculos!
  const canopyGeo = new THREE.SphereGeometry(0.58, 16, 12);
  const canopyMesh = new THREE.Mesh(canopyGeo, cockpitGlassMat);
  canopyMesh.scale.set(1.95, 0.92, 0.92);
  canopyMesh.position.set(0.32, 0.52, 0);
  addToonOutlineHull(canopyMesh, 1.06);
  planeBody.add(canopyMesh);

  const pilotHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10),
    new THREE.MeshToonMaterial({ color: 0x9a3412, fog: false }),
  );
  pilotHead.position.set(0.36, 0.62, 0);
  planeBody.add(pilotHead);
  const pilotGoggles = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.11, 0.34),
    sunnyGoldMat,
  );
  pilotGoggles.position.set(0.52, 0.67, 0);
  planeBody.add(pilotGoggles);

  // 3. Asa Principal Estilizada (Aerofólio arredondado com leve diedro + pontas amarelas e listras azuis)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.92, -0.02);
  wingShape.quadraticCurveTo(-0.3, 0.16, 0.55, 0.12);
  wingShape.quadraticCurveTo(1.02, 0.06, 0.95, -0.04);
  wingShape.quadraticCurveTo(0.15, -0.1, -0.92, -0.02);
  const halfWingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 4.35,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  for (const zSide of [-1, 1]) {
    const wingMesh = new THREE.Mesh(halfWingGeo, wingCreamMat);
    wingMesh.position.set(0.55, 0.42, zSide > 0 ? 0 : -4.35);
    wingMesh.rotation.x = zSide * 0.055; // Diedro leve pra cima
    addToonOutlineHull(wingMesh, 1.045);
    planeBody.add(wingMesh);

    // Ponta de asa arredondada vermelha + faixa azul/amarela
    const tipPod = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      fuselageRedMat,
    );
    tipPod.scale.set(2.9, 0.42, 1.35);
    tipPod.position.set(0.52, 0.66, zSide * 4.42);
    addToonOutlineHull(tipPod, 1.07);
    planeBody.add(tipPod);

    const wingStripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.24, 0.45),
      sunnyGoldMat,
    );
    wingStripe.position.set(0.52, 0.58, zSide * 3.15);
    planeBody.add(wingStripe);

    // Suportes diagonais da asa estilo cartoon
    const strutGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.75, 8);
    const strut = new THREE.Mesh(strutGeo, oceanBlueMat);
    strut.position.set(0.45, 0.04, zSide * 1.48);
    strut.rotation.x = zSide * 0.96;
    addToonOutlineHull(strut, 1.16);
    planeBody.add(strut);
  }

  // 4. Leme Vertical e Estabilizadores Horizontais arredondados na Cauda
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.85, 0);
  finShape.quadraticCurveTo(-0.35, 1.45, 0.45, 1.52);
  finShape.quadraticCurveTo(0.85, 1.5, 0.72, 0);
  finShape.closePath();
  const tailFinGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  tailFinGeo.translate(0, 0, -0.07);
  const tailFin = new THREE.Mesh(tailFinGeo, fuselageRedMat);
  tailFin.position.set(-2.95, 0.14, 0);
  addToonOutlineHull(tailFin, 1.07);
  planeBody.add(tailFin);

  const finBadge = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    sunnyGoldMat,
  );
  finBadge.scale.set(1.0, 1.0, 0.42);
  finBadge.position.set(-2.92, 0.92, 0);
  planeBody.add(finBadge);

  const horizStab = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 14, 10),
    wingCreamMat,
  );
  horizStab.scale.set(1.15, 0.18, 2.75);
  horizStab.position.set(-3.08, 0.18, 0);
  addToonOutlineHull(horizStab, 1.06);
  planeBody.add(horizStab);

  // 5. Trem de Pouso Cartoon com Polainas Aerodinâmicas Vermelhas ("Wheel Spats")
  for (const zGear of [-0.92, 0.92]) {
    const legStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 1.02, 8),
      metalSilverMat,
    );
    legStrut.position.set(0.32, -0.68, zGear * 0.65);
    legStrut.rotation.x = -zGear * 0.48;
    addToonOutlineHull(legStrut, 1.15);
    planeBody.add(legStrut);

    const wheelSpat = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      fuselageRedMat,
    );
    wheelSpat.scale.set(1.65, 0.85, 0.68);
    wheelSpat.position.set(0.32, -1.04, zGear);
    addToonOutlineHull(wheelSpat, 1.08);
    planeBody.add(wheelSpat);

    const wheelTire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.15, 14),
      tireBlackMat,
    );
    wheelTire.rotation.x = Math.PI / 2;
    wheelTire.position.set(0.32, -1.16, zGear);
    planeBody.add(wheelTire);
  }

  // Bequilha traseira fofa
  const tailWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10),
    tireBlackMat,
  );
  tailWheel.rotation.x = Math.PI / 2;
  tailWheel.position.set(-3.2, -0.34, 0);
  planeBody.add(tailWheel);

  // 6. Spinner Dourado Arredondado + Hélice Cartoon de 2 Pás + Disco de Movimento
  const propPivot = new THREE.Group();
  propPivot.position.set(2.42, 0, 0);

  const spinnerCone = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 12),
    sunnyGoldMat,
  );
  spinnerCone.scale.set(1.42, 0.88, 0.88);
  spinnerCone.position.set(0.14, 0, 0);
  addToonOutlineHull(spinnerCone, 1.09);
  propPivot.add(spinnerCone);

  for (const dir of [-1, 1]) {
    const blade = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      tireBlackMat,
    );
    blade.scale.set(0.25, 3.25, 0.72);
    blade.position.set(0.06, dir * 0.56, 0);
    blade.rotation.x = dir * 0.24;
    propPivot.add(blade);

    const bladeTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      sunnyGoldMat,
    );
    bladeTip.scale.set(0.32, 0.72, 0.76);
    bladeTip.position.set(0.06, dir * 1.06, 0);
    propPivot.add(bladeTip);
  }

  const propBlurMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const propBlurDisc = new THREE.Mesh(new THREE.CircleGeometry(1.16, 22), propBlurMat);
  propBlurDisc.rotation.y = Math.PI / 2;
  propBlurDisc.position.set(0.05, 0, 0);
  propPivot.add(propBlurDisc);

  planeBody.add(propPivot);

  rootGroup.add(planeBody);

  for (const yEnd of [-1.45, 1.45]) {
    const cableCurve = new THREE.LineCurve3(
      new THREE.Vector3(-3.5, 0.05, 0),
      new THREE.Vector3(-6.8, yEnd, 0),
    );
    const cableGeo = new THREE.TubeGeometry(cableCurve, 4, 0.03, 4, false);
    const cableMesh = new THREE.Mesh(cableGeo, tireBlackMat);
    rootGroup.add(cableMesh);
  }

  const leadBar = new THREE.Mesh(sharedGeos.cylinder, fuselageRedMat);
  leadBar.scale.set(0.07, 3.35, 0.07);
  leadBar.position.set(-6.8, 0, 0);
  rootGroup.add(leadBar);

  const bannerW = 16.8;
  const bannerH = 3.35;
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH, 32, 4);
  const bannerBaseX = new Float32Array(bannerGeo.attributes.position.count);
  const bannerBaseY = new Float32Array(bannerGeo.attributes.position.count);
  for (let i = 0; i < bannerGeo.attributes.position.count; i++) {
    bannerBaseX[i] = bannerGeo.attributes.position.getX(i);
    bannerBaseY[i] = bannerGeo.attributes.position.getY(i);
  }

  const bannerTex = createAirplaneBannerTexture(maxAnisotropy);
  const bannerMat = new THREE.MeshBasicMaterial({
    map: bannerTex,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    fog: false,
  });

  const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
  bannerMesh.position.set(-6.8 - bannerW * 0.5, 0, 0);
  rootGroup.add(bannerMesh);

  const overallScale = planeIndex === 0 ? 1.28 : 1.05;
  rootGroup.scale.setScalar(overallScale);

  return {
    group: rootGroup,
    update: (elapsed: number) => {
      const pose = computeBannerAirplanePose(elapsed, planeIndex);
      rootGroup.visible = pose.visible;
      if (!pose.visible) return;

      rootGroup.position.set(pose.x, pose.y, pose.z);
      rootGroup.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
      propPivot.rotation.x = pose.propellerAngle;

      const posAttr = bannerGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const lx = bannerBaseX[i];
        const ly = bannerBaseY[i];
        const trailFrac = Math.max(0, (bannerW * 0.5 - lx) / bannerW);
        const waveEnv = Math.pow(trailFrac, 1.15);

        const waveZ =
          Math.sin(trailFrac * 10.5 - pose.bannerWavePhase) * 0.62 * waveEnv +
          Math.cos(trailFrac * 18.0 - pose.bannerWavePhase * 1.45 + ly * 0.8) * 0.22 * waveEnv;
        const flutterY =
          Math.sin(trailFrac * 7.5 - pose.bannerWavePhase * 0.85) * 0.24 * waveEnv;

        posAttr.setY(i, ly + flutterY);
        posAttr.setZ(i, waveZ);
      }
      posAttr.needsUpdate = true;
    },
  };
}

export function buildCoastalAirplaneFleet(maxAnisotropy = 4): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Coastal_Airplane_Banner_Fleet';
  const plane0 = buildCoastalBannerAirplane(0, maxAnisotropy);
  group.add(plane0.group);

  return {
    group,
    update: (elapsed: number) => {
      plane0.update(elapsed);
    },
  };
}

export function updateBeachKiteNode(kiteNode: THREE.Object3D, elapsed: number): void {
  const variant = (kiteNode.userData.kiteVariant as number) ?? 0;
  const baseX = (kiteNode.userData.baseX as number) ?? kiteNode.position.x;
  const baseY = (kiteNode.userData.baseY as number) ?? kiteNode.position.y;
  const baseZ = (kiteNode.userData.baseZ as number) ?? kiteNode.position.z;
  const pose = computeBeachKitePose(variant, elapsed);

  kiteNode.position.set(baseX + pose.swayX, baseY + pose.bobY, baseZ);
  kiteNode.rotation.set(pose.pitchX, pose.yawY, pose.rollZ);
}

// ============================================================================
// APOCALYPTIC INFERNO MAP BUILDERS ("Estrada do Inferno")
// - Far-Off Cavern Ceiling of Upside-Down Mountains & Inverted Volcanoes Pouring Lava Downward ("deixe as montanhas la em cima bem mais afastada com sensacao de lugar grande, e as montanhas com topo tipo vulcao algumas soltando lava pra baixo")
// - Flanking Erupting Volcanoes with Molten Lava Rivers & Horizon Mist
// - Straight-Line Sky-Climbing Road Leading into a Radiant Horizon Exit Portal & Infinite Horizon Fog ("coloque efeito de neblina fog la no fundo, como se cenario fosse infinito")
// - Destroyed, Roof-Collapsed Houses & Multi-Story Buildings Engulfed in Roaring Flames & Soft Smoke Plumes ("as casas destruídas pegando fogo... predios ao lados destruidos")
// - Broken Utility Poles with All Fallen/Snapped Wires ("e os postes deixe alguns quebrados e os fios dos postes todos caido")
// - Distant, Blurry Winged Creatures in the Sky ("deixe essas criaturas voando bem longe e borradas")
// ============================================================================

/**
 * Builds the Apocalyptic Reddish Sky with Fluid Black-Reddish Clouds (in the exact same C2 quintic domain-warped FBM
 * wind-stream style as the Beach clouds) PLUS Cinematic Diagonal Falling Meteors streaking across the sky:
 * - "revome as montanhas la de cima, deixe um ceu avermelhada com uumas nuvens pretas avvermelhada mesmo estilo das nuvens da praia"
 * - "e se possivel faz uns meteoros caindo em diagonal bem sienmatografico"
 */
export function buildInfernoUpsideDownCeilingMountains(): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Inferno_Reddish_Sky_Clouds_And_Diagonal_Meteors';

  const skyUniforms = {
    uTime: { value: 0 },
  };

  // 1. Fluid Black-Reddish Painterly Clouds ("nuvens pretas avvermelhada mesmo estilo das nuvens da praia"):
  // Uses the exact C2 quintic-interpolated domain-warped FBM wind-stream shader (`fbmFlow` + `streamRibbon1/2/3`)
  // from the Beach clouds, styled with deep charcoal-black cloud cores, dark blood-crimson midtones, and fiery scarlet-red rims!
  const infernoCloudFlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: skyUniforms.uTime,
      uCloudNoiseTex: { value: getSharedCloudFbmNoiseTexture() },
      uCloudShadowColor: { value: new THREE.Color('#090101') }, // Deep charcoal-black core
      uCloudMidColor: { value: new THREE.Color('#380505') },    // Dark blood-crimson midtone
      uCloudTopColor: { value: new THREE.Color('#C81E14') },    // Glowing crimson-red underlit rim
      uCloudOpacity: { value: 0.82 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uCloudNoiseTex;
      uniform vec3 uCloudTopColor;
      uniform vec3 uCloudMidColor;
      uniform vec3 uCloudShadowColor;
      uniform float uCloudOpacity;
      varying vec2 vUv;

      void main() {
        // Soft vertical and horizontal feathering so cloud edges dissolve seamlessly into the crimson sky
        float envY = smoothstep(0.02, 0.24, vUv.y) * smoothstep(0.99, 0.72, vUv.y);
        float envX = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        float envelope = envY * envX;
        if (envelope <= 0.005) discard;

        // Anisotropic horizontal wind-stream coordinates ("mesmo estilo das nuvens da praia")
        vec2 flowCoord = vec2(vUv.x * 4.8 - uTime * 0.036, vUv.y * 3.1);
        vec2 tiledUv = flowCoord * 0.11;

        vec2 warp1 = texture2D(uCloudNoiseTex, tiledUv + vec2(0.0, uTime * 0.0018)).rg;
        vec2 warp2 = texture2D(
          uCloudNoiseTex,
          tiledUv * 1.35 + (warp1 - 0.5) * 0.35 + vec2(0.18, -uTime * 0.0022)
        ).ba;
        vec2 warpMixed = mix(warp1, warp2, 0.55);
        float cloudField = texture2D(
          uCloudNoiseTex,
          tiledUv * 1.12 + (warpMixed - 0.5) * 0.36
        ).r;

        // Sweeping wind ribbons intertwined with the fluid FBM field
        float streamRibbon1 = exp(-pow((vUv.y - (0.34 + sin(vUv.x * 5.0 - uTime * 0.08 + warp1.x * 1.6) * 0.11)) / 0.17, 2.0));
        float streamRibbon2 = exp(-pow((vUv.y - (0.62 + cos(vUv.x * 6.2 - uTime * 0.06 - warp1.y * 1.4) * 0.10)) / 0.16, 2.0));
        float streamRibbon3 = exp(-pow((vUv.y - (0.82 + sin(vUv.x * 4.4 + uTime * 0.05 + warp2.x * 1.2) * 0.08)) / 0.15, 2.0));
        float ribbonFlow = clamp(streamRibbon1 * 0.88 + streamRibbon2 * 0.84 + streamRibbon3 * 0.72, 0.0, 1.0);

        float combinedDensity = cloudField * (0.64 + 0.62 * ribbonFlow);

        // Ultra-smooth continuous density ramp -> zero step lines or concentric contours!
        float density = smoothstep(0.24, 0.66, combinedDensity) * envelope;
        density = pow(density, 1.08);
        if (density <= 0.008) discard;

        // Black-reddish cloud shading: deep black-charcoal interior core with dark crimson midtones
        // and fiery red-orange underlit rims where the inferno glow catches the cloud edges!
        float rimGlow = smoothstep(0.18, 0.52, density) * (1.0 - smoothstep(0.55, 0.88, density)) * 1.45
                      + (1.0 - vUv.y) * 0.35;
        vec3 col = mix(uCloudTopColor, uCloudMidColor, smoothstep(0.18, 0.56, density));
        col = mix(col, uCloudShadowColor, smoothstep(0.46, 0.84, density));
        col = mix(col, vec3(0.92, 0.18, 0.06), clamp(rimGlow * 0.42, 0.0, 0.48));

        float alpha = clamp(density * uCloudOpacity, 0.0, 0.84);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const infernoCloudPanoramaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(480, 175),
    infernoCloudFlowMat,
  );
  infernoCloudPanoramaMesh.position.set(0.0, 62.0, -188.0);
  group.add(infernoCloudPanoramaMesh);

  // Second high-altitude black-reddish cloud layer spanning the upper crimson sky
  const upperCloudMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 150),
    infernoCloudFlowMat,
  );
  upperCloudMesh.position.set(-16.0, 88.0, -206.0);
  group.add(upperCloudMesh);

  // 2. Cinematic Diagonal Falling Meteors ("e se possivel faz uns meteoros caindo em diagonal bem sienmatografico"):
  // Each meteor features a blazing white-gold fireball head, a 3D molten meteoroid rock core, and a long, tapered
  // diagonal plasma-fire & dark ember-smoke wake oriented along its diagonal fall trajectory!
  const meteorRockGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const meteorRockMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    fog: false,
  });

  const meteors: Array<{
    root: THREE.Group;
    rockMesh: THREE.Mesh;
    uniforms: { uTime: { value: number }; uOpacity: { value: number }; uSeed: { value: number } };
  }> = [];

  for (let i = 0; i < 5; i++) {
    const mUniforms = {
      uTime: skyUniforms.uTime,
      uOpacity: { value: 1.0 },
      uSeed: { value: i * 2.37 + 1.1 },
    };

    const meteorShaderMat = new THREE.ShaderMaterial({
      uniforms: mUniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false,
      blending: THREE.AdditiveBlending,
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
          // vUv.x = 0.0 at tail tip, vUv.x = 0.84 at blazing meteor head
          // vUv.y = 0.5 along the diagonal centerline
          float u = vUv.x;
          float v = (vUv.y - 0.5) * 2.0;

          // 1. Blazing Fireball Head at (u = 0.84, v = 0.0)
          vec2 headP = vec2((u - 0.84) * 4.2, v * 0.96);
          float headR = length(headP);
          float fireballCore = exp(-headR * headR * 9.5);
          float fireballHalo = exp(-headR * 2.6) * smoothstep(1.3, 0.08, headR);

          // Cinematic star-flare spikes around the meteor fireball head
          float flareAngle = atan(headP.y, headP.x);
          float starSpikes = pow(abs(cos(flareAngle * 2.0 + 0.4)), 8.0) * exp(-headR * 3.1) * 0.92;

          // 2. Long Tapered Diagonal Plasma-Fire & Glowing Ember Tail (u in 0.0 .. 0.84)
          float tailLenMask = smoothstep(0.0, 0.78, u) * smoothstep(0.92, 0.76, u);
          float wave = sin(u * 24.0 - uTime * 16.0 + uSeed) * 0.08 * (1.0 - u);
          float tailHalfWidth = mix(0.64, 0.22, pow(u, 0.72));
          float radialTail = exp(-pow((v + wave) / max(0.06, tailHalfWidth), 2.0) * 2.1);

          // Streaking glowing ember sparks inside the meteor wake
          float sparkWave = 0.76 + 0.24 * sin(u * 38.0 - uTime * 22.0 + cos(v * 8.0 + uSeed));
          float tailIntensity = radialTail * tailLenMask * sparkWave;

          float totalMask = clamp(fireballCore * 1.65 + fireballHalo * 1.15 + starSpikes + tailIntensity * 1.35, 0.0, 1.0);
          if (totalMask <= 0.015) discard;

          vec3 tailCrimsonOrange = vec3(0.98, 0.26, 0.05);
          vec3 midPlasmaGold = vec3(1.0, 0.76, 0.18);
          vec3 headPureWhite = vec3(1.0, 1.0, 0.96);

          vec3 col = mix(tailCrimsonOrange, midPlasmaGold, smoothstep(0.20, 0.74, u * radialTail + fireballHalo * 0.55));
          col = mix(col, headPureWhite, clamp(fireballCore * 1.45 + starSpikes * 0.95 + pow(radialTail, 2.5) * smoothstep(0.48, 0.84, u) * 0.85, 0.0, 1.0));

          float edgeFeather = smoothstep(1.0, 0.65, abs(v)) * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
          float alpha = clamp(totalMask * edgeFeather * uOpacity, 0.0, 0.99);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const mRoot = new THREE.Group();
    const trailQuad = new THREE.Mesh(new THREE.PlaneGeometry(36.0, 7.6), meteorShaderMat);
    mRoot.add(trailQuad);

    const rockMesh = new THREE.Mesh(meteorRockGeo, meteorRockMat);
    rockMesh.position.set(36.0 * (0.84 - 0.5), 0, 0.1);
    rockMesh.scale.set(0.85, 0.65, 0.65);
    mRoot.add(rockMesh);

    group.add(mRoot);
    meteors.push({ root: mRoot, rockMesh, uniforms: mUniforms });
  }

  return {
    group,
    update: (elapsed: number) => {
      skyUniforms.uTime.value = elapsed;
      for (let i = 0; i < meteors.length; i++) {
        const m = meteors[i];
        const pose = computeInfernoMeteorPose(i, elapsed);
        m.root.position.set(pose.x, pose.y, pose.z);
        m.root.rotation.set(0, 0, pose.angleZ);
        m.root.scale.setScalar(pose.scale);
        m.uniforms.uOpacity.value = pose.opacity;
        m.rockMesh.rotation.x = elapsed * 3.2 + i;
        m.rockMesh.rotation.y = elapsed * 2.4 + i;
      }
    },
  };
}

interface StatuePartFallSpec {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  delay: number;
  fallSpeedY: number;
  driftVec: THREE.Vector3;
  spinVec: THREE.Vector3;
  isEyeOrHalo?: boolean;
  isSummitFloorPart?: boolean;
}

export interface InfernoFlankingVolcanoesController {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setDestructionState: (
    leftCrack01: number,
    leftCollapse01: number,
    rightCrack01: number,
    rightCollapse01: number,
    elapsed?: number,
  ) => void;
  resetDestruction: () => void;
  getSummitWorldPositions: () => [THREE.Vector3, THREE.Vector3];
}

/**
 * Builds a Monumental 3D Horned Sitting Dog Statue ("com estatua, cachorro com chifres" / "estátua de cachorro sentado la em cima da montanha")
 * perched on a stepped stone pedestal on top of each of the 2 imposing mountains, recording every structural chunk
 * so meteorites can crack and progressively collapse the statues in real time.
 */
function buildSittingDogStatueOnPedestal(
  sideSign: -1 | 1,
  statueScale: number,
  statueMat: THREE.Material,
  blackDetailMat: THREE.Material,
  glowEyeMat: THREE.Material,
  eyeHaloMat: THREE.Material,
  outParts: StatuePartFallSpec[],
): THREE.Group {
  const dogGroup = new THREE.Group();

  const deterministicRand = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + sideSign * 4.1414) * 43758.5453;
    return x - Math.floor(x);
  };
  let partSeed = sideSign < 0 ? 17 : 83;

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    tierDelay = 0.25,
    isEyeOrHalo = false,
    isSummitFloorPart = false,
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    dogGroup.add(mesh);

    const s1 = deterministicRand(partSeed++);
    const s2 = deterministicRand(partSeed++);
    const s3 = deterministicRand(partSeed++);
    const s4 = deterministicRand(partSeed++);
    const outwardX = px !== 0 ? Math.sign(px) * (1.2 + s1 * 4.2) : (s1 - 0.5) * 6.5;
    const outwardZ = pz !== 0 ? Math.sign(pz) * (1.0 + s2 * 4.0) : (s2 - 0.5) * 5.2;
    outParts.push({
      mesh,
      basePos: mesh.position.clone(),
      baseRot: mesh.rotation.clone(),
      baseScale: mesh.scale.clone(),
      delay: THREE.MathUtils.clamp(tierDelay + s3 * 0.22, 0.0, 0.72),
      fallSpeedY: 16.0 + s4 * 18.0,
      driftVec: new THREE.Vector3(outwardX, 3.2 + s2 * 4.5, outwardZ),
      spinVec: new THREE.Vector3((s1 - 0.5) * 3.6, (s2 - 0.5) * 3.2, (s3 - 0.5) * 3.8),
      isEyeOrHalo,
      isSummitFloorPart,
    });
    return mesh;
  };

  // 1. Stepped Stone Monument Pedestal Plinth with Black Obsidian Trim Bands ("detalhes pretos")
  addPart(sharedGeos.unitBox, blackDetailMat, 6.8, 0.55, 7.8, 0, 0.28, 0, 0, 0, 0, 0.56, false, true);
  addPart(sharedGeos.unitBox, statueMat, 6.2, 1.0, 7.2, 0, 0.95, 0, 0, 0, 0, 0.52, false, true);
  addPart(sharedGeos.unitBox, blackDetailMat, 5.5, 0.38, 6.5, 0, 1.55, 0, 0, 0, 0, 0.48, false, true);
  addPart(sharedGeos.unitBox, statueMat, 5.0, 0.85, 6.0, 0, 2.05, 0, 0, 0, 0, 0.44, false, true);

  // 2. Seated Hindquarters / Haunches & Folded Hind Legs
  addPart(sharedGeos.unitBox, statueMat, 2.85, 3.0, 3.1, 0, 3.75, -1.45, 0.26, 0, 0, 0.34);
  for (const lx of [-1.26, 1.26]) {
    addPart(sharedGeos.unitBox, statueMat, 1.02, 2.55, 2.4, lx, 3.55, -1.2, -0.34, 0, 0, 0.32);
    addPart(sharedGeos.unitBox, statueMat, 0.9, 0.72, 1.8, lx * 0.94, 2.68, 0.15, 0, 0, 0, 0.38);
    addPart(sharedGeos.cone, blackDetailMat, 0.26, 0.55, 0.45, lx * 0.94, 2.55, 1.12, Math.PI * 0.45, 0, 0, 0.36);
  }

  // 3. Upward-Curved Canine Tail at the Back of the Haunches with Black Spiked Tip
  addPart(sharedGeos.unitBox, statueMat, 0.66, 2.65, 0.72, 0, 4.25, -2.88, -0.66, 0, 0, 0.22);
  addPart(sharedGeos.unitBox, statueMat, 0.56, 2.45, 0.62, 0, 5.95, -3.62, -0.22, 0, 0, 0.18);
  addPart(sharedGeos.cone, blackDetailMat, 0.68, 1.45, 0.68, 0, 7.35, -3.88, -0.15, 0, 0, 0.14);

  // 4. Sloping Canine Back, Black Dorsal Spine Ridge & Proud Upright Ribcage/Chest
  addPart(sharedGeos.unitBox, statueMat, 2.55, 5.1, 2.65, 0, 6.25, -0.42, 0.44, 0, 0, 0.26);
  addPart(sharedGeos.unitBox, statueMat, 2.82, 3.45, 2.62, 0, 7.55, 0.58, 0.18, 0, 0, 0.22);
  addPart(sharedGeos.unitBox, blackDetailMat, 1.65, 2.45, 0.42, 0, 7.45, 1.82, 0.18, 0, 0, 0.18);

  // 5. Straight Vertical Front Legs & Front Paws
  for (const fx of [-0.85, 0.85]) {
    addPart(sharedGeos.unitBox, statueMat, 0.76, 5.1, 0.8, fx, 4.85, 1.48, 0, 0, 0, 0.30);
    addPart(sharedGeos.unitBox, statueMat, 0.86, 0.72, 1.38, fx, 2.68, 1.88, 0, 0, 0, 0.36);
    addPart(sharedGeos.cone, blackDetailMat, 0.28, 0.58, 0.48, fx, 2.55, 2.65, Math.PI * 0.45, 0, 0, 0.34);
  }

  // 6. Upright Muscular Canine Neck & Spiked Black Obsidian Collar
  addPart(sharedGeos.unitBox, statueMat, 2.05, 2.85, 2.15, 0, 9.65, 0.92, 0.15, 0, 0, 0.16);
  addPart(sharedGeos.unitBox, blackDetailMat, 2.38, 0.58, 2.48, 0, 9.1, 0.9, 0.15, 0, 0, 0.15);
  for (const sx of [-1.25, 0, 1.25]) {
    addPart(
      sharedGeos.cone,
      blackDetailMat,
      0.42,
      1.05,
      0.42,
      sx,
      9.25,
      sx === 0 ? 2.28 : 1.55,
      0.75,
      0,
      sx * -0.45,
      0.12,
    );
  }

  // 7. Canine Head, Extended Forward Snout/Muzzle, Black Nose & Blazing Hellhound Eyes
  addPart(sharedGeos.unitBox, statueMat, 2.28, 2.18, 2.42, 0, 11.38, 1.24, 0, 0, 0, 0.10);
  addPart(sharedGeos.unitBox, statueMat, 1.44, 1.26, 2.45, 0, 11.05, 2.65, 0, 0, 0, 0.08);
  addPart(sharedGeos.unitBox, statueMat, 1.22, 0.55, 2.05, 0, 10.45, 2.42, 0, 0, 0, 0.09);
  addPart(sharedGeos.unitBox, blackDetailMat, 0.76, 0.62, 0.65, 0, 11.42, 3.78, 0, 0, 0, 0.06);

  // Blazing crimson-red glowing eyes
  const eyeGlowGeo = new THREE.PlaneGeometry(4.6, 4.6);
  for (const ex of [-0.96, 0.96]) {
    const eye = addPart(sharedGeos.unitBox, glowEyeMat, 0.72, 0.52, 0.76, ex, 11.72, 2.38, 0, 0, 0, 0.02, true);
    eye.userData.noCartoonOutline = true;

    const halo = new THREE.Mesh(eyeGlowGeo, eyeHaloMat);
    halo.position.set(ex * 1.16, 11.72, 2.82);
    halo.rotation.y = sideSign < 0 ? -1.28 : 1.28;
    halo.renderOrder = 28;
    halo.userData.noCartoonOutline = true;
    dogGroup.add(halo);
    outParts.push({
      mesh: halo,
      basePos: halo.position.clone(),
      baseRot: halo.rotation.clone(),
      baseScale: halo.scale.clone(),
      delay: 0.01,
      fallSpeedY: 0,
      driftVec: new THREE.Vector3(0, 0, 0),
      spinVec: new THREE.Vector3(0, 0, 0),
      isEyeOrHalo: true,
    });
  }

  // 8. Tall Pointed Perked Canine Ears
  for (const ex of [-0.82, 0.82]) {
    addPart(
      sharedGeos.cone,
      statueMat,
      0.66,
      2.65,
      0.86,
      ex,
      13.25,
      0.55,
      -0.12,
      0,
      ex < 0 ? 0.12 : -0.12,
      0.04,
    );
  }

  // 9. Prominent Sweeping Curved Demonic Horns ("cachorro com chifres")!
  for (const hSign of [-1, 1]) {
    addPart(
      sharedGeos.cylinder,
      blackDetailMat,
      0.56,
      1.95,
      0.56,
      hSign * 0.74,
      12.95,
      1.72,
      0.55,
      0,
      hSign * -0.28,
      0.03,
    );
    addPart(
      sharedGeos.cylinder,
      blackDetailMat,
      0.44,
      2.15,
      0.44,
      hSign * 1.08,
      14.35,
      2.48,
      0.24,
      0,
      hSign * -0.18,
      0.015,
    );
    addPart(
      sharedGeos.cone,
      blackDetailMat,
      0.42,
      2.75,
      0.42,
      hSign * 1.26,
      16.25,
      2.55,
      -0.28,
      0,
      hSign * -0.08,
      0.0,
    );
  }

  dogGroup.scale.setScalar(statueScale);
  // Rotate into a clear 3/4 side profile facing inward toward the road so the sitting dog + horns silhouette is unmistakable!
  dogGroup.rotation.y = sideSign < 0 ? 1.28 : -1.28;
  return dogGroup;
}

/**
 * Builds ONLY the 2 Imposing Rocky Mountains Closest to the Road with Black Crag Details & Horned Dog Statues on Top
 * AND progressive fracture/collapse animations for the Hardcore finale meteor destruction sequence.
 */
export function buildInfernoFlankingVolcanoes(): InfernoFlankingVolcanoesController {
  const group = new THREE.Group();
  group.name = 'Inferno_Two_Imposing_Mountains_With_Horned_Dog_Statues';

  // Dedicated un-curved black graphic ink outline material for static horizon mountains & horned dog statues
  const staticMountainInkLineMat = new THREE.LineBasicMaterial({
    color: 0x050101,
    transparent: true,
    opacity: 0.92,
    fog: false,
  });

  const mainPeakGeo = createSculptedMountainCragGeo(0.28, 1.0, 9, 6, 3.1, true);
  const jaggedSpireGeo = createSculptedMountainCragGeo(0.05, 1.0, 7, 5, 5.8, true);
  const mainPeakEdgesGeo = new THREE.EdgesGeometry(mainPeakGeo, 6);
  const jaggedSpireEdgesGeo = new THREE.EdgesGeometry(jaggedSpireGeo, 6);

  const addStaticBlackOutlines = (root: THREE.Object3D) => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.noCartoonOutline) {
        meshes.push(obj);
      }
    });
    for (const m of meshes) {
      const edgesGeo =
        m.geometry === mainPeakGeo
          ? mainPeakEdgesGeo
          : m.geometry === jaggedSpireGeo
            ? jaggedSpireEdgesGeo
            : getCachedEdgesGeo(m.geometry);
      const line = new THREE.LineSegments(edgesGeo, staticMountainInkLineMat);
      line.userData.isOutlineMesh = true;
      m.add(line);
    }
  };

  // High-contrast imposing dark crimson & pitch-black chiseled crag mountain shader + magma crack glowing!
  const createMountainMat = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uCrackMix: { value: 0 },
        uTime: { value: 0 },
      },
      fog: false,
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uCrackMix;
        uniform float uTime;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;

        void main() {
          vec3 dpx = dFdx(vWorldPos);
          vec3 dpy = dFdy(vWorldPos);
          vec3 faceN = normalize(cross(dpx, dpy));

          float hNorm = clamp(vLocalPos.y + 0.5, 0.0, 1.0);
          vec3 lightDir = normalize(vec3(-sign(vWorldPos.x) * 0.94, 0.24, -0.22));
          float facetLit = clamp(dot(faceN, lightDir), 0.0, 1.0);

          float cliffBand = sin(vLocalPos.x * 14.0 + sin(hNorm * 9.0) * 1.6);
          float blackFaultMask = smoothstep(0.35, 0.72, cliffBand) * (1.0 - smoothstep(0.55, 0.85, facetLit));

          vec3 pitchBlackRock = vec3(0.03, 0.008, 0.008);
          vec3 darkCrimsonRock = vec3(0.36, 0.05, 0.04);
          vec3 fieryRidgeHighlight = vec3(0.78, 0.18, 0.07);

          float midMask = smoothstep(0.18, 0.26, facetLit) * (1.0 - blackFaultMask * 0.88);
          float hiMask = smoothstep(0.54, 0.64, facetLit) * smoothstep(0.12, 0.88, hNorm);

          vec3 col = mix(pitchBlackRock, darkCrimsonRock, midMask);
          col = mix(col, fieryRidgeHighlight, hiMask);

          // Glowing magma cracks spreading down the upper mountain slopes when struck by meteors
          if (uCrackMix > 0.005) {
            float veinA = abs(sin(vWorldPos.x * 0.36 + vWorldPos.y * 0.28 + sin(vWorldPos.z * 0.42)));
            float veinB = abs(cos(vWorldPos.y * 0.45 - vWorldPos.z * 0.31 + sin(vWorldPos.x * 0.25)));
            float fissure = (1.0 - smoothstep(0.02, 0.14 + uCrackMix * 0.12, min(veinA, veinB)))
              * smoothstep(0.35, 0.95, hNorm);
            float pulse = 0.85 + 0.25 * sin(uTime * 11.0);
            vec3 crackGlow = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.92, 0.68), uCrackMix * 0.7) * pulse;
            col = mix(col, crackGlow, clamp(fissure * uCrackMix * 1.35, 0.0, 1.0));
          }

          float baseMist = (1.0 - smoothstep(0.0, 0.20, hNorm)) * 0.26;
          vec3 fogCol = vec3(0.58, 0.09, 0.05);
          col = mix(col, fogCol, baseMist);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

  // Chiseled dark basalt & crimson monument material with progressive glowing fractures
  const createDogStatueMat = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uCrackMix: { value: 0 },
        uTime: { value: 0 },
      },
      fog: false,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uCrackMix;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec3 lightDir = normalize(vec3(-sign(vWorldPos.x) * 0.55, 0.52, 0.62));
          float diff = clamp(dot(vNormalW, lightDir) * 0.5 + 0.5, 0.0, 1.0);
          float rim = pow(clamp(1.0 - abs(vNormalW.z), 0.0, 1.0), 1.6);
          vec3 pitchBlackShadow = vec3(0.03, 0.008, 0.008);
          vec3 darkStoneMid = vec3(0.38, 0.07, 0.05);
          vec3 fieryRim = vec3(0.92, 0.30, 0.10);
          vec3 col = mix(pitchBlackShadow, darkStoneMid, smoothstep(0.28, 0.72, diff));
          col = mix(col, fieryRim, rim * 0.45);

          if (uCrackMix > 0.005) {
            float c1 = abs(sin(vWorldPos.x * 0.92 + vWorldPos.y * 1.15 + cos(vWorldPos.z * 0.85)));
            float c2 = abs(cos(vWorldPos.y * 1.45 - vWorldPos.x * 0.78 + sin(vWorldPos.z * 0.95)));
            float fissure = 1.0 - smoothstep(0.03, 0.16 + uCrackMix * 0.16, min(c1, c2));
            float pulse = 0.85 + 0.25 * sin(uTime * 14.0);
            vec3 magma = mix(vec3(1.0, 0.35, 0.04), vec3(1.0, 0.95, 0.75), uCrackMix);
            col = mix(col, magma * pulse, clamp(fissure * uCrackMix * 1.5, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

  const blackObsidianDetailMat = new THREE.MeshBasicMaterial({
    color: 0x070101,
    fog: false,
  });

  const hellhoundEyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff1a1a,
    fog: false,
  });

  const hellhoundEyeHaloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float core = exp(-r * r * 11.0) * 2.25;
        float halo = exp(-r * 3.0) * 1.25 * smoothstep(1.0, 0.12, r);
        vec3 redCore = vec3(1.0, 0.38, 0.28);
        vec3 deepRedHalo = vec3(1.0, 0.03, 0.01);
        vec3 col = deepRedHalo * halo + redCore * core;
        float alpha = clamp(core + halo * 0.95, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Gigantic imposing mountains & devil dog statues flanking the vista ("faça as montanhas e estátuas parecerem realmente gigantescas")
  const twoMountainsClosestToRoad: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rotY: number;
    sideSign: -1 | 1;
    dogScale: number;
  }> = [
    { x: -46.0, y: 24.5, z: -116.0, sx: 42.0, sy: 49.0, sz: 34.0, rotY: 0.65, sideSign: -1, dogScale: 1.72 },
    { x: 46.0, y: 24.5, z: -118.0, sx: 42.0, sy: 49.0, sz: 34.0, rotY: 1.95, sideSign: 1, dogScale: 1.72 },
  ];

  interface MountainRigEntry {
    sideSign: -1 | 1;
    massifGroup: THREE.Group;
    mountainMat: THREE.ShaderMaterial;
    dogMat: THREE.ShaderMaterial;
    mainPeakMesh: THREE.Mesh;
    mainPeakBaseY: number;
    mainPeakBaseScaleY: number;
    statueGroup: THREE.Group;
    statueParts: StatuePartFallSpec[];
    upperSpireMeshes: Array<{
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
      baseRot: THREE.Euler;
      driftVec: THREE.Vector3;
      spinZ: number;
      delay: number;
    }>;
    fallingBoulders: Array<{
      mesh: THREE.Mesh;
      startPos: THREE.Vector3;
      vel: THREE.Vector3;
      spin: THREE.Vector3;
      delay: number;
    }>;
    summitWorldPos: THREE.Vector3;
  }

  const mountainRigs: MountainRigEntry[] = [];
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);

  for (const m of twoMountainsClosestToRoad) {
    const massifGroup = new THREE.Group();
    massifGroup.position.set(m.x, 0, m.z);

    const mountainMat = createMountainMat();
    const dogMat = createDogStatueMat();

    // 1. Central Towering Flat-Topped Chiseled Crag Peak
    const mMesh = new THREE.Mesh(mainPeakGeo, mountainMat);
    mMesh.position.set(0, m.y, 0);
    mMesh.scale.set(m.sx, m.sy, m.sz);
    mMesh.rotation.y = m.rotY;
    massifGroup.add(mMesh);

    const upperSpireMeshes: MountainRigEntry['upperSpireMeshes'] = [];

    // 2. Jagged Flanking Rock Buttresses
    const buttressConfigs = [
      { dx: -m.sideSign * 13.0, y: m.y + 1.5, dz: 5.0, sx: 18.5, sy: 39.0, sz: 17.5, rz: m.sideSign * 0.22, ry: 0.8 },
      { dx: m.sideSign * 16.0, y: m.y + 4.0, dz: -2.0, sx: 21.5, sy: 43.0, sz: 19.0, rz: -m.sideSign * 0.24, ry: 2.1 },
      { dx: m.sideSign * 25.0, y: m.y - 2.0, dz: -4.0, sx: 19.0, sy: 34.0, sz: 17.0, rz: -m.sideSign * 0.28, ry: 1.4 },
    ];
    buttressConfigs.forEach((bc, idx) => {
      const spire = new THREE.Mesh(jaggedSpireGeo, mountainMat);
      spire.position.set(bc.dx, bc.y, bc.dz);
      spire.scale.set(bc.sx, bc.sy, bc.sz);
      spire.rotation.set(0, bc.ry, bc.rz);
      massifGroup.add(spire);
      upperSpireMeshes.push({
        mesh: spire,
        basePos: spire.position.clone(),
        baseRot: spire.rotation.clone(),
        driftVec: new THREE.Vector3(-m.sideSign * (2.5 + idx * 1.4), -18.0 - idx * 3.0, 2.5),
        spinZ: m.sideSign * (0.28 + idx * 0.14),
        delay: 0.35 + idx * 0.12,
      });
    });

    // 3. Sharp Pitch-Black Obsidian Rock Spikes & Crag Ribs
    const blackSpikes = [
      { dx: -m.sideSign * 10.5, y: m.y + 12.5, dz: 7.0, sx: 4.1, sy: 17.0, sz: 4.1, rz: m.sideSign * 0.34 },
      { dx: m.sideSign * 12.5, y: m.y + 14.0, dz: 5.0, sx: 4.8, sy: 19.0, sz: 4.8, rz: -m.sideSign * 0.38 },
      { dx: -m.sideSign * 5.8, y: m.y + 16.8, dz: 8.6, sx: 3.3, sy: 13.5, sz: 3.3, rz: m.sideSign * 0.26 },
      { dx: m.sideSign * 6.8, y: m.y + 17.5, dz: 8.0, sx: 3.6, sy: 14.0, sz: 3.6, rz: -m.sideSign * 0.28 },
    ];
    blackSpikes.forEach((bs, idx) => {
      const spike = new THREE.Mesh(sharedGeos.cone, blackObsidianDetailMat);
      spike.position.set(bs.dx, bs.y, bs.dz);
      spike.scale.set(bs.sx, bs.sy, bs.sz);
      spike.rotation.z = bs.rz;
      spike.rotation.x = 0.18;
      massifGroup.add(spike);
      upperSpireMeshes.push({
        mesh: spike,
        basePos: spike.position.clone(),
        baseRot: spike.rotation.clone(),
        driftVec: new THREE.Vector3((idx % 2 === 0 ? -1 : 1) * 8.0, -24.0, 6.0),
        spinZ: (idx % 2 === 0 ? 1 : -1) * 1.4,
        delay: 0.25 + idx * 0.08,
      });
    });

    // 4. Monumental Horned Sitting Dog Statue perched on top of the mountain summit
    const summitY = m.y + m.sy * 0.5 - 0.45;
    const statueParts: StatuePartFallSpec[] = [];
    const dogStatue = buildSittingDogStatueOnPedestal(
      m.sideSign,
      m.dogScale,
      dogMat,
      blackObsidianDetailMat,
      hellhoundEyeGlowMat,
      hellhoundEyeHaloMat,
      statueParts,
    );
    dogStatue.position.set(0, summitY, 0);
    massifGroup.add(dogStatue);

    addStaticBlackOutlines(massifGroup);

    // 5. Large Chunky Falling Rock Boulders visible at long distance during progressive collapse
    const fallingBoulders: MountainRigEntry['fallingBoulders'] = [];
    for (let b = 0; b < 18; b++) {
      const isDark = b % 2 === 0;
      const bMesh = new THREE.Mesh(boulderGeo, isDark ? blackObsidianDetailMat : dogMat);
      const scaleVal = 1.6 + (b % 5) * 0.85;
      bMesh.scale.set(scaleVal * 1.15, scaleVal * 0.9, scaleVal);
      bMesh.visible = false;
      massifGroup.add(bMesh);
      const spreadX = ((b * 7) % 13 - 6) * 2.2 - m.sideSign * 2.5;
      const spreadZ = ((b * 11) % 9 - 4) * 2.1 + 3.0;
      fallingBoulders.push({
        mesh: bMesh,
        startPos: new THREE.Vector3(spreadX * 0.45, summitY + 6.0 + (b % 4) * 3.8, spreadZ * 0.45),
        vel: new THREE.Vector3(spreadX * 1.65, 6.0 + (b % 3) * 4.5, spreadZ * 1.5 + 4.5),
        spin: new THREE.Vector3(2.2 + (b % 3), 1.7 + (b % 2), 2.5),
        delay: 0.08 + (b / 18) * 0.55,
      });
    }

    group.add(massifGroup);
    mountainRigs.push({
      sideSign: m.sideSign,
      massifGroup,
      mountainMat,
      dogMat,
      mainPeakMesh: mMesh,
      mainPeakBaseY: m.y,
      mainPeakBaseScaleY: m.sy,
      statueGroup: dogStatue,
      statueParts,
      upperSpireMeshes,
      fallingBoulders,
      summitWorldPos: new THREE.Vector3(m.x, summitY + 12.0, m.z),
    });
  }

  const applyRigDestruction = (
    rig: MountainRigEntry,
    crack01: number,
    collapse01: number,
    elapsed: number,
  ) => {
    const cMix = THREE.MathUtils.clamp(crack01, 0, 1);
    const colMix = THREE.MathUtils.clamp(collapse01, 0, 1);

    rig.mountainMat.uniforms.uCrackMix.value = cMix;
    rig.mountainMat.uniforms.uTime.value = elapsed;
    rig.dogMat.uniforms.uCrackMix.value = Math.min(1, cMix * 1.15);
    rig.dogMat.uniforms.uTime.value = elapsed;

    // Slight seismic tremble of the entire mountain while cracking before falling
    const preCollapseShake = cMix * (1 - colMix * 0.65) * 0.42;
    rig.statueGroup.position.x = Math.sin(elapsed * 42 + rig.sideSign) * preCollapseShake;
    rig.statueGroup.position.z = Math.cos(elapsed * 37) * preCollapseShake * 0.7;

    // Main peak top settles down slightly when the crown fractures and falls
    const crownSink = THREE.MathUtils.smoothstep(colMix, 0.35, 1.0);
    rig.mainPeakMesh.scale.y = rig.mainPeakBaseScaleY * (1 - crownSink * 0.22);
    rig.mainPeakMesh.position.y = rig.mainPeakBaseY - crownSink * 5.2;

    // Statue chunks progressively crack, tilt, detach, and plummet down the mountainside
    for (const part of rig.statueParts) {
      if (part.isEyeOrHalo) {
        part.mesh.visible = colMix < 0.18;
        continue;
      }
      if (colMix <= part.delay) {
        part.mesh.visible = true;
        part.mesh.position.copy(part.basePos);
        part.mesh.rotation.copy(part.baseRot);
        part.mesh.scale.copy(part.baseScale);
      } else {
        const localT = THREE.MathUtils.clamp((colMix - part.delay) / Math.max(0.18, 1 - part.delay), 0, 1);
        if (part.isSummitFloorPart) {
          // Pedestal crumbles and sinks inward into the shattered peak
          part.mesh.visible = localT < 0.94;
          part.mesh.position.set(
            part.basePos.x + part.driftVec.x * 0.35 * localT,
            part.basePos.y - localT * 10.5,
            part.basePos.z + part.driftVec.z * 0.35 * localT,
          );
          part.mesh.rotation.set(
            part.baseRot.x + part.spinVec.x * 0.45 * localT,
            part.baseRot.y + part.spinVec.y * 0.3 * localT,
            part.baseRot.z + part.spinVec.z * 0.45 * localT,
          );
        } else {
          const gravityDrop = 0.5 * part.fallSpeedY * localT * localT * 3.1;
          part.mesh.visible = localT < 0.98;
          part.mesh.position.set(
            part.basePos.x + part.driftVec.x * localT,
            part.basePos.y + part.driftVec.y * localT - gravityDrop,
            part.basePos.z + part.driftVec.z * localT,
          );
          part.mesh.rotation.set(
            part.baseRot.x + part.spinVec.x * localT * 2.2,
            part.baseRot.y + part.spinVec.y * localT * 1.8,
            part.baseRot.z + part.spinVec.z * localT * 2.4,
          );
          const shrink = 1 - THREE.MathUtils.smoothstep(localT, 0.78, 1.0);
          part.mesh.scale.copy(part.baseScale).multiplyScalar(Math.max(0.05, shrink));
        }
      }
    }

    // Flanking mountain crag spires & obsidian spikes shear off as the collapse deepens
    for (const sp of rig.upperSpireMeshes) {
      if (colMix <= sp.delay) {
        sp.mesh.position.copy(sp.basePos);
        sp.mesh.rotation.copy(sp.baseRot);
      } else {
        const st = THREE.MathUtils.clamp((colMix - sp.delay) / Math.max(0.2, 1 - sp.delay), 0, 1);
        const stSq = st * st;
        sp.mesh.position.set(
          sp.basePos.x + sp.driftVec.x * st,
          sp.basePos.y + sp.driftVec.y * stSq,
          sp.basePos.z + sp.driftVec.z * st,
        );
        sp.mesh.rotation.set(sp.baseRot.x + st * 0.35, sp.baseRot.y, sp.baseRot.z + sp.spinZ * st);
      }
    }

    // Large falling rock boulders visible even from 110m away
    for (const b of rig.fallingBoulders) {
      if (colMix <= b.delay) {
        b.mesh.visible = false;
      } else {
        const bt = THREE.MathUtils.clamp((colMix - b.delay) / Math.max(0.22, 1 - b.delay), 0, 1);
        const drop = 0.5 * 56.0 * bt * bt;
        b.mesh.visible = bt < 0.96;
        b.mesh.position.set(
          b.startPos.x + b.vel.x * bt * 2.1,
          b.startPos.y + b.vel.y * bt - drop,
          b.startPos.z + b.vel.z * bt * 2.1,
        );
        b.mesh.rotation.set(b.spin.x * bt * 2.5, b.spin.y * bt * 2.5, b.spin.z * bt * 2.5);
      }
    }
  };

  const resetDestruction = () => {
    for (const rig of mountainRigs) {
      applyRigDestruction(rig, 0, 0, 0);
    }
  };

  const setDestructionState = (
    leftCrack01: number,
    leftCollapse01: number,
    rightCrack01: number,
    rightCollapse01: number,
    elapsed = 0,
  ) => {
    if (mountainRigs[0]) {
      applyRigDestruction(mountainRigs[0], leftCrack01, leftCollapse01, elapsed);
    }
    if (mountainRigs[1]) {
      applyRigDestruction(mountainRigs[1], rightCrack01, rightCollapse01, elapsed);
    }
  };

  return {
    group,
    update: () => {
      // Preserved compatibility during idle/menu preview
    },
    setDestructionState,
    resetDestruction,
    getSummitWorldPositions: () => [
      mountainRigs[0]?.summitWorldPos.clone() ?? new THREE.Vector3(-46, 48, -116),
      mountainRigs[1]?.summitWorldPos.clone() ?? new THREE.Vector3(46, 48, -118),
    ],
  };
}

/**
 * Builds the Compact, Pure Radial White-Gold Horizon Light at the Summit Tip of the Narrowing Road
 * ("remove esse quadrado de luz da rua, e deixe a luz pouco menor e a estrad ficando menor horizonte")
 * PLUS the Seamless Gaussian Infinite Horizon Fog & Volumetric Atmospheric Mist!
 */
export function buildInfernoHorizonExitPortal(): {
  group: THREE.Group;
  update: (elapsed: number, blackoutMix?: number, approachProgress01?: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Inferno_Horizon_Exit_Portal_And_Infinite_Fog';

  const portalUniforms = {
    uTime: { value: 0 },
    uBlackout: { value: 0 },
    uApproach: { value: 0 },
  };

  // 1. Seamless Gaussian Infinite Horizon Fog / Mist ("efeito de neblina fog la no fundo, como se cenario fosse infinito")
  const horizonFogMat = new THREE.ShaderMaterial({
    uniforms: portalUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBlackout;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float drift = sin(p.x * 3.5 + uTime * 0.25) * 0.08 + cos(p.x * 6.0 - uTime * 0.18) * 0.05;
        float py = p.y + drift;

        // Smooth Gaussian envelope fading to 0.0 well before all 4 borders of the quad!
        float gaussY = exp(-py * py * 3.8) * smoothstep(1.0, 0.18, abs(p.y));
        float gaussX = exp(-p.x * p.x * 1.8) * smoothstep(1.0, 0.15, abs(p.x));
        float mistMask = gaussY * gaussX;
        if (mistMask <= 0.01) discard;

        float centerWarmth = exp(-p.x * p.x * 6.5);
        vec3 deepCrimsonFog = vec3(0.80, 0.14, 0.08);
        vec3 fieryAmberFog = vec3(0.98, 0.44, 0.14);
        vec3 portalWhiteMist = vec3(1.0, 0.96, 0.88);
        vec3 deadAbyssFog = vec3(0.025, 0.012, 0.02);

        vec3 col = mix(deepCrimsonFog, fieryAmberFog, clamp(0.5 - py * 0.5, 0.0, 1.0));
        col = mix(col, portalWhiteMist, centerWarmth * 0.48 * (1.0 - smoothstep(0.05, 0.72, uBlackout)));
        col = mix(col, deadAbyssFog, clamp(uBlackout * 0.92, 0.0, 0.94));

        float alpha = clamp(mistMask * (0.42 + centerWarmth * 0.18 * (1.0 - uBlackout * 0.65) + uBlackout * 0.22), 0.0, 0.78);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const fogLayer1 = new THREE.Mesh(new THREE.PlaneGeometry(360, 95), horizonFogMat);
  fogLayer1.position.set(0, 18.0, -148.0);
  group.add(fogLayer1);

  const fogLayer2 = new THREE.Mesh(new THREE.PlaneGeometry(400, 110), horizonFogMat);
  fogLayer2.position.set(0, 27.5, -174.0);
  group.add(fogLayer2);

  const fogLayer3 = new THREE.Mesh(new THREE.PlaneGeometry(450, 130), horizonFogMat);
  fogLayer3.position.set(0, 36.0, -206.0);
  group.add(fogLayer3);

  // 2. Compact, Pure Circular Radial White-Gold Light at the Summit Tip of the Narrowing Road (z = -178.0, y = 33.2)
  // ("remove esse quadrado de luz da rua, e deixe a luz pouco menor")
  const portalMat = new THREE.ShaderMaterial({
    uniforms: portalUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBlackout;
      uniform float uApproach;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Ao se aproximar do final, a luz fica pouco maior e depois pisca se apagando lentamente (nunca apaga de supetão!)
        float approachGlow = 1.0 + smoothstep(0.45, 1.0, uApproach) * 0.36;
        float slowBlink = 0.60 + 0.40 * sin(uTime * 8.5) * (0.72 + 0.28 * cos(uTime * 19.0));
        float flickerFade = mix(1.0, max(0.18, slowBlink), smoothstep(0.10, 0.92, uBlackout));
        float lightPower = mix(1.0, 0.42, smoothstep(0.18, 1.0, uBlackout)) * flickerFade * approachGlow;

        float rr = r * mix(1.0, 0.88, smoothstep(0.50, 1.0, uApproach));
        float pulse = 0.94 + 0.06 * sin(uTime * 3.5);
        float whiteHotCore = exp(-rr * rr * 14.0) * 1.85 * pulse;
        float innerWhiteGlow = exp(-rr * 4.2) * 1.28;
        float outerHalo = exp(-rr * 2.5) * 0.68 * smoothstep(1.0, 0.18, r);

        // Soft radial crepuscular rays around the circular horizon light
        float angle = atan(p.y, p.x);
        float rayWave = pow(sin(angle * 8.0 + uTime * 0.55) * 0.5 + 0.5, 2.2) * 0.58
                      + pow(cos(angle * 14.0 - uTime * 0.75) * 0.5 + 0.5, 2.4) * 0.44;
        float rays = rayWave * exp(-rr * 2.6) * smoothstep(0.03, 0.15, r) * 1.08;

        vec3 pureWhite = vec3(1.0, 1.0, 1.0);
        vec3 warmWhiteCorona = vec3(1.0, 0.98, 0.92);
        vec3 outerGoldAmber = vec3(1.0, 0.78, 0.36);

        vec3 col = (outerGoldAmber * (outerHalo + rays * 0.72)
                 + warmWhiteCorona * (innerWhiteGlow + rays * 0.96)
                 + pureWhite * (whiteHotCore * 2.15)) * lightPower;

        float alpha = clamp((whiteHotCore + innerWhiteGlow * 0.92 + outerHalo * 0.62 + rays * 0.82) * smoothstep(1.0, 0.68, r) * lightPower, 0.0, 1.0);
        if (alpha <= 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Compact 44x44 pure circular radial light quad at the summit tip of the road (rendered in front of fog layers, zero square road patch!)
  const portalQuad = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), portalMat);
  portalQuad.position.set(0, 33.8, -168.0);
  portalQuad.renderOrder = 25;
  group.add(portalQuad);

  return {
    group,
    update: (elapsed: number, blackoutMix = 0, approachProgress01 = 0) => {
      const clampedApproach = THREE.MathUtils.clamp(approachProgress01, 0, 1);
      portalUniforms.uTime.value = elapsed;
      portalUniforms.uBlackout.value = THREE.MathUtils.clamp(blackoutMix, 0, 1);
      portalUniforms.uApproach.value = clampedApproach;
      const growScale = 1.0 + THREE.MathUtils.smoothstep(clampedApproach, 0.45, 1.0) * 0.54;
      portalQuad.scale.setScalar(growScale);
      portalQuad.visible = true;
    },
  };
}

const sharedInfernoFireUniforms = {
  uTime: { value: 0 },
};

const infernoRoaringFireMat = new THREE.ShaderMaterial({
  uniforms: sharedInfernoFireUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uWorldCurveY;
    uniform float uWorldCurveX;
    uniform float uCurveStartZ;
    uniform float uLadeiraSlope;
    uniform float uRoadWindPhase;
    uniform float uInfernoMapMix;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float curveDist = max(0.0, -(wp.z - uCurveStartZ));
      float curveDistSq = curveDist * curveDist;
      float ladeiraBowl = 9.6 * smoothstep(4.0, 64.0, curveDist) * (1.0 - 0.18 * smoothstep(64.0, 155.0, curveDist));
      float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);

      float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
      float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
      float infernoSkyClimb = pow(infernoClimbDist / 165.0, 1.72) * 34.5;
      float infernoY = infernoDip + infernoSkyClimb;
      float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, smoothstep(162.0, 172.0, curveDist));
      float infernoPinchX = wp.x * pinchFactor;

      wp.y *= mix(1.0, max(0.04, 1.0 + pinchFactor), uInfernoMapMix);
      wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
      wp.x += infernoPinchX * uInfernoMapMix;
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      float xCentered = (vUv.x - 0.5) * 2.0;
      float yNorm = vUv.y;

      // Dynamic multi-tongue roaring flame distortion
      float seed = vWorldPos.z * 0.35 + vWorldPos.x * 0.25;
      float wave1 = sin(yNorm * 9.5 - uTime * 8.2 + seed) * 0.22 * yNorm;
      float wave2 = cos(yNorm * 16.0 - uTime * 11.5 - seed * 1.7) * 0.14 * yNorm;
      float tongueJagged = sin(vUv.x * 18.0 + uTime * 5.5 + seed) * 0.12 * yNorm;

      float distFromCenter = abs(xCentered + wave1 + wave2) + tongueJagged;
      float widthAtHeight = mix(0.92, 0.18, pow(yNorm, 1.15));
      float flameMask = smoothstep(widthAtHeight, widthAtHeight * 0.25, distFromCenter) * smoothstep(0.0, 0.12, yNorm) * smoothstep(1.0, 0.72, yNorm);
      if (flameMask <= 0.02) discard;

      // Vibrant Cartoon Fire Palette: White-Yellow Core -> Bright Gold -> Fiery Orange -> Crimson Tip
      float coreIntensity = smoothstep(widthAtHeight * 0.75, 0.0, distFromCenter) * (1.0 - yNorm * 0.62);
      vec3 crimsonTip = vec3(0.92, 0.14, 0.05);
      vec3 brightOrange = vec3(1.0, 0.48, 0.04);
      vec3 goldenYellow = vec3(1.0, 0.88, 0.22);
      vec3 incandescentWhite = vec3(1.0, 0.99, 0.85);

      vec3 col = mix(crimsonTip, brightOrange, smoothstep(0.05, 0.42, flameMask));
      col = mix(col, goldenYellow, smoothstep(0.25, 0.68, coreIntensity));
      col = mix(col, incandescentWhite, smoothstep(0.62, 0.92, coreIntensity));

      float alpha = clamp(flameMask * 1.15, 0.0, 0.96);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
Object.assign(infernoRoaringFireMat.uniforms, {
  uWorldCurveY: worldCurveUniforms.uWorldCurveY,
  uWorldCurveX: worldCurveUniforms.uWorldCurveX,
  uCurveStartZ: worldCurveUniforms.uCurveStartZ,
  uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
  uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
  uInfernoMapMix: worldCurveUniforms.uInfernoMapMix,
});

export function updateInfernoFireTime(elapsed: number): void {
  sharedInfernoFireUniforms.uTime.value = elapsed;
}

const charredWoodMat = new THREE.MeshStandardMaterial({
  color: 0x240c0a,
  roughness: 0.9,
});
applyWorldCurvatureToMaterial(charredWoodMat);

const fallenWireBlackMat = new THREE.MeshBasicMaterial({
  color: 0x120505,
});
applyWorldCurvatureToMaterial(fallenWireBlackMat);

const brokenFenceWoodMat = new THREE.MeshStandardMaterial({
  color: 0x6e2c1b,
  roughness: 0.84,
});
applyWorldCurvatureToMaterial(brokenFenceWoodMat);

const rubbleRockDarkMat = new THREE.MeshStandardMaterial({
  color: 0x451816,
  roughness: 0.88,
  flatShading: true,
});
applyWorldCurvatureToMaterial(rubbleRockDarkMat);

const rubbleRockLitMat = new THREE.MeshStandardMaterial({
  color: 0x6b2621,
  roughness: 0.84,
  flatShading: true,
});
applyWorldCurvatureToMaterial(rubbleRockLitMat);

// Volumetric C2 Quintic FBM Billowing Smoke Plume Shader for Burning Houses ("melhore nessas fumacas das casas pegando fogo")
// Eliminates hard-edged 3D spheres/bubbles and renders soft, curling, fire-lit charcoal smoke plumes!
const infernoBillowingSmokeMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: sharedInfernoFireUniforms.uTime,
    uWorldCurveY: worldCurveUniforms.uWorldCurveY,
    uWorldCurveX: worldCurveUniforms.uWorldCurveX,
    uCurveStartZ: worldCurveUniforms.uCurveStartZ,
    uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
    uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
    uInfernoMapMix: worldCurveUniforms.uInfernoMapMix,
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  blending: THREE.NormalBlending,
  vertexShader: `
    uniform float uWorldCurveY;
    uniform float uWorldCurveX;
    uniform float uCurveStartZ;
    uniform float uLadeiraSlope;
    uniform float uRoadWindPhase;
    uniform float uInfernoMapMix;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float curveDist = max(0.0, -(wp.z - uCurveStartZ));
      float curveDistSq = curveDist * curveDist;
      float ladeiraBowl = 9.6 * smoothstep(4.0, 64.0, curveDist) * (1.0 - 0.18 * smoothstep(64.0, 155.0, curveDist));
      float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);

      float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
      float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
      float infernoSkyClimb = pow(infernoClimbDist / 165.0, 1.72) * 34.5;
      float infernoY = infernoDip + infernoSkyClimb;
      float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, smoothstep(162.0, 172.0, curveDist));
      float infernoPinchX = wp.x * pinchFactor;

      wp.y *= mix(1.0, max(0.04, 1.0 + pinchFactor), uInfernoMapMix);
      wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
      wp.x += infernoPinchX * uInfernoMapMix;
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vWorldPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float quinticNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbmSmoke(vec2 p) {
      float v = 0.0;
      float amp = 0.52;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += amp * quinticNoise(p);
        p = rot * p * 2.04 + vec2(11.7, 7.3);
        amp *= 0.50;
      }
      return v;
    }

    void main() {
      float xCentered = (vUv.x - 0.5) * 2.0;
      float yNorm = vUv.y;

      float seed = floor(abs(vWorldPos.z) * 0.25 + abs(vWorldPos.x) * 0.15);
      float sway = sin(yNorm * 4.2 - uTime * 1.35 + seed) * 0.24 * pow(yNorm, 0.85);
      float px = xCentered + sway;

      // Plume widens organically as it rises and billow-curls via FBM noise
      float plumeHalfWidth = mix(0.36, 0.82, smoothstep(0.0, 0.85, yNorm));
      vec2 noiseUv = vec2(px * 1.9 + seed * 1.7, yNorm * 3.2 - uTime * 0.95);
      float n = fbmSmoke(noiseUv);
      float nDetail = fbmSmoke(noiseUv * 2.1 + vec2(0.0, -uTime * 0.55));

      float radialDist = abs(px) / max(0.1, plumeHalfWidth);
      float billowEdge = radialDist - (n - 0.45) * 0.68;
      float radialMask = smoothstep(1.0, 0.18, billowEdge) * smoothstep(1.0, 0.08, abs(xCentered));
      float verticalMask = smoothstep(0.0, 0.16, yNorm) * smoothstep(1.0, 0.32, yNorm);

      float density = clamp(radialMask * verticalMask * (0.65 + 0.55 * n), 0.0, 1.0);
      if (density <= 0.015) discard;

      // Fire-lit warm amber-orange glow at the base of the smoke column -> deep charcoal-black soot above
      float fireUnderlight = exp(-yNorm * 3.4) * smoothstep(0.95, 0.15, radialDist);
      vec3 deepCharcoalSoot = vec3(0.06, 0.015, 0.015);
      vec3 darkCrimsonSmoke = vec3(0.22, 0.04, 0.03);
      vec3 fireLitAmberBase = vec3(0.96, 0.36, 0.07);

      vec3 smokeCol = mix(deepCharcoalSoot, darkCrimsonSmoke, smoothstep(0.28, 0.78, nDetail));
      smokeCol = mix(smokeCol, fireLitAmberBase, clamp(fireUnderlight * 0.88, 0.0, 0.92));

      float alpha = clamp(density * 0.68, 0.0, 0.64);
      gl_FragColor = vec4(smokeCol, alpha);
    }
  `,
});

const burntCarBodyMat = new THREE.MeshStandardMaterial({
  color: 0x8c331e,
  roughness: 0.78,
  metalness: 0.22,
});
applyWorldCurvatureToMaterial(burntCarBodyMat);

const infernoWindowFireCoreMat = new THREE.MeshBasicMaterial({
  color: 0xfde047,
  fog: false,
});
applyWorldCurvatureToMaterial(infernoWindowFireCoreMat);

const infernoPoleLampAmberMat = new THREE.MeshBasicMaterial({
  color: 0xfbbf24,
  fog: false,
});
applyWorldCurvatureToMaterial(infernoPoleLampAmberMat);

// Soft, feather-edged radial streetlight glow shader (zero hard sphere circles!)
const infernoSoftLampGlowMat = new THREE.ShaderMaterial({
  uniforms: {
    uWorldCurveY: worldCurveUniforms.uWorldCurveY,
    uWorldCurveX: worldCurveUniforms.uWorldCurveX,
    uCurveStartZ: worldCurveUniforms.uCurveStartZ,
    uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
    uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
    uInfernoMapMix: worldCurveUniforms.uInfernoMapMix,
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uWorldCurveY;
    uniform float uWorldCurveX;
    uniform float uCurveStartZ;
    uniform float uLadeiraSlope;
    uniform float uRoadWindPhase;
    uniform float uInfernoMapMix;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float curveDist = max(0.0, -(wp.z - uCurveStartZ));
      float curveDistSq = curveDist * curveDist;
      float ladeiraBowl = 9.6 * smoothstep(4.0, 64.0, curveDist) * (1.0 - 0.18 * smoothstep(64.0, 155.0, curveDist));
      float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);

      float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
      float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
      float infernoSkyClimb = pow(infernoClimbDist / 165.0, 1.72) * 34.5;
      float infernoY = infernoDip + infernoSkyClimb;
      float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, smoothstep(162.0, 172.0, curveDist));
      float infernoPinchX = wp.x * pinchFactor;

      wp.y *= mix(1.0, max(0.04, 1.0 + pinchFactor), uInfernoMapMix);
      wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
      wp.x += infernoPinchX * uInfernoMapMix;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float glow = exp(-r * r * 4.8) * smoothstep(1.0, 0.18, r);
      vec3 col = mix(vec3(0.98, 0.42, 0.06), vec3(1.0, 0.92, 0.45), exp(-r * r * 6.5));
      gl_FragColor = vec4(col, glow * 0.72);
    }
  `,
});

const lowPolyBoulderGeo = new THREE.DodecahedronGeometry(0.65, 0);

/**
 * Builds a Charred Leafless Dead Tree with Twisted Black Branches ("árvore seca queimada" from the reference image)
 */
function buildCharredDeadTree(scale = 1.0, seed = 0): THREE.Group {
  const g = new THREE.Group();

  const trunk = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
  trunk.scale.set(0.24 * scale, 3.6 * scale, 0.24 * scale);
  trunk.position.set(0, 1.8 * scale, 0);
  trunk.rotation.z = (seed % 2 === 0 ? 1 : -1) * 0.08;
  g.add(trunk);

  const branches = [
    { x: -0.55, y: 3.4, z: 0.1, sx: 0.14, sy: 2.1, rotZ: 0.58, rotX: 0.12 },
    { x: 0.52, y: 3.2, z: -0.1, sx: 0.14, sy: 2.0, rotZ: -0.52, rotX: -0.14 },
    { x: -1.15, y: 4.3, z: 0.2, sx: 0.08, sy: 1.35, rotZ: 0.88, rotX: 0.2 },
    { x: -0.35, y: 4.4, z: 0.05, sx: 0.08, sy: 1.25, rotZ: 0.22, rotX: -0.18 },
    { x: 1.08, y: 4.1, z: -0.15, sx: 0.08, sy: 1.4, rotZ: -0.82, rotX: -0.22 },
    { x: 0.28, y: 4.3, z: 0.12, sx: 0.08, sy: 1.3, rotZ: -0.18, rotX: 0.24 },
  ];
  for (const b of branches) {
    const br = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
    br.scale.set(b.sx * scale, b.sy * scale, b.sx * scale);
    br.position.set(b.x * scale, b.y * scale, b.z * scale);
    br.rotation.set(b.rotX, 0, b.rotZ);
    g.add(br);
  }
  return g;
}

/**
 * Builds a Partially Broken Wooden Outdoor Billboard in the Roadside Corner reading "SUA LOGO AQUI"
 * ("se possivel coloque uns autdor no canto e escrito sua logo aqui. placa de madeira assim das casas e autdor meio que quebrado").
 */
function buildInfernoBrokenWoodenBillboard(
  side: 'left' | 'right',
  maxAnisotropy = 4,
): THREE.Group {
  const bGroup = new THREE.Group();
  const sign = side === 'left' ? -1 : 1;

  const billboardTex = getInfernoWoodenBillboardTexture(maxAnisotropy);
  const billboardSignMat = new THREE.MeshStandardMaterial({
    map: billboardTex,
    roughness: 0.78,
    metalness: 0.04,
    emissive: new THREE.Color(0x7a2614),
    emissiveMap: billboardTex,
    emissiveIntensity: 0.48,
  });
  applyWorldCurvatureToMaterial(billboardSignMat);

  // 1. Two Weathered Wooden Support Posts + Broken Diagonal Strut
  const leftPost = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
  leftPost.scale.set(0.22, 3.65, 0.22);
  leftPost.position.set(-1.22, 1.82, -0.14);
  leftPost.rotation.z = 0.04;
  bGroup.add(leftPost);

  const rightPost = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
  rightPost.scale.set(0.22, 3.42, 0.22);
  rightPost.position.set(1.22, 1.71, -0.14);
  rightPost.rotation.z = -0.05;
  bGroup.add(rightPost);

  // Snapped diagonal wooden support brace under the board
  const diagBrace = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
  diagBrace.scale.set(2.15, 0.14, 0.14);
  diagBrace.position.set(-0.32, 1.55, -0.15);
  diagBrace.rotation.z = 0.44;
  bGroup.add(diagBrace);

  // 2. Tilted / Partially Broken Wooden Billboard Panel ("autdor meio que quebrado escrito SUA LOGO AQUI")
  const boardPivot = new THREE.Group();
  boardPivot.position.set(0, 2.68, 0);
  // Tilted slightly so it looks half-broken and weathered
  boardPivot.rotation.z = sign * 0.085;
  boardPivot.rotation.x = 0.03;

  // Wooden backing board (offset behind signFace so zero Z-fighting occurs)
  const backingBoard = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
  backingBoard.scale.set(3.22, 1.76, 0.12);
  backingBoard.position.set(0, 0, -0.08);
  boardPivot.add(backingBoard);

  // Painted wooden plank face with "SUA LOGO AQUI"
  const signFace = new THREE.Mesh(sharedGeos.unitBox, billboardSignMat);
  signFace.scale.set(3.10, 1.66, 0.06);
  signFace.position.set(0, 0, 0.03);
  signFace.userData.noCartoonOutline = true;
  boardPivot.add(signFace);

  // Broken wooden top frame molding — left half intact, right half snapped and hanging down at an angle!
  const topFrameLeft = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
  topFrameLeft.scale.set(1.68, 0.15, 0.20);
  topFrameLeft.position.set(-0.78, 0.88, 0.02);
  boardPivot.add(topFrameLeft);

  const topFrameSnapped = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
  topFrameSnapped.scale.set(1.52, 0.15, 0.20);
  topFrameSnapped.position.set(0.84, 0.72, 0.08);
  topFrameSnapped.rotation.z = -0.34;
  boardPivot.add(topFrameSnapped);

  // Splintered hanging wooden plank shard at the bottom corner ("meio que quebrado")
  const hangingPlank = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
  hangingPlank.scale.set(1.28, 0.26, 0.10);
  hangingPlank.position.set(0.88, -0.94, 0.05);
  hangingPlank.rotation.z = -0.26;
  boardPivot.add(hangingPlank);

  bGroup.add(boardPivot);

  // Fallen broken wooden plank resting on the ground beneath the outdoor billboard
  const fallenPlank = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
  fallenPlank.scale.set(1.75, 0.12, 0.32);
  fallenPlank.position.set(0.25, 0.10, 0.38);
  fallenPlank.rotation.y = 0.28;
  fallenPlank.rotation.z = 0.06;
  bGroup.add(fallenPlank);

  return bGroup;
}

/**
 * Helper to create a 3D fallen wire tube or snapped cable segment between a sequence of 3D points.
 */
function buildFallenWireCurveMesh(points: THREE.Vector3[], radius = 0.032): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 12, radius, 5, false);
  const mesh = new THREE.Mesh(geo, fallenWireBlackMat);
  mesh.userData.noCartoonOutline = true;
  return mesh;
}

/**
 * Builds an Apocalyptic Wooden Cross-Arm Utility Pole where SOME poles are snapped/broken in half
 * and ALL utility wires are snapped and fallen to the ground ("e os postes deixe alguns quebrados e os fios dos postes todos caido")!
 */
function buildInfernoBrokenPoleAndFallenWires(
  side: 'left' | 'right',
  variantIndex: number,
): THREE.Group {
  const poleGroup = new THREE.Group();
  const sign = side === 'left' ? -1 : 1;
  const roadDir = -sign; // +1 towards road for left pole, -1 towards road for right pole
  const isSnappedInHalf = variantIndex % 2 === 1;

  if (isSnappedInHalf) {
    // BROKEN / SNAPPED POLE ("alguns postes quebrados"):
    // 1. Lower splintered wooden stump
    const lowerStump = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
    lowerStump.scale.set(0.24, 3.2, 0.24);
    lowerStump.position.set(0, 1.6, 0);
    lowerStump.rotation.z = roadDir * 0.08;
    poleGroup.add(lowerStump);

    for (let s = 0; s < 3; s++) {
      const splinter = new THREE.Mesh(sharedGeos.cone, charredWoodMat);
      splinter.scale.set(0.08, 0.55, 0.08);
      splinter.position.set((s - 1) * 0.07, 3.25, (s % 2) * 0.06);
      splinter.rotation.z = (s - 1) * 0.18;
      poleGroup.add(splinter);
    }

    // 2. Snapped Upper Pole Section hanging over at a steep broken angle
    const brokenUpperPivot = new THREE.Group();
    brokenUpperPivot.position.set(roadDir * 0.14, 3.05, 0);
    brokenUpperPivot.rotation.z = roadDir * 0.58;
    brokenUpperPivot.rotation.x = 0.18;

    const upperShaft = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
    upperShaft.scale.set(0.21, 3.1, 0.21);
    upperShaft.position.set(0, 1.55, 0);
    brokenUpperPivot.add(upperShaft);

    const crossbar = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    crossbar.scale.set(1.85, 0.16, 0.16);
    crossbar.position.set(0, 2.55, 0);
    crossbar.rotation.z = -roadDir * 0.34;
    brokenUpperPivot.add(crossbar);

    const lampArm = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    lampArm.scale.set(1.45, 0.10, 0.10);
    lampArm.position.set(roadDir * 0.72, 1.95, 0);
    lampArm.rotation.z = roadDir * 0.18;
    brokenUpperPivot.add(lampArm);

    const lampHead = new THREE.Mesh(sharedGeos.unitBox, infernoPoleLampAmberMat);
    lampHead.scale.set(0.46, 0.16, 0.28);
    lampHead.position.set(roadDir * 1.38, 2.05, 0);
    brokenUpperPivot.add(lampHead);

    const lampGlowQuad = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoSoftLampGlowMat);
    lampGlowQuad.scale.set(2.6, 2.6, 1);
    lampGlowQuad.position.set(roadDir * 1.38, 1.92, 0.18);
    lampGlowQuad.userData.noCartoonOutline = true;
    brokenUpperPivot.add(lampGlowQuad);

    poleGroup.add(brokenUpperPivot);

    // 3. ALL WIRES FALLEN TO THE GROUND ("os fios dos postes todos caido"):
    // Smooth catenary curves that drape down onto the sidewalk (y >= 0.08) without dipping below ground!
    const wire1 = buildFallenWireCurveMesh([
      new THREE.Vector3(roadDir * 1.25, 4.75, -0.15),
      new THREE.Vector3(roadDir * 1.05, 2.35, -1.55),
      new THREE.Vector3(roadDir * 0.65, 0.48, -3.20),
      new THREE.Vector3(roadDir * 0.35, 0.12, -5.40),
      new THREE.Vector3(-roadDir * 0.35, 0.10, -8.20),
    ]);
    poleGroup.add(wire1);

    const wire2 = buildFallenWireCurveMesh([
      new THREE.Vector3(roadDir * 1.65, 4.15, 0.15),
      new THREE.Vector3(roadDir * 1.25, 1.85, 1.75),
      new THREE.Vector3(roadDir * 0.65, 0.42, 3.45),
      new THREE.Vector3(-roadDir * 0.25, 0.10, 5.80),
    ]);
    poleGroup.add(wire2);

    const danglingWhip = buildFallenWireCurveMesh([
      new THREE.Vector3(roadDir * 0.65, 4.85, 0.10),
      new THREE.Vector3(roadDir * 0.72, 2.65, 0.38),
      new THREE.Vector3(roadDir * 0.48, 0.85, 0.68),
      new THREE.Vector3(roadDir * 0.22, 0.12, 1.15),
    ]);
    poleGroup.add(danglingWhip);
  } else {
    // LEANING WOODEN CROSS-POLE WITH BROKEN CROSSBAR & ALL WIRES FALLEN TO THE GROUND:
    const tiltAngle = roadDir * (0.14 + (variantIndex % 3) * 0.035);
    const polePivot = new THREE.Group();
    polePivot.rotation.z = tiltAngle;

    const mainShaft = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
    mainShaft.scale.set(0.23, 6.4, 0.23);
    mainShaft.position.set(0, 3.2, 0);
    polePivot.add(mainShaft);

    const topCrossbar = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    topCrossbar.scale.set(2.05, 0.18, 0.18);
    topCrossbar.position.set(0, 5.65, 0);
    topCrossbar.rotation.z = -roadDir * 0.22;
    polePivot.add(topCrossbar);

    for (const ix of [-0.82, 0.82]) {
      const pin = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
      pin.scale.set(0.06, 0.26, 0.06);
      pin.position.set(ix, 5.82, 0);
      polePivot.add(pin);
    }

    const lampArm = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    lampArm.scale.set(1.85, 0.11, 0.11);
    lampArm.position.set(roadDir * 0.92, 4.45, 0);
    lampArm.rotation.z = roadDir * 0.12;
    polePivot.add(lampArm);

    const lampHousing = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    lampHousing.scale.set(0.54, 0.18, 0.32);
    lampHousing.position.set(roadDir * 1.82, 4.58, 0);
    polePivot.add(lampHousing);

    const lampBulb = new THREE.Mesh(sharedGeos.unitBox, infernoPoleLampAmberMat);
    lampBulb.scale.set(0.46, 0.10, 0.26);
    lampBulb.position.set(roadDir * 1.82, 4.48, 0);
    polePivot.add(lampBulb);

    const lampGlowQuad = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoSoftLampGlowMat);
    lampGlowQuad.scale.set(3.0, 3.0, 1);
    lampGlowQuad.position.set(roadDir * 1.82, 4.35, 0.18);
    lampGlowQuad.userData.noCartoonOutline = true;
    polePivot.add(lampGlowQuad);

    poleGroup.add(polePivot);

    // ALL WIRES SNAPPED & FALLEN TO THE GROUND ("e os fios dos postes todos caido"):
    const fallenWireA = buildFallenWireCurveMesh([
      new THREE.Vector3(roadDir * 0.20, 5.55, -0.1),
      new THREE.Vector3(roadDir * 0.42, 2.75, -1.7),
      new THREE.Vector3(roadDir * 0.52, 0.55, -3.5),
      new THREE.Vector3(-roadDir * 0.28, 0.12, -6.2),
      new THREE.Vector3(roadDir * 0.22, 0.10, -8.8),
    ]);
    poleGroup.add(fallenWireA);

    const fallenWireB = buildFallenWireCurveMesh([
      new THREE.Vector3(roadDir * 1.35, 5.25, 0.1),
      new THREE.Vector3(roadDir * 1.10, 2.45, 1.8),
      new THREE.Vector3(roadDir * 0.58, 0.48, 3.4),
      new THREE.Vector3(roadDir * 0.18, 0.10, 5.8),
    ]);
    poleGroup.add(fallenWireB);

    const groundCableLoop = buildFallenWireCurveMesh([
      new THREE.Vector3(-roadDir * 0.65, 0.10, -2.4),
      new THREE.Vector3(roadDir * 0.38, 0.11, -0.8),
      new THREE.Vector3(-roadDir * 0.25, 0.10, 1.4),
      new THREE.Vector3(roadDir * 0.48, 0.10, 3.1),
    ]);
    poleGroup.add(groundCableLoop);
  }

  return poleGroup;
}

/**
 * Builds a Towering Destroyed Multi-Story Apartment/Office Building ("coloque alguns predios ao lados destruidos")
 * flanking the apocalyptic Inferno road:
 * - 4 to 6 stories tall (14.5m..20.5m) with scorched concrete facade & floor-slab ledges
 * - Multi-floor grid of blown-out hollow windows & roaring fire-lit windows
 * - Catastrophically collapsed upper stories with tilted broken concrete roof slabs, stair-stepped jagged wall teeth,
 *   exposed twisted steel rebar rods, broken side balconies, and roaring rooftop flames!
 */
function buildInfernoDestroyedTallBuilding(
  variantIndex: number,
  side: 'left' | 'right',
  ruinedWallMat: THREE.Material,
): THREE.Group {
  const bGroup = new THREE.Group();
  const sign = side === 'left' ? -1 : 1;

  const floors = 3 + (variantIndex % 2); // 3 or 4 stories tall so mountain dog statues remain 100% unobstructed
  const floorH = 2.75;
  const totalH = floors * floorH;
  const bWidth = 7.2 + (variantIndex % 2) * 0.8;
  const bDepth = 8.4 + (variantIndex % 3) * 0.6;

  // Main multi-story concrete tower shell
  const mainTower = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
  mainTower.scale.set(bWidth, totalH, bDepth);
  mainTower.position.set(0, totalH * 0.5, 0);
  bGroup.add(mainTower);

  // Horizontal concrete floor-slab ledges between stories
  for (let f = 1; f < floors; f++) {
    const slabLedge = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    slabLedge.scale.set(bWidth + 0.24, 0.20, bDepth + 0.22);
    slabLedge.position.set(0, f * floorH, 0);
    bGroup.add(slabLedge);
  }

  // Multi-story grid of blown-out dark windows & fire-lit windows facing the road and street approach!
  const roadFaceX = -sign * (bWidth * 0.5 + 0.04);
  const winZCols = [-2.5, 0.0, 2.5];

  for (let f = 0; f < floors; f++) {
    const wy = f * floorH + 1.65;
    for (let c = 0; c < winZCols.length; c++) {
      // Top floor corner is collapsed on one side, skip window there for broken silhouette
      if (f === floors - 1 && c === 2) continue;

      const wz = winZCols[c];
      const isOnFire = (f + c + variantIndex) % 2 === 0;

      const winFrame = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
      winFrame.scale.set(0.18, 1.48, 1.44);
      winFrame.position.set(roadFaceX, wy, wz);
      bGroup.add(winFrame);

      if (isOnFire) {
        const fireCore = new THREE.Mesh(sharedGeos.unitBox, infernoWindowFireCoreMat);
        fireCore.scale.set(0.12, 1.24, 1.22);
        fireCore.position.set(roadFaceX + sign * 0.04, wy, wz);
        bGroup.add(fireCore);

        if ((f + c) % 3 === 0) {
          const winFlame = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
          winFlame.scale.set(1.75, 2.35, 1);
          winFlame.rotation.y = sign * (Math.PI * 0.5);
          winFlame.position.set(roadFaceX - sign * 0.18, wy + 0.45, wz);
          winFlame.userData.noCartoonOutline = true;
          bGroup.add(winFlame);
        }
      }

      // Broken tilted concrete balconies on alternating upper stories
      if (f >= 1 && (f + c + variantIndex) % 3 === 1) {
        const balcony = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
        balcony.scale.set(0.95, 0.24, 1.68);
        balcony.position.set(roadFaceX - sign * 0.42, wy - 0.72, wz);
        balcony.rotation.z = sign * (0.16 + (f % 2) * 0.12);
        balcony.rotation.x = ((c % 2) - 0.5) * 0.14;
        bGroup.add(balcony);
      }
    }

    // Front Z-facing windows (visible as player approaches the tall building down the straight road!)
    for (const wx of [-1.8, 1.8]) {
      const zWinFrame = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
      zWinFrame.scale.set(1.38, 1.44, 0.18);
      zWinFrame.position.set(wx, wy, bDepth * 0.5 + 0.04);
      bGroup.add(zWinFrame);

      if ((f + Math.round(wx) + variantIndex) % 2 === 0) {
        const zFireCore = new THREE.Mesh(sharedGeos.unitBox, infernoWindowFireCoreMat);
        zFireCore.scale.set(1.16, 1.20, 0.12);
        zFireCore.position.set(wx, wy, bDepth * 0.5 + 0.01);
        bGroup.add(zFireCore);
      }
    }
  }

  // Catastrophically Collapsed Upper Roof & Jagged Stair-Stepped Broken Wall Blocks ("predios ao lados destruidos")
  for (let b = 0; b < 6; b++) {
    const bz = (b - 2.5) * (bDepth * 0.17);
    const bh = 1.15 + ((b * 2 + variantIndex) % 4) * 0.72;
    const bx = ((b % 2 === 0 ? -1 : 1) * bWidth * 0.28);
    const brokenPillar = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
    brokenPillar.scale.set(1.65, bh, 1.45);
    brokenPillar.position.set(bx, totalH + bh * 0.5 - 0.15, bz);
    brokenPillar.rotation.z = sign * (((b % 3) - 1) * 0.14);
    bGroup.add(brokenPillar);
  }

  // Collapsed Tilted Concrete Roof Slab hanging precariously off the top of the destroyed building
  const collapsedRoofSlab = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
  collapsedRoofSlab.scale.set(bWidth * 0.78, 0.42, bDepth * 0.62);
  collapsedRoofSlab.position.set(-sign * 0.85, totalH + 0.85, 0.6);
  collapsedRoofSlab.rotation.z = sign * 0.34;
  collapsedRoofSlab.rotation.x = 0.18;
  bGroup.add(collapsedRoofSlab);

  // Exposed Twisted Steel Rebar Rods sticking out of the shattered upper concrete walls
  for (let r = 0; r < 6; r++) {
    const rebar = new THREE.Mesh(sharedGeos.cylinder, charredWoodMat);
    rebar.scale.set(0.06, 2.2 + (r % 2) * 0.8, 0.06);
    rebar.position.set(
      -sign * (bWidth * 0.32) + ((r % 3) - 1) * 1.4,
      totalH + 1.1,
      (r - 2.5) * 1.35,
    );
    rebar.rotation.z = sign * (0.22 + (r % 3) * 0.18);
    rebar.rotation.x = ((r % 2) - 0.5) * 0.32;
    rebar.userData.noCartoonOutline = true;
    bGroup.add(rebar);
  }

  // Roaring Conflagration Flames & Rising Smoke on the Collapsed Building Rooftop!
  for (let f = 0; f < 2; f++) {
    const fz = (f - 0.5) * 3.4;
    const roofFlameA = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    roofFlameA.scale.set(5.2, 5.8, 1);
    roofFlameA.position.set(-sign * 0.8, totalH + 2.1, fz);
    roofFlameA.rotation.y = 0.28 * sign;
    roofFlameA.userData.noCartoonOutline = true;
    bGroup.add(roofFlameA);

    const roofFlameB = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    roofFlameB.scale.set(4.8, 5.4, 1);
    roofFlameB.position.set(-sign * 0.6, totalH + 2.0, fz);
    roofFlameB.rotation.y = Math.PI * 0.44 * sign;
    roofFlameB.userData.noCartoonOutline = true;
    bGroup.add(roofFlameB);
  }

  return bGroup;
}

/**
 * Builds a Complete 15.6m Apocalyptic Inferno Roadside Slot for either the 'left' or 'right' side of the road:
 * - Destroyed, roof-collapsed concrete/brick house engulfed in roaring animated flames & soft rising smoke plumes ("as casas destruidas pegando fogo")
 * - Towering Destroyed Multi-Story Buildings ("coloque alguns predios ao lados destruidos") flanking both sides of the road
 * - Broken wooden picket/slat fence along the sidewalk
 * - Scattered angular low-poly volcanic rocks & rubble along the curb edge
 * - Charred leafless dead trees & burnt-out car wrecks
 * - Broken/leaning wooden utility pole with ALL wires snapped and fallen on the ground ("e os postes deixe alguns quebrados e os fios dos postes todos caido")
 */
export function buildInfernoBurningRuinedHouseSlot(
  variantIndex: number,
  side: 'left' | 'right',
  maxAnisotropy = 4,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Inferno_Burning_Ruined_Slot_${side}_${variantIndex}`;
  group.userData.keepAllMeshesVisible = true;

  const sign = side === 'left' ? -1 : 1;
  const wallTex = getInfernoRuinedWallTexture(variantIndex, maxAnisotropy);
  const ruinedWallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  applyWorldCurvatureToMaterial(ruinedWallMat);

  // 1. Primary Ruined House Shell (set at x = -11.8 for left, +11.8 for right)
  const houseX = sign * 11.8;
  const houseW = 6.6;
  const houseD = 8.4 + (variantIndex % 3) * 0.8;
  const stories = variantIndex % 2 === 0 ? 2 : 1;
  const baseH = stories === 2 ? 6.2 : 4.2;

  const houseGroup = new THREE.Group();
  houseGroup.position.set(houseX, 0.22, 0);

  const shell = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
  shell.scale.set(houseW, baseH, houseD);
  shell.position.set(0, baseH * 0.5, 0);
  houseGroup.add(shell);

  // Jagged broken upper wall blocks & collapsed concrete parapet teeth along the top edge ("casas destruídas")
  const frontFaceX = -sign * (houseW * 0.5 + 0.04);
  for (let b = 0; b < 5; b++) {
    const bz = (b - 2) * (houseD * 0.2);
    const bh = 0.55 + ((b + variantIndex) % 3) * 0.42;
    const brokenTooth = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
    brokenTooth.scale.set(0.42, bh, 1.15);
    brokenTooth.position.set(-sign * (houseW * 0.45), baseH + bh * 0.5 - 0.1, bz);
    brokenTooth.rotation.x = ((b % 2) - 0.5) * 0.16;
    houseGroup.add(brokenTooth);
  }

  // Collapsed charred roof rafters sticking out of the top of the burning house
  for (let r = 0; r < 3; r++) {
    const rafter = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    rafter.scale.set(3.8, 0.22, 0.24);
    rafter.position.set(0, baseH + 0.25, (r - 1) * 2.4);
    rafter.rotation.z = sign * (0.28 + r * 0.12);
    houseGroup.add(rafter);
  }

  // Glowing fire-filled hollow window & door openings facing the street!
  const windowZOffsets = [-2.2, 0.0, 2.2];
  for (let w = 0; w < windowZOffsets.length; w++) {
    const wz = windowZOffsets[w];
    const isDoor = w === 1;
    const openH = isDoor ? 2.15 : 1.35;
    const openY = isDoor ? 1.15 : 1.75;

    const frame = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
    frame.scale.set(0.18, openH + 0.24, 1.38);
    frame.position.set(frontFaceX, openY, wz);
    houseGroup.add(frame);

    const fireInterior = new THREE.Mesh(sharedGeos.unitBox, infernoWindowFireCoreMat);
    fireInterior.scale.set(0.12, openH, 1.18);
    fireInterior.position.set(frontFaceX + sign * 0.05, openY, wz);
    houseGroup.add(fireInterior);

    const windowFlame = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    windowFlame.scale.set(1.65, 2.2, 1);
    windowFlame.rotation.y = sign * (Math.PI * 0.5);
    windowFlame.position.set(frontFaceX - sign * 0.18, openY + 0.35, wz);
    windowFlame.userData.noCartoonOutline = true;
    houseGroup.add(windowFlame);

    if (stories === 2) {
      const upperFrame = new THREE.Mesh(sharedGeos.unitBox, charredWoodMat);
      upperFrame.scale.set(0.18, 1.4, 1.36);
      upperFrame.position.set(frontFaceX, 4.45, wz);
      houseGroup.add(upperFrame);

      const upperFire = new THREE.Mesh(sharedGeos.unitBox, infernoWindowFireCoreMat);
      upperFire.scale.set(0.12, 1.2, 1.16);
      upperFire.position.set(frontFaceX + sign * 0.05, 4.45, wz);
      houseGroup.add(upperFire);
    }
  }

  // Roaring Rooftop Conflagration Flames shooting out of the collapsed roof!
  for (let f = 0; f < 3; f++) {
    const fz = (f - 1) * 2.4;
    const flameA = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    flameA.scale.set(4.4, 4.8, 1);
    flameA.position.set(-sign * 0.5, baseH + 1.65, fz);
    flameA.rotation.y = 0.25 * sign;
    flameA.userData.noCartoonOutline = true;
    houseGroup.add(flameA);

    const flameB = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    flameB.scale.set(4.2, 4.5, 1);
    flameB.position.set(-sign * 0.3, baseH + 1.55, fz);
    flameB.rotation.y = Math.PI * 0.42 * sign;
    flameB.userData.noCartoonOutline = true;
    houseGroup.add(flameB);
  }

  // Organic Volumetric FBM Billowing Smoke Plume rising from the burning house roof ("melhore nessas fumacas das casas pegando fogo")
  // Uses camera-facing vertical planes with soft C2 quintic FBM noise (zero hard sphere circles and zero edge-on plane lines!)
  if (variantIndex % 2 === 0) {
    const smokePlumeGeo = sharedGeos.infernoSmokePlume ?? (sharedGeos.infernoSmokePlume = new THREE.PlaneGeometry(6.8, 9.6));
    const smokeX = sign * 2.2;
    const smokeY = baseH + 4.2;
    const smokeZ = ((variantIndex % 3) - 1) * 0.9;

    const smokePlaneA = new THREE.Mesh(smokePlumeGeo, infernoBillowingSmokeMat);
    smokePlaneA.position.set(smokeX, smokeY, smokeZ);
    smokePlaneA.rotation.y = -sign * 0.18;
    smokePlaneA.userData.noCartoonOutline = true;
    houseGroup.add(smokePlaneA);

    const smokePlaneB = new THREE.Mesh(smokePlumeGeo, infernoBillowingSmokeMat);
    smokePlaneB.position.set(smokeX + sign * 1.1, smokeY + 0.8, smokeZ - 1.4);
    smokePlaneB.rotation.y = -sign * 0.12;
    smokePlaneB.userData.noCartoonOutline = true;
    houseGroup.add(smokePlaneB);
  }

  // 1b. Towering Destroyed Multi-Story Buildings on Staggered Slots ("coloque alguns predios ao lados destruidos"):
  // Placed on alternating slots on left and right so there are prominent 4-to-6 story collapsed urban buildings
  // alongside the road while keeping wide sky vistas open between buildings for volcanoes, meteors, and distant creatures!
  const hasTallBuilding =
    (side === 'left' && variantIndex % 3 === 2) ||
    (side === 'right' && variantIndex % 3 === 1);

  if (hasTallBuilding) {
    const tallBuildingTex = getInfernoRuinedWallTexture(variantIndex + 7, maxAnisotropy);
    const tallBuildingMat = new THREE.MeshStandardMaterial({
      map: tallBuildingTex,
      roughness: 0.85,
      metalness: 0.05,
    });
    applyWorldCurvatureToMaterial(tallBuildingMat);

    const destroyedBuilding = buildInfernoDestroyedTallBuilding(variantIndex, side, tallBuildingMat);
    destroyedBuilding.position.set(
      sign * (7.2 + (variantIndex % 2) * 1.2),
      0,
      (variantIndex % 2 === 0 ? -1.6 : 1.4),
    );
    destroyedBuilding.rotation.z = -sign * (0.025 + (variantIndex % 3) * 0.015);
    houseGroup.add(destroyedBuilding);
  } else {
    // Lower Secondary Background Ruin on non-high-rise slots so the skyline is varied and open!
    const bgRuin = new THREE.Mesh(sharedGeos.unitBox, ruinedWallMat);
    const bgH = 5.0 + (variantIndex % 2) * 1.4;
    bgRuin.scale.set(5.8, bgH, 7.0);
    bgRuin.position.set(sign * 8.0, bgH * 0.5, -2.0);
    houseGroup.add(bgRuin);

    const bgFlame = new THREE.Mesh(sharedGeos.infernoUnitPlane, infernoRoaringFireMat);
    bgFlame.scale.set(4.6, 5.0, 1);
    bgFlame.position.set(sign * 5.2, bgH + 1.4, -2.0);
    bgFlame.userData.noCartoonOutline = true;
    houseGroup.add(bgFlame);
  }

  group.add(houseGroup);

  // Determine rock pattern & corner billboard placement per slot
  // ("e tambem na rua faz quebrar padrao igual algumas partes sem predras, uma pedra maior mais ao lado de uma casa")
  const hasCornerBillboard =
    (side === 'left' && (variantIndex === 0 || variantIndex === 2 || variantIndex === 5)) ||
    (side === 'right' && (variantIndex === 0 || variantIndex === 3));

  const rockPattern = hasCornerBillboard
    ? 0
    : side === 'left'
      ? variantIndex === 1 || variantIndex === 3
        ? 1
        : 0
      : variantIndex === 1 || variantIndex === 4
        ? 1
        : variantIndex === 2
          ? 0
          : 2;

  // 2. Broken Wooden Picket / Slat Fence along the Sidewalk Edge (x = +-7.85)
  // Leaves a crushed gap where a giant boulder or corner wooden billboard sits!
  const fenceX = sign * 7.85;
  const fenceRail = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
  fenceRail.scale.set(0.12, 0.14, 12.6);
  fenceRail.position.set(fenceX, 0.88, 0);
  fenceRail.rotation.x = 0.03;
  group.add(fenceRail);

  for (let p = -6; p <= 6; p++) {
    if ((p + variantIndex) % 5 === 0) continue;
    if (hasCornerBillboard && p >= 0 && p <= 5) continue;
    if (rockPattern === 1 && p >= -1 && p <= 4) continue;
    const picket = new THREE.Mesh(sharedGeos.unitBox, brokenFenceWoodMat);
    const ph = 1.18 + ((p * 3 + variantIndex) % 3) * 0.22;
    picket.scale.set(0.1, ph, 0.42);
    picket.position.set(fenceX - sign * 0.05, 0.22 + ph * 0.5, p * 0.98);
    picket.rotation.x = ((p % 3) - 1) * 0.11;
    picket.rotation.z = sign * (((p + 1) % 2) * 0.08);
    group.add(picket);
  }

  // 3. Non-Repetitive Volcanic Rocks & Giant House-Side Boulders
  let rockOffsets: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rotY: number }> = [];

  if (rockPattern === 0) {
    // Pattern 0: Completely clear stretch with NO rocks ("algumas partes sem pedras")!
    rockOffsets = [];
  } else if (rockPattern === 1) {
    // Pattern 1: One HUGE craggy boulder right beside the house on the sidewalk ("uma pedra maior mais ao lado de uma casa")!
    rockOffsets = [
      { x: sign * 6.72, z: 1.6, sx: 2.72, sy: 2.02, sz: 2.38, rotY: 0.75 },
      { x: sign * 5.55, z: -3.4, sx: 0.92, sy: 0.50, sz: 0.82, rotY: 1.85 },
    ];
  } else {
    // Pattern 2: Single isolated medium rock near the curb, rest of the 15.6m slot completely rock-free!
    rockOffsets = [
      { x: sign * 5.58, z: -2.2, sx: 1.32, sy: 0.72, sz: 1.10, rotY: 2.1 },
    ];
  }

  for (let r = 0; r < rockOffsets.length; r++) {
    const ro = rockOffsets[r];
    const rock = new THREE.Mesh(
      lowPolyBoulderGeo,
      r % 2 === 0 ? rubbleRockDarkMat : rubbleRockLitMat,
    );
    rock.scale.set(ro.sx, ro.sy, ro.sz);
    rock.position.set(ro.x, 0.22 + ro.sy * 0.28, ro.z);
    rock.rotation.set(r * 0.3, ro.rotY, 0.15);
    rock.userData.noCartoonOutline = true;
    group.add(rock);
  }

  // 4. Partially Broken Wooden Outdoor Billboard ("coloque uns autdor no canto e escrito sua logo aqui. placa de madeira assim das casas e autdor meio que quebrado")
  // or Charred Leafless Dead Tree on alternating slots (with the parked car completely removed: "remove esse carro parado tambem na calsada")!
  if (hasCornerBillboard) {
    const brokenBillboard = buildInfernoBrokenWoodenBillboard(side, maxAnisotropy);
    // Placed in the open roadside corner in front of the utility pole & outside the house wall so "SUA LOGO AQUI" is 100% unclipped!
    brokenBillboard.position.set(sign * 6.45, 0.22, 2.4);
    brokenBillboard.rotation.y = -sign * 0.26;
    group.add(brokenBillboard);
  } else if (variantIndex % 2 === 0) {
    const deadTree = buildCharredDeadTree(1.08, variantIndex);
    deadTree.position.set(sign * 8.95, 0.22, 4.2);
    group.add(deadTree);
  }

  // 5. Broken / Leaning Wooden Utility Pole with ALL Wires Fallen to the Ground ("e os postes deixe alguns quebrados e os fios dos postes todos caido")!
  const brokenPole = buildInfernoBrokenPoleAndFallenWires(side, variantIndex);
  brokenPole.position.set(sign * 6.32, 0.22, -3.5);
  group.add(brokenPole);

  addCartoonOutlinesToGroup(group);
  mergeStaticMeshesInGroup(group, { preserveLodBuckets: true });
  // Otimização Casca Frontal nas ruínas do Inferno: remove traseira externa e base inferior
  stripHiddenCorridorFacesFromGroup(group, [
    [side === 'left' ? -1 : 1, 0, 0],
    [0, -1, 0],
  ]);
  return group;
}

// Soft Out-of-Focus Gaussian-Blurred Winged Creature Shaders ("deixe essas criaturas voando bem longe e borradas"):
// Renders distant sky creatures with a wide optical depth-of-field blur kernel, atmospheric crimson haze blending,
// zero sharp polygon edges, and zero glowing yellow eyes!
const infernoBlurredCreatureBodyMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  blending: THREE.NormalBlending,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      // Elongated soft torso/tail Gaussian blur kernel
      float d = length(vec2(p.x * 1.35, p.y * 0.90));
      if (d > 1.0) discard;
      float blurMask = exp(-d * d * 3.4) * smoothstep(1.0, 0.12, d);
      vec3 coreCol = vec3(0.12, 0.015, 0.015);
      vec3 hazeEdgeCol = vec3(0.62, 0.10, 0.06);
      vec3 col = mix(hazeEdgeCol, coreCol, blurMask);
      gl_FragColor = vec4(col, blurMask * 0.56);
    }
  `,
});

const infernoBlurredCreatureWingMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  blending: THREE.NormalBlending,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    void main() {
      // Soft out-of-focus arched bat/wyvern wing silhouette with wide Gaussian blur feathering
      float span = vUv.x; // 0 at shoulder, 1 at wingtip
      float chord = (vUv.y - 0.5) * 2.0;
      float archOffset = sin(span * 3.14159) * 0.24;
      float halfWidth = mix(0.66, 0.10, pow(span, 0.82));
      float distFromWing = abs(chord - archOffset) / max(0.08, halfWidth);
      float spanFade = smoothstep(0.0, 0.14, span) * smoothstep(1.0, 0.18, span);
      float wingBlur = exp(-distFromWing * distFromWing * 2.1) * smoothstep(1.40, 0.18, distFromWing) * spanFade;
      if (wingBlur <= 0.01) discard;

      vec3 coreCol = vec3(0.14, 0.02, 0.02);
      vec3 hazeEdgeCol = vec3(0.65, 0.11, 0.06);
      vec3 col = mix(hazeEdgeCol, coreCol, wingBlur);
      gl_FragColor = vec4(col, wingBlur * 0.52);
    }
  `,
});

/**
 * Builds a Distant, Out-of-Focus Blurred Winged Sky Creature Silhouette ("deixe essas criaturas voando bem longe e borradas").
 */
function buildSingleInfernoFlyingCreature(): {
  root: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
} {
  const root = new THREE.Group();

  // Soft Gaussian-blurred body quad (no sharp edges, no yellow eyes!)
  const bodyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), infernoBlurredCreatureBodyMat);
  bodyQuad.rotation.x = -Math.PI * 0.18;
  root.add(bodyQuad);

  const createBlurredWing = (dir: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(dir * 0.25, 0.05, 0.0);

    const wingGeo = new THREE.PlaneGeometry(4.2, 2.4);
    if (dir === -1) {
      // Flip UVs horizontally so span = 0 is at the shoulder for the left wing too
      const uvAttr = wingGeo.attributes.uv;
      for (let i = 0; i < uvAttr.count; i++) {
        uvAttr.setX(i, 1.0 - uvAttr.getX(i));
      }
      uvAttr.needsUpdate = true;
    }

    const wingQuad = new THREE.Mesh(wingGeo, infernoBlurredCreatureWingMat);
    wingQuad.position.set(dir * 1.9, 0.0, 0.0);
    wingQuad.rotation.x = -Math.PI * 0.15;
    pivot.add(wingQuad);

    return pivot;
  };

  const leftWingPivot = createBlurredWing(-1);
  const rightWingPivot = createBlurredWing(1);
  root.add(leftWingPivot);
  root.add(rightWingPivot);

  return { root, leftWingPivot, rightWingPivot };
}

/**
 * Builds the Flock of 6 Distant, Blurry Winged Creatures in the Far Inferno Horizon Sky
 * ("deixe essas criaturas voando bem longe e borradas").
 */
export function buildInfernoFlyingCreatures(): {
  group: THREE.Group;
  update: (elapsed: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'Inferno_Flying_Sky_Creatures';

  const creatures: Array<{
    root: THREE.Group;
    leftWingPivot: THREE.Group;
    rightWingPivot: THREE.Group;
    scale: number;
  }> = [];

  const scales = [1.05, 1.18, 0.98, 1.12, 0.92, 1.02];
  for (let i = 0; i < 6; i++) {
    const c = buildSingleInfernoFlyingCreature();
    c.root.scale.setScalar(scales[i]);
    group.add(c.root);
    creatures.push({ ...c, scale: scales[i] });
  }

  return {
    group,
    update: (elapsed: number) => {
      for (let i = 0; i < creatures.length; i++) {
        const c = creatures[i];
        const pose = computeInfernoFlyingCreaturePose(i, elapsed);
        c.root.position.set(pose.x, pose.y, pose.z);
        c.root.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
        c.leftWingPivot.rotation.z = pose.wingFlapAngle;
        c.rightWingPivot.rotation.z = -pose.wingFlapAngle;
      }
    },
  };
}

/**
 * Constrói o NPC Fantasma do Mapa INFERNO (aguardando na zona de entrega de pizza)
 * e a Alma Libertada que sai do corpo, atravessa o centro da câmera e sobe ao céu!
 */
export interface InfernoGhostCustomerRig {
  root: THREE.Group;
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  wavingArmPivot: THREE.Group;
  catchingArmPivot: THREE.Group;
  auraRing: THREE.Mesh;
  update: (elapsed: number, happyBounce: number) => void;
}

export function buildInfernoGhostCustomerGroup(
  _side?: 'left' | 'right',
  _index?: number
): InfernoGhostCustomerRig {
  const group = new THREE.Group();
  group.name = 'Inferno_Ghost_NPC';
  const phaseOffset = (_index ?? 0) * 1.35 + (_side === 'right' ? 0.7 : 0);

  // Paleta espectral de alto contraste sobre a lava vermelha/laranja: núcleo gelo-ciano + manto índigo-violeta + contorno abissal nítido
  const cloakMainMat = new THREE.MeshToonMaterial({
    color: 0xa5f3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.78,
    transparent: true,
    opacity: 0.96,
    fog: false,
  });
  const hoodTrimMat = new THREE.MeshToonMaterial({
    color: 0x6366f1,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.62,
    fog: false,
  });
  const cowlShadowMat = new THREE.MeshBasicMaterial({
    color: 0x0b1026,
    fog: false,
  });
  const inkOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x090d1a,
    side: THREE.BackSide,
    fog: false,
  });
  const spectralRimMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    fog: false,
  });
  const eyeHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    fog: false,
  });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.55,
    fog: false,
  });

  // 1) Corpo Espectral Esculpido com Manto Esfarrapado & Capuz Pontiagudo Cartoon
  const bodyLathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 1.32),
    new THREE.Vector2(0.24, 1.24),
    new THREE.Vector2(0.32, 1.06),
    new THREE.Vector2(0.26, 0.96),
    new THREE.Vector2(0.35, 0.80),
    new THREE.Vector2(0.42, 0.56),
    new THREE.Vector2(0.50, 0.34),
    new THREE.Vector2(0.42, 0.18),
    new THREE.Vector2(0.18, 0.08),
    new THREE.Vector2(0.001, 0.03),
  ];
  const cloakGeo = new THREE.LatheGeometry(bodyLathePts, 20);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMainMat);
  group.add(cloakMesh);

  const cloakInkHull = new THREE.Mesh(cloakGeo, inkOutlineMat);
  cloakInkHull.scale.set(1.055, 1.028, 1.055);
  group.add(cloakInkHull);

  const cloakAuraHull = new THREE.Mesh(cloakGeo, spectralRimMat);
  cloakAuraHull.scale.set(1.13, 1.06, 1.13);
  group.add(cloakAuraHull);

  // Tiras rasgadas flutuantes na barra do manto + cauda espectral sinuosa atrás
  const hemTatters: THREE.Mesh[] = [];
  const tatterGeo = new THREE.ConeGeometry(0.14, 0.42, 8);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tatter = new THREE.Mesh(tatterGeo, i % 2 === 0 ? cloakMainMat : hoodTrimMat);
    tatter.rotation.x = Math.PI;
    tatter.position.set(Math.cos(ang) * 0.41, 0.24, Math.sin(ang) * 0.41);
    tatter.rotation.z = Math.cos(ang) * 0.24;
    const tHull = new THREE.Mesh(tatterGeo, inkOutlineMat);
    tHull.scale.setScalar(1.12);
    tatter.add(tHull);
    group.add(tatter);
    hemTatters.push(tatter);
  }

  const wispTail = new THREE.Group();
  wispTail.position.set(0, 0.16, -0.22);
  const tailGeoA = new THREE.ConeGeometry(0.21, 0.68, 10);
  const tailMeshA = new THREE.Mesh(tailGeoA, hoodTrimMat);
  tailMeshA.rotation.x = Math.PI * 0.72;
  const tailHull = new THREE.Mesh(tailGeoA, inkOutlineMat);
  tailHull.scale.setScalar(1.1);
  tailMeshA.add(tailHull);
  wispTail.add(tailMeshA);
  group.add(wispTail);

  // 2) Capuz Pontiagudo Espectral + Gola Estruturada + Rosto Luminoso sob a Sombra do Capuz
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.44, 0.01);
  group.add(headPivot);

  const hoodSphereGeo = new THREE.SphereGeometry(0.36, 18, 14);
  const hoodMesh = new THREE.Mesh(hoodSphereGeo, hoodTrimMat);
  hoodMesh.scale.set(1.06, 1.04, 1.08);
  const hoodHull = new THREE.Mesh(hoodSphereGeo, inkOutlineMat);
  hoodHull.scale.setScalar(1.08);
  hoodMesh.add(hoodHull);
  headPivot.add(hoodMesh);

  // Ponta curvada atrás do capuz (silhueta icônica de espectro cartoon)
  const hoodTipGeo = new THREE.ConeGeometry(0.24, 0.56, 12);
  const hoodTip = new THREE.Mesh(hoodTipGeo, hoodTrimMat);
  hoodTip.position.set(0, 0.24, -0.24);
  hoodTip.rotation.x = -0.92;
  const hoodTipHull = new THREE.Mesh(hoodTipGeo, inkOutlineMat);
  hoodTipHull.scale.setScalar(1.1);
  hoodTip.add(hoodTipHull);
  headPivot.add(hoodTip);

  // Gola em camadas sobre os ombros separando capuz do tronco
  const collarTorusGeo = new THREE.TorusGeometry(0.28, 0.075, 10, 20);
  const collar = new THREE.Mesh(collarTorusGeo, cloakMainMat);
  collar.rotation.x = Math.PI * 0.46;
  collar.position.set(0, -0.34, 0.02);
  const collarHull = new THREE.Mesh(collarTorusGeo, inkOutlineMat);
  collarHull.scale.setScalar(1.12);
  collar.add(collarHull);
  headPivot.add(collar);

  // Cavidade escura do rosto dentro do capuz (para contraste brutal dos olhos brilhantes!)
  const faceVoid = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 12), cowlShadowMat);
  faceVoid.scale.set(0.98, 0.96, 0.52);
  faceVoid.position.set(0, -0.02, 0.24);
  headPivot.add(faceVoid);

  // Olhos cartoon luminosos em formato expressivo + brilho + boca alegre querendo pizza
  for (const s of [-1, 1] as const) {
    const eyeGlow = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.068, 6, 10), eyeGlowMat);
    eyeGlow.position.set(s * 0.115, 0.04, 0.375);
    eyeGlow.rotation.z = s * -0.18;
    headPivot.add(eyeGlow);

    const eyeRing = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), eyeHaloMat);
    eyeRing.scale.set(1.0, 1.32, 0.35);
    eyeRing.position.set(s * 0.115, 0.04, 0.365);
    headPivot.add(eyeRing);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.08, 4, 8), eyeHaloMat);
    brow.position.set(s * 0.125, 0.145, 0.37);
    brow.rotation.z = Math.PI * 0.5 - s * 0.26;
    headPivot.add(brow);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), blushMat);
    cheek.scale.set(1.25, 0.65, 0.3);
    cheek.position.set(s * 0.18, -0.045, 0.345);
    headPivot.add(cheek);
  }

  const happyMouth = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 8, 14, Math.PI), eyeGlowMat);
  happyMouth.rotation.z = Math.PI;
  happyMouth.position.set(0, -0.085, 0.372);
  headPivot.add(happyMouth);

  // 3) Braços Espectrais com Mangas Esvoaçantes e Mãos Brilhantes Acenando para a Pizza
  const makeGhostArm = (dir: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(dir * 0.33, 1.06, 0.08);

    const sleeveGeo = new THREE.ConeGeometry(0.14, 0.36, 10);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, cloakMainMat);
    sleeveMesh.position.set(dir * 0.16, 0.06, 0.03);
    sleeveMesh.rotation.z = dir * 1.05;
    const sleeveHull = new THREE.Mesh(sleeveGeo, inkOutlineMat);
    sleeveHull.scale.setScalar(1.1);
    sleeveMesh.add(sleeveHull);
    pivot.add(sleeveMesh);

    const handCore = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), eyeGlowMat);
    handCore.position.set(dir * 0.34, 0.14, 0.06);
    const handAura = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), eyeHaloMat);
    handCore.add(handAura);
    pivot.add(handCore);

    group.add(pivot);
    return pivot;
  };

  const leftArm = makeGhostArm(-1);
  const rightArm = makeGhostArm(1);

  // 4) Coroa Rúnica Espectral Flutuante + Orbes Fogo-Fátuo Orbitando + Anel no Chão
  const haloCrown = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.024, 8, 24),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.9,
      fog: false,
    })
  );
  haloCrown.rotation.x = Math.PI * 0.44;
  haloCrown.position.set(0, 1.98, -0.02);
  group.add(haloCrown);

  const wispParticles: Array<{
    mesh: THREE.Mesh;
    radius: number;
    baseY: number;
    speed: number;
    phase: number;
  }> = [];
  const wispOrbGeo = new THREE.OctahedronGeometry(0.068, 1);
  const wispOrbCyanMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const wispOrbVioletMat = new THREE.MeshBasicMaterial({
    color: 0xa78bfa,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  for (let wIdx = 0; wIdx < 6; wIdx++) {
    const wMesh = new THREE.Mesh(wispOrbGeo, wIdx % 2 === 0 ? wispOrbCyanMat : wispOrbVioletMat);
    const phase = (wIdx / 6) * Math.PI * 2 + phaseOffset;
    const radius = 0.56 + (wIdx % 3) * 0.12;
    const baseY = 0.42 + (wIdx % 4) * 0.34;
    wMesh.position.set(Math.cos(phase) * radius, baseY, Math.sin(phase) * radius);
    group.add(wMesh);
    wispParticles.push({
      mesh: wMesh,
      radius,
      baseY,
      speed: 1.55 + (wIdx % 3) * 0.35,
      phase,
    });
  }

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.88, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  group.add(auraRing);

  return {
    root: group,
    group,
    leftArm,
    rightArm,
    wavingArmPivot: rightArm,
    catchingArmPivot: leftArm,
    auraRing,
    update: (elapsed: number, happyBounce: number) => {
      const t = elapsed + phaseOffset;
      const smoothFloat = Math.sin(t * 2.5) * 0.13 + Math.cos(t * 1.25) * 0.045;
      group.position.y = smoothFloat + happyBounce * 0.85;
      group.rotation.z = Math.sin(t * 1.65) * 0.055;
      group.rotation.y = Math.sin(t * 1.15) * 0.10;
      headPivot.rotation.y = Math.sin(t * 1.9) * 0.12;
      headPivot.rotation.x = Math.sin(t * 2.4) * 0.045;
      wispTail.rotation.z = Math.sin(t * 3.4) * 0.18;
      for (let h = 0; h < hemTatters.length; h++) {
        hemTatters[h].rotation.x = Math.PI + Math.sin(t * 4.2 + h * 0.85) * 0.14;
      }
      leftArm.rotation.z = Math.sin(t * 3.6) * 0.24;
      rightArm.rotation.z = -Math.sin(t * 3.6 + 0.65) * 0.24;
      haloCrown.position.y = 1.98 + Math.sin(t * 3.1) * 0.045;
      haloCrown.rotation.z = t * 1.4;
      cloakAuraHull.scale.set(
        1.12 + Math.sin(t * 2.9) * 0.03,
        1.05 + Math.cos(t * 2.9) * 0.02,
        1.12 + Math.sin(t * 2.9) * 0.03
      );
      for (let i = 0; i < wispParticles.length; i++) {
        const wp = wispParticles[i];
        const ang = t * wp.speed + wp.phase;
        wp.mesh.position.set(
          Math.cos(ang) * wp.radius,
          wp.baseY + Math.sin(t * 2.7 + wp.phase) * 0.12,
          Math.sin(ang) * wp.radius
        );
        wp.mesh.rotation.y = ang * 1.6;
        wp.mesh.scale.setScalar(0.78 + Math.sin(t * 4.2 + wp.phase) * 0.28);
      }
      auraRing.scale.setScalar(1 + Math.sin(t * 2.8) * 0.12);
    },
  };
}

/**
 * Constrói a Alma / Fantasma Cartoon Libertado que sai do corpo do Fantasma ao receber a pizza,
 * voando lá pra cima em direção ao céu com asas de anjo cartoon, rosto feliz e trilha estelar!
 */
export interface LiberatedSoulRigOptions {
  softMode?: boolean;
  depthTest?: boolean;
  rimHex?: number;
  coreHex?: number;
  wingFlapSpeed?: number;
  wingFlapAmp?: number;
  opacityScale?: number;
  sparkleCount?: number;
  renderOrderBase?: number;
}

export interface LiberatedSoulAscensionRig {
  root: THREE.Group;
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  wingsLeft: THREE.Object3D;
  wingsRight: THREE.Object3D;
  sparkles: THREE.Mesh[];
  materials: THREE.Material[];
  update: (progress01: number, elapsed: number, externalAlpha?: number) => void;
}

interface CartoonSoulSharedGeos {
  soulBodyGeo: THREE.LatheGeometry;
  eyeGeo: THREE.TorusGeometry;
  smileGeo: THREE.TorusGeometry;
  armGeo: THREE.CapsuleGeometry;
  haloGeo: THREE.TorusGeometry;
  featherGeos: THREE.CapsuleGeometry[];
  sparkGeo: THREE.OctahedronGeometry;
  softGlowGeo: THREE.PlaneGeometry;
  softGlowTex: THREE.DataTexture;
}

let cachedCartoonSoulSharedGeos: CartoonSoulSharedGeos | null = null;

function getCartoonSoulSharedGeos(): CartoonSoulSharedGeos {
  if (cachedCartoonSoulSharedGeos) return cachedCartoonSoulSharedGeos;

  const soulLathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 1.05),
    new THREE.Vector2(0.20, 1.01),
    new THREE.Vector2(0.35, 0.88),
    new THREE.Vector2(0.38, 0.66),
    new THREE.Vector2(0.34, 0.42),
    new THREE.Vector2(0.40, 0.16),
    new THREE.Vector2(0.30, -0.14),
    new THREE.Vector2(0.16, -0.44),
    new THREE.Vector2(0.05, -0.72),
    new THREE.Vector2(0.001, -0.88),
  ];
  const soulBodyGeo = new THREE.LatheGeometry(soulLathePts, 20);
  const eyeGeo = new THREE.TorusGeometry(0.068, 0.022, 8, 16, Math.PI);
  const smileGeo = new THREE.TorusGeometry(0.085, 0.022, 8, 16, Math.PI);
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.28, 8, 10);
  const haloGeo = new THREE.TorusGeometry(0.30, 0.048, 12, 28);
  const featherGeos = [
    { len: 0.68, rad: 0.13 },
    { len: 0.56, rad: 0.11 },
    { len: 0.42, rad: 0.095 },
  ].map((f) => {
    const g = new THREE.CapsuleGeometry(f.rad, f.len, 8, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const sparkGeo = new THREE.OctahedronGeometry(0.12, 0);
  const softGlowGeo = new THREE.PlaneGeometry(2.55, 2.55);

  // Textura radial suave 100% compatível com Node/SSR para aura etérea sem bordas duras
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const ny = (y + 0.5) / size * 2 - 1;
      const r = Math.min(1, Math.hypot(nx, ny));
      const a = Math.exp(-r * r * 3.8) * (1 - r);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(Math.max(0, Math.min(255, a * 255)));
    }
  }
  const softGlowTex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  softGlowTex.needsUpdate = true;

  cachedCartoonSoulSharedGeos = {
    soulBodyGeo,
    eyeGeo,
    smileGeo,
    armGeo,
    haloGeo,
    featherGeos,
    sparkGeo,
    softGlowGeo,
    softGlowTex,
  };
  return cachedCartoonSoulSharedGeos;
}

export function buildLiberatedSoulAscensionRig(
  options: LiberatedSoulRigOptions = {},
): LiberatedSoulAscensionRig {
  const softMode = Boolean(options.softMode);
  const depthTest = options.depthTest ?? !softMode;
  const depthWrite = !softMode;
  const opacityScale = options.opacityScale ?? (softMode ? 0.78 : 1.0);
  const wingFlapSpeed = options.wingFlapSpeed ?? (softMode ? 6.8 : 18.0);
  const wingFlapAmp = options.wingFlapAmp ?? (softMode ? 0.25 : 0.42);
  const sparkleCount = options.sparkleCount ?? (softMode ? 2 : 10);
  const roBase = options.renderOrderBase ?? (softMode ? 18 : 23);

  const geos = getCartoonSoulSharedGeos();
  const group = new THREE.Group();
  group.name = softMode ? 'Portal_Liberated_Soul_Soft_Rig' : 'Inferno_Liberated_Soul_Rig';
  group.visible = !softMode ? false : true;

  const coreMat = new THREE.MeshBasicMaterial({
    color: options.coreHex ?? (softMode ? 0xf8fafc : 0xf0f9ff),
    transparent: true,
    opacity: 0.96 * opacityScale,
    fog: false,
    depthTest,
    depthWrite,
  });
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: (softMode ? 0.46 : 0.92) * opacityScale,
    side: THREE.BackSide,
    fog: false,
    depthTest,
    depthWrite: !softMode,
  });
  const cyanRimMat = new THREE.MeshBasicMaterial({
    color: options.rimHex ?? 0x38bdf8,
    transparent: true,
    opacity: (softMode ? 0.36 : 0.65) * opacityScale,
    side: THREE.BackSide,
    fog: false,
    depthTest,
    depthWrite: false,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: (softMode ? 0.84 : 0.98) * opacityScale,
    fog: false,
    depthTest,
    depthWrite: false,
  });
  const faceMat = new THREE.MeshBasicMaterial({
    color: softMode ? 0x1e293b : 0x0f172a,
    transparent: true,
    opacity: (softMode ? 0.78 : 0.95) * opacityScale,
    fog: false,
    depthTest,
    depthWrite: false,
  });
  const softGlowMat = softMode
    ? new THREE.MeshBasicMaterial({
        map: geos.softGlowTex,
        color: options.rimHex ?? 0xbae6fd,
        transparent: true,
        opacity: 0.32 * opacityScale,
        blending: THREE.AdditiveBlending,
        depthTest,
        depthWrite: false,
        fog: false,
      })
    : null;

  const materials: THREE.Material[] = [coreMat, auraMat, cyanRimMat, haloMat, faceMat];
  if (softGlowMat) {
    materials.push(softGlowMat);
    const glowDisc = new THREE.Mesh(geos.softGlowGeo, softGlowMat);
    glowDisc.position.set(0, 0.32, -0.35);
    glowDisc.renderOrder = roBase - 1;
    group.add(glowDisc);
  }

  // 1) Corpo Esculpido de Fantasminha Cartoon Feliz Voando pra Cima (com Contorno Branco e Halo Suave!)
  const soulBody = new THREE.Mesh(geos.soulBodyGeo, coreMat);
  soulBody.renderOrder = roBase + 2;

  const soulWhiteOutline = new THREE.Mesh(geos.soulBodyGeo, auraMat);
  soulWhiteOutline.scale.set(1.09, 1.05, 1.09);
  soulWhiteOutline.renderOrder = roBase + 1;

  const soulCyanOutline = new THREE.Mesh(geos.soulBodyGeo, cyanRimMat);
  soulCyanOutline.scale.set(1.18, 1.11, 1.18);
  soulCyanOutline.renderOrder = roBase;
  group.add(soulCyanOutline, soulWhiteOutline, soulBody);

  // 2) Rosto Cartoon Feliz de Alma Purificada (Olhos em arco sorridentes + Sorriso!)
  for (const s of [-1, 1] as const) {
    const happyEye = new THREE.Mesh(geos.eyeGeo, faceMat);
    happyEye.position.set(s * 0.13, 0.68, 0.35);
    happyEye.renderOrder = roBase + 4;
    group.add(happyEye);
  }
  const happySmile = new THREE.Mesh(geos.smileGeo, faceMat);
  happySmile.rotation.z = Math.PI;
  happySmile.position.set(0, 0.56, 0.35);
  happySmile.renderOrder = roBase + 4;
  group.add(happySmile);

  // 3) Bracinhos Cartoon Erguidos Celebrando a Subida ao Céu!
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Mesh(geos.armGeo, coreMat);
    arm.position.set(s * 0.42, 0.62, 0.08);
    arm.rotation.z = -s * 0.55;
    arm.renderOrder = roBase + 2;
    if (!softMode) {
      const armOutline = new THREE.Mesh(geos.armGeo, auraMat);
      armOutline.scale.setScalar(1.18);
      armOutline.renderOrder = roBase + 1;
      arm.add(armOutline);
    }
    group.add(arm);
  }

  // 4) Auréola Dourada/Branca Celestial Luminosa
  const halo = new THREE.Mesh(geos.haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 1.24, 0);
  halo.renderOrder = roBase + 4;
  group.add(halo);

  // 5) Asas de Anjo Cartoon Esculpidas com Penas em Camadas + Contorno Branco
  const featherOffsets = [
    { len: 0.68, y: 0.14, ang: 0.22 },
    { len: 0.56, y: -0.02, ang: -0.04 },
    { len: 0.42, y: -0.16, ang: -0.28 },
  ];
  const featherCount = softMode ? 2 : featherOffsets.length;
  const buildCartoonWing = (dir: -1 | 1) => {
    const wingRoot = new THREE.Group();
    wingRoot.position.set(dir * 0.34, 0.58, -0.06);
    for (let fi = 0; fi < featherCount; fi++) {
      const f = featherOffsets[fi];
      const fGeo = geos.featherGeos[fi];
      const fMesh = new THREE.Mesh(fGeo, coreMat);
      fMesh.scale.set(1.0, 0.65, 0.28);
      fMesh.position.set(dir * (f.len * 0.52), f.y, 0);
      fMesh.rotation.z = dir * f.ang;
      fMesh.renderOrder = roBase + 2;
      if (!softMode) {
        const fHull = new THREE.Mesh(fGeo, auraMat);
        fHull.scale.setScalar(1.16);
        fHull.renderOrder = roBase + 1;
        fMesh.add(fHull);
      }
      wingRoot.add(fMesh);
    }
    group.add(wingRoot);
    return wingRoot;
  };

  const wingsLeft = buildCartoonWing(-1);
  const wingsRight = buildCartoonWing(1);

  // 6) Estrelinhas Suaves Subindo ao Redor do Fantasma Cartoon
  const sparkles: THREE.Mesh[] = [];
  for (let i = 0; i < sparkleCount; i++) {
    const sp = new THREE.Mesh(geos.sparkGeo, i % 2 === 0 ? haloMat : auraMat);
    sp.renderOrder = roBase + 4;
    group.add(sp);
    sparkles.push(sp);
  }

  return {
    root: group,
    group,
    coreMat,
    auraMat,
    haloMat,
    wingsLeft,
    wingsRight,
    sparkles,
    materials,
    update: (progress01: number, elapsed: number, externalAlpha?: number) => {
      const popIn = Math.min(1, progress01 / 0.12);
      const fade = 1 - Math.pow(Math.max(0, (progress01 - 0.62) / 0.38), 1.45);
      const alpha = (externalAlpha !== undefined ? externalAlpha : popIn * fade) * opacityScale;
      coreMat.opacity = (softMode ? 0.80 : 0.96) * alpha;
      auraMat.opacity = (softMode ? 0.44 : 0.92) * alpha;
      cyanRimMat.opacity = (softMode ? 0.34 : 0.68) * alpha;
      haloMat.opacity = (softMode ? 0.84 : 0.98) * alpha;
      faceMat.opacity = (softMode ? 0.78 : 0.95) * alpha;
      if (softGlowMat) {
        softGlowMat.opacity = 0.28 * alpha;
      }

      // Bater de asas leve, alegre e fluido enquanto voa!
      const flap = Math.sin(elapsed * wingFlapSpeed) * wingFlapAmp;
      wingsLeft.rotation.z = 0.25 + flap;
      wingsLeft.rotation.y = Math.cos(elapsed * wingFlapSpeed) * (softMode ? 0.14 : 0.22);
      wingsRight.rotation.z = -0.25 - flap;
      wingsRight.rotation.y = -Math.cos(elapsed * wingFlapSpeed) * (softMode ? 0.14 : 0.22);

      const orbSpeed = softMode ? 2.6 : 5.2;
      const orbSizeMul = softMode ? 0.68 : 1.0;
      for (let i = 0; i < sparkles.length; i++) {
        const a = (i / Math.max(1, sparkles.length)) * Math.PI * 2 + elapsed * orbSpeed;
        const radius = (softMode ? 0.72 : 0.58) + Math.sin(elapsed * 2.8 + i) * 0.12;
        sparkles[i].position.set(
          Math.cos(a) * radius,
          -0.45 + ((i * 0.28 + elapsed * (softMode ? 1.1 : 1.8)) % 1.8),
          Math.sin(a) * radius,
        );
        sparkles[i].rotation.set(elapsed * 3.5, elapsed * 5.0, i);
        sparkles[i].scale.setScalar(alpha * orbSizeMul * (0.70 + (i % 3) * 0.20));
      }
    },
  };
}

/**
 * Adapta qualquer veículo para o estilo infernal do Mapa INFERNO:
 * - Chamas cartoon na parte externa (capô, teto e laterais)
 * - Rodas pegando fogo
 * - Detalhes de ossos / caveira demoníaca no para-choque dianteiro
 * - Fumaça e brasas subindo
 */
const infernalVehicleSharedUniforms = {
  uTime: { value: 0 },
  uWorldCurveY: worldCurveUniforms.uWorldCurveY,
  uWorldCurveX: worldCurveUniforms.uWorldCurveX,
  uCurveStartZ: worldCurveUniforms.uCurveStartZ,
  uLadeiraSlope: worldCurveUniforms.uLadeiraSlope,
  uRoadWindPhase: worldCurveUniforms.uRoadWindPhase,
  uInfernoMapMix: worldCurveUniforms.uInfernoMapMix,
};

let sharedInfernalFireShaderMat: THREE.ShaderMaterial | null = null;
let sharedInfernalSmokeShaderMat: THREE.ShaderMaterial | null = null;
let sharedInfernalBoneMat: THREE.MeshToonMaterial | null = null;
let sharedInfernalEmberMat: THREE.MeshBasicMaterial | null = null;
let sharedInfernalFlameGeo: THREE.ConeGeometry | null = null;
let sharedInfernalFlameRibbonGeo: THREE.PlaneGeometry | null = null;
let sharedInfernalSmokeGeo: THREE.DodecahedronGeometry | null = null;
let sharedInfernalWheelRingGeo: THREE.TorusGeometry | null = null;

function getSharedInfernalVehicleAssets() {
  if (!sharedInfernalFireShaderMat) {
    sharedInfernalFireShaderMat = new THREE.ShaderMaterial({
      uniforms: infernalVehicleSharedUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: `
        uniform float uTime;
        uniform float uWorldCurveY;
        uniform float uWorldCurveX;
        uniform float uCurveStartZ;
        uniform float uLadeiraSlope;
        uniform float uRoadWindPhase;
        uniform float uInfernoMapMix;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = uv;
          vec3 localPos = position;
          vec4 baseWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float seed = fract(sin(dot(baseWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);
          vSeed = seed;
          float hNorm = clamp((localPos.y + 0.5), 0.0, 1.2);
          float flicker = sin(uTime * 15.0 + hNorm * 6.5 + seed * 18.0) * 0.14 * hNorm;
          float windWhip = cos(uTime * 11.5 - hNorm * 4.2 + seed * 12.0) * 0.11 * hNorm;
          localPos.x += flicker + windWhip * 0.5;
          localPos.z += (0.28 * hNorm * hNorm) + cos(uTime * 13.0 + seed * 9.0) * 0.08 * hNorm;
          localPos.y *= 0.88 + 0.24 * sin(uTime * 17.5 + seed * 24.0);

          vec4 wp = modelMatrix * vec4(localPos, 1.0);
          float curveDist = max(0.0, -(wp.z - uCurveStartZ));
          float curveDistSq = curveDist * curveDist;
          float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
          float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
          float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
          float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);
          float beachShiftX = uWorldCurveX * curveDistSq + sCurveNear + sCurveFar;

          float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
          float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
          float infernoY = infernoDip + pow(infernoClimbDist / 165.0, 1.72) * 34.5;
          float roadCorridorMask = 1.0 - smoothstep(14.0, 32.0, abs(wp.x));
          float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, smoothstep(162.0, 172.0, curveDist));
          float effectivePinch = pinchFactor * mix(0.22, 1.0, roadCorridorMask);

          wp.y *= mix(1.0, max(0.04, 1.0 + effectivePinch), uInfernoMapMix);
          wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
          wp.x += mix(beachShiftX, wp.x * effectivePinch, uInfernoMapMix);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          float y = clamp(vUv.y, 0.0, 1.0);
          float xCentered = abs(vUv.x - 0.5) * 2.0;
          float tongue = sin(y * 10.5 - uTime * 14.0 + vSeed * 20.0) * 0.18 * y;
          float shapeWidth = (1.0 - pow(y, 0.72)) * 0.96 + 0.08 * (1.0 - y);
          float dist = abs(xCentered + tongue) / max(0.12, shapeWidth);
          if (dist > 1.0) discard;

          float core = smoothstep(0.62, 0.08, dist) * (1.0 - smoothstep(0.25, 0.92, y));
          float mid = smoothstep(0.92, 0.35, dist) * (1.0 - smoothstep(0.45, 1.0, y));
          vec3 colOuter = vec3(0.95, 0.14, 0.02);
          vec3 colOrange = vec3(1.0, 0.46, 0.04);
          vec3 colCore = vec3(1.0, 0.95, 0.42);
          vec3 col = mix(colOuter, colOrange, mid);
          col = mix(col, colCore, core);
          float alpha = smoothstep(1.0, 0.55, dist) * (1.0 - smoothstep(0.68, 1.0, y)) * 0.94;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    curvedMaterialInstances.add(sharedInfernalFireShaderMat);

    sharedInfernalSmokeShaderMat = new THREE.ShaderMaterial({
      uniforms: infernalVehicleSharedUniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: `
        uniform float uTime;
        uniform float uWorldCurveY;
        uniform float uWorldCurveX;
        uniform float uCurveStartZ;
        uniform float uLadeiraSlope;
        uniform float uRoadWindPhase;
        uniform float uInfernoMapMix;
        varying float vRise;
        void main() {
          vec4 localOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float ph = fract(sin(dot(localOrigin.xz, vec2(41.1, 19.7))) * 9217.3);
          float cycle = fract(uTime * 0.85 + ph);
          vRise = cycle;
          vec3 p = position * (0.72 + cycle * 0.95);
          p.y += cycle * 1.35;
          p.z += cycle * 1.15;
          p.x += sin(uTime * 3.8 + ph * 12.0) * 0.24 * cycle;

          vec4 wp = modelMatrix * vec4(p, 1.0);
          float curveDist = max(0.0, -(wp.z - uCurveStartZ));
          float curveDistSq = curveDist * curveDist;
          float ladeiraBowl = 4.2 * smoothstep(14.0, 108.0, curveDist) * (1.0 - 0.14 * smoothstep(108.0, 175.0, curveDist));
          float sCurveNear = sin(curveDist * 0.032 + uRoadWindPhase) * 1.95 * smoothstep(16.0, 78.0, curveDist) * uLadeiraSlope;
          float sCurveFar = cos(curveDist * 0.016 - uRoadWindPhase * 0.65) * 1.45 * smoothstep(48.0, 165.0, curveDist) * uLadeiraSlope;
          float beachDropY = -(uWorldCurveY * curveDistSq * 0.16 + ladeiraBowl * uLadeiraSlope);
          float beachShiftX = uWorldCurveX * curveDistSq + sCurveNear + sCurveFar;

          float infernoDip = -1.35 * smoothstep(2.0, 26.0, curveDist) * (1.0 - smoothstep(28.0, 72.0, curveDist));
          float infernoClimbDist = min(166.0, max(0.0, curveDist - 24.0));
          float infernoY = infernoDip + pow(infernoClimbDist / 165.0, 1.72) * 34.5;
          float roadCorridorMask = 1.0 - smoothstep(14.0, 32.0, abs(wp.x));
          float pinchFactor = mix(-0.76 * smoothstep(18.0, 166.0, curveDist), -0.98, smoothstep(162.0, 172.0, curveDist));
          float effectivePinch = pinchFactor * mix(0.22, 1.0, roadCorridorMask);

          wp.y *= mix(1.0, max(0.04, 1.0 + effectivePinch), uInfernoMapMix);
          wp.y += mix(beachDropY, infernoY, uInfernoMapMix);
          wp.x += mix(beachShiftX, wp.x * effectivePinch, uInfernoMapMix);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vRise;
        void main() {
          float alpha = (1.0 - smoothstep(0.15, 1.0, vRise)) * smoothstep(0.0, 0.18, vRise) * 0.56;
          vec3 soot = mix(vec3(0.22, 0.09, 0.04), vec3(0.08, 0.08, 0.09), smoothstep(0.0, 0.45, vRise));
          gl_FragColor = vec4(soot, alpha);
        }
      `,
    });
    curvedMaterialInstances.add(sharedInfernalSmokeShaderMat);

    sharedInfernalBoneMat = new THREE.MeshToonMaterial({ color: 0xfef3c7 });
    applyWorldCurvatureToMaterial(sharedInfernalBoneMat);

    sharedInfernalEmberMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.94,
      fog: false,
    });
    applyWorldCurvatureToMaterial(sharedInfernalEmberMat);

    sharedInfernalFlameGeo = new THREE.ConeGeometry(0.26, 0.85, 7);
    sharedInfernalFlameRibbonGeo = new THREE.PlaneGeometry(0.95, 1.35, 2, 4);
    sharedInfernalFlameRibbonGeo.translate(0, 0.52, 0);
    sharedInfernalSmokeGeo = new THREE.DodecahedronGeometry(0.28, 1);
    sharedInfernalWheelRingGeo = new THREE.TorusGeometry(0.38, 0.085, 6, 14);
  }
  return {
    fireShaderMat: sharedInfernalFireShaderMat!,
    smokeShaderMat: sharedInfernalSmokeShaderMat!,
    boneMat: sharedInfernalBoneMat!,
    emberMat: sharedInfernalEmberMat!,
    flameConeGeo: sharedInfernalFlameGeo!,
    flameRibbonGeo: sharedInfernalFlameRibbonGeo!,
    smokeGeo: sharedInfernalSmokeGeo!,
    wheelRingGeo: sharedInfernalWheelRingGeo!,
  };
}

let sharedCharredScrapMat: THREE.MeshToonMaterial | null = null;
function getSharedCharredScrapMat(): THREE.MeshToonMaterial {
  if (!sharedCharredScrapMat) {
    sharedCharredScrapMat = new THREE.MeshToonMaterial({ color: 0x27272a });
    applyWorldCurvatureToMaterial(sharedCharredScrapMat);
  }
  return sharedCharredScrapMat;
}

export function updateInfernalVehicleEffects(timeSec: number): void {
  infernalVehicleSharedUniforms.uTime.value = timeSec;
}

export function buildInfernalVehicleOverlayGroup(
  _halfW?: number,
  _halfL?: number,
  _height?: number,
  _isBus?: boolean
): {
  group: THREE.Group;
  flames: THREE.Mesh[];
  wheelRings: THREE.Mesh[];
  smokePuffs: THREE.Mesh[];
} {
  const assets = getSharedInfernalVehicleAssets();
  const group = new THREE.Group();
  group.name = 'Infernal_Vehicle_Overlay';

  const hw = Math.max(0.76, _halfW ?? 0.98);
  const hl = Math.max(1.55, _halfL ?? 2.18);
  const vh = Math.max(1.18, _height ?? 1.55);
  const isBus = _isBus ?? (vh >= 2.2 || hl >= 3.2);
  // Compensa a margem de hitbox (0.84 / 0.86) para posicionar fogo e destroços exatamente FORA da carroceria real!
  const visHw = hw / 0.84;
  const visHl = hl / 0.86;

  // 1. Caveira/Chifres no capô dos carros OU Estrutura Retorcida/Destruída nos Ônibus
  if (!isBus) {
    for (const zDir of [-1, 1] as const) {
      const skull = new THREE.Mesh(sharedGeos.smallBox, assets.boneMat);
      skull.scale.set(0.46, 0.34, 0.24);
      skull.position.set(0, 0.58, zDir * (visHl + 0.08));
      group.add(skull);

      const eyeL = new THREE.Mesh(sharedGeos.smallBox, assets.emberMat);
      eyeL.scale.set(0.09, 0.08, 0.06);
      eyeL.position.set(-0.11, 0.62, zDir * (visHl + 0.20));
      group.add(eyeL);
      const eyeR = new THREE.Mesh(sharedGeos.smallBox, assets.emberMat);
      eyeR.scale.set(0.09, 0.08, 0.06);
      eyeR.position.set(0.11, 0.62, zDir * (visHl + 0.20));
      group.add(eyeR);

      for (const side of [-1, 1] as const) {
        const horn = new THREE.Mesh(assets.flameConeGeo, assets.boneMat);
        horn.scale.set(0.32, 0.62, 0.32);
        horn.position.set(side * 0.36, 0.76, zDir * (visHl + 0.06));
        horn.rotation.z = -side * 0.65;
        horn.rotation.x = zDir * 0.35;
        group.add(horn);
      }
    }
  } else {
    // Chapas metálicas retorcidas, para-choque solto, janelas estilhaçadas e brasa viva nos ônibus novos/antigos!
    const scrapMat = getSharedCharredScrapMat();

    // Para-choque traseiro caído e torto (+Z voltado para a câmera)
    const rearBumper = new THREE.Mesh(sharedGeos.smallBox, scrapMat);
    rearBumper.scale.set(visHw * 1.92, 0.22, 0.18);
    rearBumper.position.set(-0.08, 0.44, visHl + 0.07);
    rearBumper.rotation.set(0.18, 0.04, -0.19);
    group.add(rearBumper);

    // Porta do motor traseiro arrancada / aberta + núcleo de brasa aparente
    const rearEmberCore = new THREE.Mesh(sharedGeos.smallBox, assets.emberMat);
    rearEmberCore.scale.set(visHw * 1.05, 0.56, 0.12);
    rearEmberCore.position.set(0, 0.92, visHl + 0.02);
    group.add(rearEmberCore);

    for (const side of [-1, 1] as const) {
      const tornHatch = new THREE.Mesh(sharedGeos.smallBox, scrapMat);
      tornHatch.scale.set(visHw * 0.62, 0.68, 0.07);
      tornHatch.position.set(side * visHw * 0.58, 1.08, visHl + 0.12);
      tornHatch.rotation.set(0.42 * side, side * 0.36, side * 0.24);
      group.add(tornHatch);

      // Barras metálicas retorcidas sobre janelas laterais estilhaçadas
      for (let wIdx = -1; wIdx <= 1; wIdx++) {
        const bentBar = new THREE.Mesh(sharedGeos.smallBox, scrapMat);
        bentBar.scale.set(0.06, vh * 0.36, 0.12);
        bentBar.position.set(side * (visHw + 0.03), vh * 0.62, wIdx * visHl * 0.48);
        bentBar.rotation.set(0.32 * wIdx, 0, -side * 0.28);
        group.add(bentBar);
      }
    }

    // Chapas rasgadas e dobradas para cima no teto do ônibus
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const rz = (rIdx - 1) * visHl * 0.48;
      const tornRoofPlate = new THREE.Mesh(sharedGeos.smallBox, scrapMat);
      tornRoofPlate.scale.set(visHw * 0.85, 0.07, 0.92);
      tornRoofPlate.position.set((rIdx % 2 === 0 ? -1 : 1) * visHw * 0.32, vh + 0.06, rz);
      tornRoofPlate.rotation.set(0.28 * (rIdx - 1), 0.24, (rIdx % 2 === 0 ? 1 : -1) * 0.36);
      group.add(tornRoofPlate);
    }
  }

  // 2. Rodas Flamejantes + Chamas nas Caixas de Roda
  const wheelRings: THREE.Mesh[] = [];
  const wheelZ = visHl * 0.58;
  const wheelCoords: Array<[number, number, number]> = isBus
    ? [
        [-visHw - 0.05, 0.52, wheelZ],
        [visHw + 0.05, 0.52, wheelZ],
        [-visHw - 0.05, 0.52, wheelZ * 0.54],
        [visHw + 0.05, 0.52, wheelZ * 0.54],
        [-visHw - 0.05, 0.52, -wheelZ],
        [visHw + 0.05, 0.52, -wheelZ],
      ]
    : [
        [-visHw - 0.03, 0.38, wheelZ],
        [visHw + 0.03, 0.38, wheelZ],
        [-visHw - 0.03, 0.38, -wheelZ],
        [visHw + 0.03, 0.38, -wheelZ],
      ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wRing = new THREE.Mesh(assets.wheelRingGeo, assets.emberMat);
    wRing.rotation.y = Math.PI / 2;
    wRing.position.set(wx, wy, wz);
    if (isBus) wRing.scale.setScalar(1.38);
    group.add(wRing);
    wheelRings.push(wRing);

    const wFlame = new THREE.Mesh(assets.flameRibbonGeo, assets.fireShaderMat);
    wFlame.scale.set(isBus ? 0.86 : 0.62, isBus ? 1.05 : 0.72, isBus ? 0.86 : 0.62);
    wFlame.position.set(wx + Math.sign(wx) * 0.04, wy + 0.06, wz);
    wFlame.rotation.y = Math.PI * 0.35;
    group.add(wFlame);
  }

  // 3. Chamas Cartoon Shaderizadas Multi-Camadas (Garantido FORA da lataria em carros e ônibus novos!)
  const flames: THREE.Mesh[] = [];
  const hoodY = Math.min(vh * 0.68, 1.02);
  const roofY = vh * 0.96;
  const flamePositions: Array<[number, number, number, number, number?]> = isBus
    ? [
        // Traseira (+Z voltada para câmera): motor baixo + janela central + topo traseiro!
        [0, 0.82, visHl + 0.16, 1.65, 0.25],
        [-visHw * 0.56, 0.92, visHl + 0.14, 1.25, 0.22],
        [visHw * 0.56, 0.92, visHl + 0.14, 1.25, -0.22],
        [0, vh * 0.68, visHl + 0.16, 1.45, 0.18],
        // Teto do ônibus inteiro em chamas visíveis de longe!
        [0, roofY + 0.06, -visHl * 0.66, 1.75],
        [0, roofY + 0.08, -visHl * 0.18, 1.92],
        [-visHw * 0.48, roofY + 0.04, visHl * 0.28, 1.55],
        [visHw * 0.48, roofY + 0.04, visHl * 0.66, 1.62],
        // Janelas laterais dos 2 andares (saindo para fora em ±visHw)
        [-visHw - 0.12, vh * 0.48, visHl * 0.34, 1.22, -0.36],
        [visHw + 0.12, vh * 0.48, visHl * 0.34, 1.22, 0.36],
        [-visHw - 0.12, vh * 0.72, -visHl * 0.28, 1.32, -0.42],
        [visHw + 0.12, vh * 0.72, -visHl * 0.28, 1.32, 0.42],
        // Dianteira (-Z)
        [0, vh * 0.46, -visHl - 0.14, 1.48, -0.25],
      ]
    : [
        [0, hoodY, visHl * 0.78, 1.25],
        [-visHw * 0.52, hoodY - 0.04, visHl * 0.64, 0.92],
        [visHw * 0.52, hoodY - 0.04, visHl * 0.64, 0.92],
        [0, roofY, 0.0, 1.38],
        [-visHw * 0.55, roofY * 0.88, -visHl * 0.18, 0.98],
        [visHw * 0.55, roofY * 0.88, -visHl * 0.18, 0.98],
        [0, hoodY + 0.08, -visHl * 0.78, 1.15],
      ];

  for (const [fx, fy, fz, fScale, tiltX] of flamePositions) {
    const fCrossA = new THREE.Mesh(assets.flameRibbonGeo, assets.fireShaderMat);
    fCrossA.position.set(fx, fy - 0.06, fz);
    fCrossA.scale.setScalar(fScale);
    fCrossA.rotation.y = 0.28;
    if (tiltX) fCrossA.rotation.z = tiltX;
    group.add(fCrossA);
    flames.push(fCrossA);

    const fCrossB = new THREE.Mesh(assets.flameRibbonGeo, assets.fireShaderMat);
    fCrossB.position.set(fx, fy - 0.06, fz);
    fCrossB.scale.setScalar(fScale * 0.92);
    fCrossB.rotation.y = Math.PI * 0.5 + 0.28;
    if (tiltX) fCrossB.rotation.x = Math.abs(tiltX) * 0.45;
    group.add(fCrossB);
    flames.push(fCrossB);
  }

  // 4. Nuvens Densas de Fuligem e Fumaça Escura Subindo Dinamicamente no Shader
  const smokePuffs: THREE.Mesh[] = [];
  const smokeCount = isBus ? 6 : 4;
  for (let i = 0; i < smokeCount; i++) {
    const sp = new THREE.Mesh(assets.smokeGeo, assets.smokeShaderMat);
    const zNorm = smokeCount > 1 ? i / (smokeCount - 1) - 0.5 : 0;
    sp.position.set(
      (i % 2 === 0 ? -1 : 1) * visHw * 0.36,
      roofY + 0.16,
      zNorm * visHl * 1.45,
    );
    if (isBus) sp.scale.setScalar(1.42);
    group.add(sp);
    smokePuffs.push(sp);
  }

  return { group, flames, wheelRings, smokePuffs };
}

export interface HardcoreEndingFinaleRig {
  root: THREE.Group;
  exitLightGroup: THREE.Group;
  portalClosingGroup: THREE.Group;
  soulsGroup: THREE.Group;
  meteorsGroup: THREE.Group;
  reset: () => void;
  updateMeteors: (
    actClock: number,
    active: boolean,
    onImpact?: (wx: number, wy: number, wz: number, isHouse: boolean) => void,
  ) => void;
  updateExitLight: (elapsed: number, active: boolean, zPos: number, flashMix: number) => void;
  updateHeavenSouls: (
    mode: 'hidden' | 'heaven_ascend' | 'portal_escape',
    modeClock: number,
    elapsed: number,
    anchorZ: number,
  ) => void;
  updateClosingPortal: (
    elapsed: number,
    active: boolean,
    openMix: number,
    posX: number,
    posY: number,
    posZ: number,
  ) => void;
  dispose: () => void;
}

/**
 * Conjunto completo de VFX 3D da cutscene final do Modo Hardcore (Motoboy):
 * 1) Meteoros em diagonal caindo nas ruas e casas;
 * 2) Portal de Luz radiante na estrada;
 * 3) Bando de Almas Purificadas subindo ao céu rumo ao Cristo Redentor;
 * 4) Portal do Inferno girando e se fechando após as almas escaparem.
 */
export function buildHardcoreEndingFinaleRig(): HardcoreEndingFinaleRig {
  const root = new THREE.Group();
  root.name = 'Hardcore_Ending_Finale_Rig';
  root.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // ---------------------------------------------------------------------------
  // 1) Pool de 12 Meteoros em Chamas caindo na pista e nas casas/telhados
  // ---------------------------------------------------------------------------
  const meteorsGroup = new THREE.Group();
  meteorsGroup.visible = false;
  root.add(meteorsGroup);

  const rockGeo = new THREE.DodecahedronGeometry(0.68, 0);
  const comaGeo = new THREE.ConeGeometry(1.12, 4.9, 12, 1, true);
  comaGeo.translate(0, 2.35, 0);
  const shockGeo = new THREE.RingGeometry(0.45, 1.55, 22);
  shockGeo.rotateX(-Math.PI / 2);
  const blastSphereGeo = new THREE.SphereGeometry(0.95, 12, 10);
  geos.push(rockGeo, comaGeo, shockGeo, blastSphereGeo);

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3b0704,
    emissive: 0xea580c,
    emissiveIntensity: 1.55,
    roughness: 0.55,
    metalness: 0.25,
    fog: false,
  });
  const comaMat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  mats.push(rockMat, comaMat, shockMat);

  interface MeteorEntry {
    bodyGroup: THREE.Group;
    impactRing: THREE.Mesh;
    impactGlow: THREE.Mesh;
    targetX: number;
    targetY: number;
    targetZ: number;
    isHouse: boolean;
    delay: number;
    cycleLen: number;
    fallDuration: number;
    lastCycleTriggered: number;
  }

  const meteorSlots: MeteorEntry[] = [];
  const meteorConfigs: Array<{ x: number; y: number; z: number; isHouse: boolean; delay: number }> = [
    { x: -1.8, y: 0.08, z: -31, isHouse: false, delay: 0.05 },
    { x: -10.8, y: 4.4, z: -36, isHouse: true, delay: 0.22 },
    { x: 10.6, y: 4.8, z: -29, isHouse: true, delay: 0.42 },
    { x: 2.1, y: 0.08, z: -40, isHouse: false, delay: 0.62 },
    { x: -9.8, y: 3.6, z: -46, isHouse: true, delay: 0.82 },
    { x: 0.4, y: 0.08, z: -26, isHouse: false, delay: 1.02 },
    { x: 11.2, y: 5.2, z: -42, isHouse: true, delay: 1.24 },
    { x: -2.6, y: 0.08, z: -48, isHouse: false, delay: 1.46 },
    { x: -11.4, y: 4.9, z: -24, isHouse: true, delay: 1.66 },
    { x: 2.5, y: 0.08, z: -34, isHouse: false, delay: 1.88 },
    { x: 10.2, y: 3.9, z: -50, isHouse: true, delay: 2.08 },
    { x: -0.6, y: 0.08, z: -53, isHouse: false, delay: 2.30 },
  ];

  const meteorDirUp = new THREE.Vector3(0.45, 1.0, -0.35).normalize();
  const unitY = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < meteorConfigs.length; i++) {
    const cfg = meteorConfigs[i];
    const bodyGroup = new THREE.Group();
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const tail = new THREE.Mesh(comaGeo, comaMat);
    tail.rotation.z = -0.05;
    bodyGroup.add(rock, tail);
    bodyGroup.quaternion.setFromUnitVectors(unitY, meteorDirUp);
    bodyGroup.visible = false;
    meteorsGroup.add(bodyGroup);

    const impactRing = new THREE.Mesh(shockGeo, shockMat);
    impactRing.position.set(cfg.x, cfg.y + 0.06, cfg.z);
    impactRing.visible = false;
    meteorsGroup.add(impactRing);

    const impactGlow = new THREE.Mesh(blastSphereGeo, comaMat);
    impactGlow.position.set(cfg.x, cfg.y + 0.38, cfg.z);
    impactGlow.visible = false;
    meteorsGroup.add(impactGlow);

    meteorSlots.push({
      bodyGroup,
      impactRing,
      impactGlow,
      targetX: cfg.x,
      targetY: cfg.y,
      targetZ: cfg.z,
      isHouse: cfg.isHouse,
      delay: cfg.delay,
      cycleLen: 1.85,
      fallDuration: 0.72,
      lastCycleTriggered: -1,
    });
  }

  // ---------------------------------------------------------------------------
  // 2) Portal da Luz na Estrada (Luz Branca-Dourada + Flash de Passagem)
  // ---------------------------------------------------------------------------
  const exitLightGroup = new THREE.Group();
  exitLightGroup.visible = false;
  root.add(exitLightGroup);

  const exitLightUniforms = {
    uTime: { value: 0 },
    uFlashMix: { value: 0 },
  };
  const exitLightMat = new THREE.ShaderMaterial({
    uniforms: exitLightUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlashMix;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float core = exp(-r * r * 6.5) * (1.8 + 0.35 * sin(uTime * 6.0));
        float corona = exp(-r * 2.4) * 1.15 * smoothstep(1.0, 0.15, r);
        float ang = atan(p.y, p.x);
        float rays = (0.55 + 0.45 * sin(ang * 10.0 + uTime * 2.2)) * exp(-r * 2.1) * 0.75;
        vec3 col = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 1.0, 1.0), clamp(core * 0.65 + uFlashMix, 0.0, 1.0));
        float alpha = clamp((core + corona + rays) * (1.0 + uFlashMix * 0.8), 0.0, 1.0) * smoothstep(1.0, 0.72, r);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const exitBeamGeo = new THREE.PlaneGeometry(26, 26);
  const exitFloorGeo = new THREE.PlaneGeometry(11.5, 22);
  exitFloorGeo.rotateX(-Math.PI / 2);
  const exitRingGeo = new THREE.TorusGeometry(6.6, 0.28, 12, 36);
  geos.push(exitBeamGeo, exitFloorGeo, exitRingGeo);
  mats.push(exitLightMat);

  const exitBeamMesh = new THREE.Mesh(exitBeamGeo, exitLightMat);
  exitBeamMesh.position.set(0, 5.4, 0);
  exitBeamMesh.renderOrder = 40;
  const exitFloorMesh = new THREE.Mesh(exitFloorGeo, comaMat);
  exitFloorMesh.position.set(0, 0.06, 6);
  exitFloorMesh.renderOrder = 35;
  const exitHaloRing = new THREE.Mesh(exitRingGeo, shockMat);
  exitHaloRing.position.set(0, 5.2, 0.15);
  exitHaloRing.renderOrder = 39;
  exitLightGroup.add(exitFloorMesh, exitHaloRing, exitBeamMesh);

  // ---------------------------------------------------------------------------
  // 3) Bando de 12 Almas Libertadas Cartoon (geometrias & materiais compartilhados)
  // ---------------------------------------------------------------------------
  const soulsGroup = new THREE.Group();
  soulsGroup.visible = false;
  root.add(soulsGroup);

  const soulCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.96,
    fog: false,
    depthTest: false,
  });
  const soulAuraMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.62,
    side: THREE.BackSide,
    fog: false,
    depthTest: false,
  });
  const soulHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.96,
    fog: false,
    depthTest: false,
  });
  const soulFaceMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.94,
    fog: false,
    depthTest: false,
  });
  mats.push(soulCoreMat, soulAuraMat, soulHaloMat, soulFaceMat);

  const soulLathePts = [
    new THREE.Vector2(0.001, 1.0),
    new THREE.Vector2(0.24, 0.92),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.32, 0.30),
    new THREE.Vector2(0.38, 0.04),
    new THREE.Vector2(0.20, -0.35),
    new THREE.Vector2(0.05, -0.68),
    new THREE.Vector2(0.001, -0.82),
  ];
  const soulBodyGeo = new THREE.LatheGeometry(soulLathePts, 14);
  const soulHaloGeo = new THREE.TorusGeometry(0.26, 0.045, 8, 20);
  soulHaloGeo.rotateX(Math.PI / 2);
  const soulWingGeo = new THREE.CapsuleGeometry(0.11, 0.56, 6, 8);
  soulWingGeo.rotateZ(Math.PI / 2);
  const soulEyeGeo = new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI);
  geos.push(soulBodyGeo, soulHaloGeo, soulWingGeo, soulEyeGeo);

  interface FlockSoulItem {
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    seed: number;
    laneOffsetX: number;
    depthOffsetZ: number;
    speedMult: number;
  }
  const flockSouls: FlockSoulItem[] = [];
  for (let i = 0; i < 12; i++) {
    const sg = new THREE.Group();
    const body = new THREE.Mesh(soulBodyGeo, soulCoreMat);
    const aura = new THREE.Mesh(soulBodyGeo, soulAuraMat);
    aura.scale.set(1.16, 1.08, 1.16);
    const halo = new THREE.Mesh(soulHaloGeo, soulHaloMat);
    halo.position.y = 1.18;
    const eyeL = new THREE.Mesh(soulEyeGeo, soulFaceMat);
    eyeL.position.set(-0.11, 0.62, 0.33);
    const eyeR = new THREE.Mesh(soulEyeGeo, soulFaceMat);
    eyeR.position.set(0.11, 0.62, 0.33);
    const smile = new THREE.Mesh(soulEyeGeo, soulFaceMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.48, 0.33);

    const wingL = new THREE.Mesh(soulWingGeo, soulCoreMat);
    wingL.position.set(-0.46, 0.54, -0.05);
    wingL.scale.set(1, 0.65, 0.25);
    const wingR = new THREE.Mesh(soulWingGeo, soulCoreMat);
    wingR.position.set(0.46, 0.54, -0.05);
    wingR.scale.set(1, 0.65, 0.25);

    body.renderOrder = 32;
    aura.renderOrder = 31;
    halo.renderOrder = 33;
    eyeL.renderOrder = 34;
    eyeR.renderOrder = 34;
    smile.renderOrder = 34;
    wingL.renderOrder = 32;
    wingR.renderOrder = 32;

    sg.add(aura, body, halo, eyeL, eyeR, smile, wingL, wingR);
    soulsGroup.add(sg);
    flockSouls.push({
      group: sg,
      wingL,
      wingR,
      seed: i * 0.73 + 0.15,
      laneOffsetX: ((i % 6) - 2.5) * 2.6 + (Math.sin(i * 2.3) * 0.9),
      depthOffsetZ: -Math.floor(i / 4) * 5.2,
      speedMult: 0.85 + (i % 4) * 0.16,
    });
  }

  // ---------------------------------------------------------------------------
  // 4) Portal do Inferno Giratório Se Fechando (Act 3)
  // ---------------------------------------------------------------------------
  const portalClosingGroup = new THREE.Group();
  portalClosingGroup.visible = false;
  root.add(portalClosingGroup);

  const portalVortexUniforms = {
    uTime: { value: 0 },
    uOpenMix: { value: 1.0 },
  };
  const portalVortexMat = new THREE.ShaderMaterial({
    uniforms: portalVortexUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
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
        float openRad = max(0.001, uOpenMix);
        if (r > openRad * 1.06) discard;
        float nr = r / openRad;
        float ang = atan(p.y, p.x);
        float swirl = sin(ang * 5.0 - nr * 10.0 + uTime * 6.5) * 0.5 + 0.5;
        float swirl2 = cos(ang * 8.0 + nr * 13.0 - uTime * 8.0) * 0.5 + 0.5;
        float abyssCore = smoothstep(0.45, 0.0, nr);
        float fireRim = smoothstep(0.35, 0.92, nr) * smoothstep(1.06, 0.85, nr);
        vec3 deepVoid = vec3(0.06, 0.01, 0.02);
        vec3 crimsonSwirl = vec3(0.88, 0.12, 0.05);
        vec3 magmaGold = vec3(1.0, 0.65, 0.12);
        vec3 skyLeak = vec3(0.55, 0.90, 1.0) * (1.0 - smoothstep(0.0, 0.85, nr)) * uOpenMix * 0.45;
        vec3 col = mix(deepVoid, crimsonSwirl, swirl * 0.72 + fireRim * 0.55);
        col = mix(col, magmaGold, fireRim * (0.45 + swirl2 * 0.55));
        col += skyLeak;
        col = mix(col, deepVoid, abyssCore * 0.68);
        float alpha = smoothstep(1.06, 0.78, nr) * smoothstep(0.0, 0.12, uOpenMix + 0.06);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const portalStoneMat = new THREE.MeshStandardMaterial({
    color: 0x1c0806,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.75,
    roughness: 0.85,
    fog: false,
  });
  const portalVortexGeo = new THREE.PlaneGeometry(17.5, 17.5);
  const portalFrameRingGeo = new THREE.TorusGeometry(8.3, 0.72, 12, 40);
  const portalRuneRingGeo = new THREE.TorusGeometry(7.2, 0.24, 10, 36);
  geos.push(portalVortexGeo, portalFrameRingGeo, portalRuneRingGeo);
  mats.push(portalVortexMat, portalStoneMat);

  const portalVortexQuad = new THREE.Mesh(portalVortexGeo, portalVortexMat);
  portalVortexQuad.renderOrder = 30;
  const portalFrameRing = new THREE.Mesh(portalFrameRingGeo, portalStoneMat);
  const portalRuneRing = new THREE.Mesh(portalRuneRingGeo, shockMat);
  portalClosingGroup.add(portalFrameRing, portalRuneRing, portalVortexQuad);

  // Espinhos de rocha vulcânica no arco do portal
  const spikeGeo = new THREE.ConeGeometry(0.65, 2.2, 6);
  geos.push(spikeGeo);
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, portalStoneMat);
    sp.position.set(Math.cos(a) * 8.9, Math.sin(a) * 8.9, 0);
    sp.rotation.z = a - Math.PI / 2;
    portalClosingGroup.add(sp);
  }

  return {
    root,
    exitLightGroup,
    portalClosingGroup,
    soulsGroup,
    meteorsGroup,
    reset: () => {
      root.visible = false;
      meteorsGroup.visible = false;
      exitLightGroup.visible = false;
      soulsGroup.visible = false;
      portalClosingGroup.visible = false;
      for (const m of meteorSlots) {
        m.lastCycleTriggered = -1;
        m.bodyGroup.visible = false;
        m.impactRing.visible = false;
        m.impactGlow.visible = false;
      }
    },
    updateMeteors: (actClock, active, onImpact) => {
      meteorsGroup.visible = active;
      if (!active) return;
      for (let i = 0; i < meteorSlots.length; i++) {
        const m = meteorSlots[i];
        const tRel = actClock - m.delay;
        if (tRel < 0) {
          m.bodyGroup.visible = false;
          m.impactRing.visible = false;
          m.impactGlow.visible = false;
          continue;
        }
        const cycleIdx = Math.floor(tRel / m.cycleLen);
        const phase = tRel - cycleIdx * m.cycleLen;
        if (phase <= m.fallDuration) {
          const u = phase / m.fallDuration;
          const inv = 1.0 - u;
          m.bodyGroup.visible = true;
          m.bodyGroup.position.set(
            m.targetX + meteorDirUp.x * 26.0 * inv,
            m.targetY + meteorDirUp.y * 26.0 * inv,
            m.targetZ + meteorDirUp.z * 26.0 * inv,
          );
          m.bodyGroup.scale.setScalar(0.95 + (i % 3) * 0.22);
          m.impactRing.visible = false;
          m.impactGlow.visible = false;
        } else {
          m.bodyGroup.visible = false;
          if (cycleIdx !== m.lastCycleTriggered) {
            m.lastCycleTriggered = cycleIdx;
            onImpact?.(m.targetX, m.targetY, m.targetZ, m.isHouse);
          }
          const postU = Math.min(1, (phase - m.fallDuration) / 0.55);
          if (postU < 1) {
            const s = 0.7 + postU * 3.8;
            m.impactRing.visible = !m.isHouse;
            m.impactRing.scale.setScalar(s);
            m.impactGlow.visible = true;
            m.impactGlow.scale.setScalar(Math.max(0.1, (1 - postU) * 2.2));
          } else {
            m.impactRing.visible = false;
            m.impactGlow.visible = false;
          }
        }
      }
    },
    updateExitLight: (elapsed, active, zPos, flashMix) => {
      exitLightGroup.visible = active;
      if (!active) return;
      exitLightGroup.position.set(0, 0, zPos);
      exitLightUniforms.uTime.value = elapsed;
      exitLightUniforms.uFlashMix.value = THREE.MathUtils.clamp(flashMix, 0, 1);
      exitHaloRing.rotation.z = elapsed * 1.4;
      const s = 1.0 + flashMix * 1.85;
      exitBeamMesh.scale.setScalar(s);
    },
    updateHeavenSouls: (mode, modeClock, elapsed, anchorZ) => {
      if (mode === 'hidden') {
        soulsGroup.visible = false;
        return;
      }
      soulsGroup.visible = true;
      if (mode === 'heaven_ascend') {
        const baseFade = THREE.MathUtils.smoothstep(modeClock, 0.0, 0.35) *
          (1.0 - THREE.MathUtils.smoothstep(modeClock, 2.75, 3.35));
        soulCoreMat.opacity = 0.96 * baseFade;
        soulAuraMat.opacity = 0.62 * baseFade;
        soulHaloMat.opacity = 0.96 * baseFade;
        soulFaceMat.opacity = 0.94 * baseFade;

        for (let i = 0; i < flockSouls.length; i++) {
          const item = flockSouls[i];
          const rise = Math.pow(THREE.MathUtils.clamp(modeClock * item.speedMult * 0.34, 0, 1.3), 1.18);
          const sway = Math.sin(elapsed * 2.6 + item.seed * 4.0) * 1.45;
          item.group.visible = baseFade > 0.01;
          item.group.position.set(
            item.laneOffsetX + sway,
            1.4 + rise * 26.0,
            anchorZ + item.depthOffsetZ - rise * 18.0,
          );
          const sc = 1.15 * Math.max(0.18, 1.0 - rise * 0.55);
          item.group.scale.setScalar(sc);
          item.group.rotation.y = Math.sin(elapsed * 1.8 + item.seed) * 0.35;
          const flap = Math.sin(elapsed * 14.0 + i) * 0.38;
          item.wingL.rotation.z = 0.28 + flap;
          item.wingR.rotation.z = -0.28 - flap;
        }
      } else {
        // portal_escape: almas finais disparando de dentro do portal rumo ao céu enquanto ele fecha!
        const endFade = 1.0 - THREE.MathUtils.smoothstep(modeClock, 1.55, 2.15);
        soulCoreMat.opacity = 0.96 * endFade;
        soulAuraMat.opacity = 0.65 * endFade;
        soulHaloMat.opacity = 0.96 * endFade;
        soulFaceMat.opacity = 0.94 * endFade;

        for (let i = 0; i < flockSouls.length; i++) {
          const item = flockSouls[i];
          if (i >= 6) {
            item.group.visible = false;
            continue;
          }
          const localU = THREE.MathUtils.clamp((modeClock - i * 0.14) / 1.45, 0, 1.2);
          item.group.visible = localU > 0 && endFade > 0.01 && localU < 1.1;
          const spreadX = (i - 2.5) * 1.65;
          item.group.position.set(
            spreadX * Math.min(1, localU * 1.35) + Math.sin(elapsed * 3.5 + i) * 0.5,
            4.2 + Math.pow(localU, 1.15) * 20.0,
            anchorZ + localU * 8.0,
          );
          item.group.scale.setScalar(1.05 * Math.max(0.15, 1.0 - localU * 0.65));
          const flap = Math.sin(elapsed * 16.0 + i * 1.7) * 0.42;
          item.wingL.rotation.z = 0.28 + flap;
          item.wingR.rotation.z = -0.28 - flap;
        }
      }
    },
    updateClosingPortal: (elapsed, active, openMix, posX, posY, posZ) => {
      portalClosingGroup.visible = active;
      if (!active) return;
      const clampedOpen = THREE.MathUtils.clamp(openMix, 0, 1);
      portalClosingGroup.position.set(posX, posY, posZ);
      portalVortexUniforms.uTime.value = elapsed;
      portalVortexUniforms.uOpenMix.value = clampedOpen;
      portalRuneRing.rotation.z = elapsed * 2.6;
      portalFrameRing.rotation.z = -elapsed * 0.45;
      const ringScale = 0.18 + 0.88 * Math.pow(clampedOpen, 0.72);
      portalFrameRing.scale.setScalar(ringScale);
      portalRuneRing.scale.setScalar(ringScale * (0.94 + Math.sin(elapsed * 12) * 0.04));
      portalClosingGroup.scale.setScalar(Math.max(0.05, 0.25 + 0.75 * clampedOpen));
    },
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      root.clear();
    },
  };
}

/**
 * Calcula a altura exata da areia contínua da praia usada no encerramento do Hardcore
 * (plano firme no corredor central da areia, dunas leves na esquerda e declive suave até o mar na direita).
 */
export function sampleHardcoreContinuousBeachGroundY(worldX: number, worldZ = 0): number {
  const ripple = Math.sin(worldX * 0.14 + worldZ * 0.09) * 0.025;
  if (worldX < -9.5) {
    const dune = Math.min(2.6, Math.pow(Math.abs(worldX + 9.5) * 0.16, 1.15) * 0.85);
    return dune + ripple;
  }
  if (worldX > 9.5) {
    const shoreSlope = Math.min(0.06, -(worldX - 9.5) * 0.052);
    return shoreSlope + ripple;
  }
  return Math.max(-0.02, Math.min(0.04, ripple * 0.6));
}

export interface HardcoreContinuousBeachStage {
  group: THREE.Group;
  oceanBackdrop: ReturnType<typeof buildBeachSandAndOceanBackdrop>;
  sandWind: ReturnType<typeof buildBlownBeachSandWindEffect>;
  sandParticles: ReturnType<typeof buildCoastalWindSandParticles>;
  preloadTextures?: THREE.Texture[];
  dispose: () => void;
}

/**
 * Cria partículas reais e visíveis de areia dourada soprando do calçadão da praia
 * para dentro das pistas da avenida (grãos brilhantes + rajadas translúcidas de vento).
 */
export function buildCoastalWindSandParticles(): {
  group: THREE.Group;
  update: (elapsed: number, moveZ?: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'Coastal_Wind_Sand_Particles';

  // Textura radial macia para rajadas finas de areia soprada
  const wispCanvas = document.createElement('canvas');
  wispCanvas.width = 64;
  wispCanvas.height = 64;
  const wctx = wispCanvas.getContext('2d')!;
  const grad = wctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(253, 224, 152, 0.92)');
  grad.addColorStop(0.5, 'rgba(245, 203, 120, 0.45)');
  grad.addColorStop(1, 'rgba(245, 203, 120, 0.0)');
  wctx.fillStyle = grad;
  wctx.fillRect(0, 0, 64, 64);

  const wispTex = new THREE.CanvasTexture(wispCanvas);
  wispTex.colorSpace = THREE.SRGBColorSpace;
  wispTex.needsUpdate = true;

  const GRAIN_COUNT = 128;
  const WISP_COUNT = 44;

  const grainGeo = new THREE.OctahedronGeometry(0.052, 0);
  const grainMat = new THREE.MeshBasicMaterial({
    color: 0xf7d58b,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const grainMesh = new THREE.InstancedMesh(grainGeo, grainMat, GRAIN_COUNT);
  grainMesh.frustumCulled = false;
  group.add(grainMesh);

  const wispGeo = new THREE.PlaneGeometry(0.55, 0.14);
  const wispMat = new THREE.MeshBasicMaterial({
    map: wispTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wispMesh = new THREE.InstancedMesh(wispGeo, wispMat, WISP_COUNT);
  wispMesh.frustumCulled = false;
  group.add(wispMesh);

  interface SandParticleSpec {
    baseZ: number;
    phase: number;
    speedX: number;
    heightBase: number;
    bobAmp: number;
    scaleX: number;
    scaleY: number;
    driftZ: number;
  }

  let seed = 91573;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const makeSpec = (): SandParticleSpec => ({
    baseZ: -52 + rand() * 60,
    phase: rand(),
    speedX: 0.16 + rand() * 0.24,
    heightBase: 0.06 + rand() * 0.62,
    bobAmp: 0.04 + rand() * 0.14,
    scaleX: 0.65 + rand() * 1.15,
    scaleY: 0.6 + rand() * 0.85,
    driftZ: (rand() - 0.5) * 1.4,
  });

  const grains = Array.from({ length: GRAIN_COUNT }, makeSpec);
  const wisps = Array.from({ length: WISP_COUNT }, () => ({
    ...makeSpec(),
    heightBase: 0.08 + rand() * 0.42,
    scaleX: 1.0 + rand() * 1.4,
    scaleY: 0.75 + rand() * 0.9,
  }));

  const dummy = new THREE.Object3D();
  let scrollZOffset = 0;

  const sampleCurveDropY = (worldZ: number): number => {
    const startZ = worldCurveUniforms.uCurveStartZ.value;
    if (worldZ >= startZ) return 0;
    const d = startZ - worldZ;
    return (d * d * worldCurveUniforms.uWorldCurveY.value) / 2800.0;
  };

  const update = (elapsed: number, moveZ = 0) => {
    scrollZOffset = (scrollZOffset + moveZ) % 60;

    for (let i = 0; i < grains.length; i++) {
      const p = grains[i];
      // Progresso cíclico da areia vindo da praia (+6.4) cruzando a avenida até (-5.2)
      const u = (p.phase + elapsed * p.speedX) % 1;
      const x = THREE.MathUtils.lerp(6.45, -5.25, u);
      const rawZ = p.baseZ + scrollZOffset + p.driftZ * Math.sin(elapsed * 2.1 + p.phase * 12);
      const z = ((rawZ + 52) % 60 + 60) % 60 - 52;
      const arc = Math.sin(u * Math.PI);
      const y = p.heightBase * (0.35 + arc * 0.9) + Math.sin(elapsed * 5.2 + i) * p.bobAmp - sampleCurveDropY(z);
      const s = (0.45 + arc * 0.75) * p.scaleX;

      dummy.position.set(x, Math.max(-2, y), z);
      dummy.rotation.set(elapsed * 3.1 + i, elapsed * 4.2 + i, 0.25);
      dummy.scale.set(s * 1.35, s * 0.75, s);
      dummy.updateMatrix();
      grainMesh.setMatrixAt(i, dummy.matrix);
    }
    grainMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wisps.length; i++) {
      const p = wisps[i];
      const u = (p.phase + elapsed * (p.speedX * 0.92)) % 1;
      const x = THREE.MathUtils.lerp(6.6, -4.9, u);
      const rawZ = p.baseZ + scrollZOffset * 0.95;
      const z = ((rawZ + 52) % 60 + 60) % 60 - 52;
      const arc = Math.sin(u * Math.PI);
      const y = p.heightBase + Math.sin(elapsed * 3.4 + i) * p.bobAmp * 0.6 - sampleCurveDropY(z);

      dummy.position.set(x, Math.max(-2, y), z);
      dummy.rotation.set(-Math.PI * 0.34, 0, -0.18 + Math.sin(elapsed * 2.2 + i) * 0.08);
      dummy.scale.set(p.scaleX * (0.55 + arc * 0.8), p.scaleY * (0.45 + arc * 0.7), 1);
      dummy.updateMatrix();
      wispMesh.setMatrixAt(i, dummy.matrix);
    }
    wispMesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0);

  return {
    group,
    update,
    dispose: () => {
      grainGeo.dispose();
      grainMat.dispose();
      wispGeo.dispose();
      wispMat.dispose();
      wispTex.dispose();
      group.clear();
    },
  };
}

/**
 * Constrói a região contínua inteira de PRAIA SEM ASFALTO e SEM ESTRADA para o encerramento do Modo Hardcore:
 * - Extensa faixa de areia dourada cobrindo toda a região central e lateral (zero asfalto/faixas)
 * - Coqueiros, bananeiras, bougainvilleas, arbustos costeiros e rochas nas laterais esquerda e orla
 * - Oceano dinâmico com ondas quebrando suavemente e vento na areia
 */
export function buildHardcoreContinuousBeachStage(maxAnisotropy = 4): HardcoreContinuousBeachStage {
  const group = new THREE.Group();
  group.name = 'Hardcore_Continuous_Beach_No_Road_Stage';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const sandTex = createGoldenBeachSandTexture(maxAnisotropy);
  sandTex.repeat.set(9, 14);
  texs.push(sandTex);

  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTex,
    color: 0xffebb8,
    emissive: new THREE.Color(0x3a2408),
    emissiveIntensity: 0.24,
    roughness: 0.82,
    metalness: 0.02,
    fog: false,
  });
  mats.push(sandMat);

  // Linha de costa curvada: areia dourada à frente/bordas e mar azul-turquesa amplo por toda a baía ao fundo
  const sampleShoreZ = (wx: number): number =>
    -10.5 + Math.sin(wx * 0.075) * 3.8 + THREE.MathUtils.clamp((wx + 4.0) * 0.14, -4.5, 6.0);

  // Areia dourada contínua na faixa costeira frontal, descendo suavemente sob o mar ao fundo (-Z)
  const sandGeo = new THREE.PlaneGeometry(175, 165, 36, 40);
  sandGeo.rotateX(-Math.PI / 2);
  const pos = sandGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = -15 + lx;
    const wz = 14 + lz;
    const shoreZ = sampleShoreZ(wx);
    let sy = sampleHardcoreContinuousBeachGroundY(wx, wz);
    if (wz < shoreZ) {
      const seaDepth = Math.min(2.6, (shoreZ - wz) * 0.24);
      sy = sy - seaDepth;
    }
    if (wz > 66) {
      const edgeU = THREE.MathUtils.clamp((wz - 66) / 9.0, 0, 1);
      const organicWave = Math.sin(wx * 0.28) * 0.14;
      sy = THREE.MathUtils.lerp(sy + organicWave * (1 - edgeU), -0.35, edgeU * edgeU);
    }
    pos.setY(i, sy);
  }
  sandGeo.computeVertexNormals();
  geos.push(sandGeo);

  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.position.set(-15, 0, 14);
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  // =========================================================================
  // MAR CARTOON ANIMADO DE PRAIA ENSOLARADA (TURQUESA + ESPUMA BRANCA + SOL)
  // =========================================================================
  const cartoonSeaUniforms = {
    uTime: { value: 0 },
  };
  const cartoonSeaMat = new THREE.ShaderMaterial({
    uniforms: cartoonSeaUniforms,
    transparent: true,
    depthWrite: true,
    fog: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float swell = smoothstep(-8.0, -34.0, wp.z);
        wp.y += (sin(wp.x * 0.22 + wp.z * 0.14 + uTime * 2.2) * 0.18
               + cos(wp.x * 0.12 - wp.z * 0.18 + uTime * 1.65) * 0.14) * swell;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        float shoreZ = -10.5 + sin(vWorldPos.x * 0.075) * 3.8 + clamp((vWorldPos.x + 4.0) * 0.14, -4.5, 6.0);
        float distFromShore = shoreZ - vWorldPos.z + sin(uTime * 1.9 + vWorldPos.x * 0.12) * 1.15;
        if (distFromShore < -1.2) discard;

        // Bandas cartoon cel-shaded: turquesa claro -> azul piscina -> azul tropical -> cobalto no horizonte
        vec3 shallowFoamMint = vec3(0.28, 0.92, 0.96);
        vec3 tropicalAqua    = vec3(0.06, 0.78, 0.95);
        vec3 oceanAzure      = vec3(0.02, 0.56, 0.88);
        vec3 deepHorizonBlue = vec3(0.03, 0.36, 0.72);

        float dBand = clamp(distFromShore / 78.0, 0.0, 1.0);
        vec3 waterCol = mix(shallowFoamMint, tropicalAqua, smoothstep(0.0, 0.09, dBand));
        waterCol = mix(waterCol, oceanAzure, smoothstep(0.14, 0.42, dBand));
        waterCol = mix(waterCol, deepHorizonBlue, smoothstep(0.45, 0.92, dBand));

        // Cristas de ondas cartoon estilizadas em cel-shading
        float wavePattern = sin(distFromShore * 0.55 + uTime * 2.5 + sin(vWorldPos.x * 0.16) * 1.6) * 0.55
                          + cos(vWorldPos.x * 0.24 - vWorldPos.z * 0.16 - uTime * 1.8) * 0.45;
        float celCrest = smoothstep(0.54, 0.62, wavePattern);
        waterCol = mix(waterCol, vec3(0.55, 0.96, 1.0), celCrest * 0.42);

        // Espuma branca cartoon quebrando na areia + linhas de rebentação
        float shoreFoam = smoothstep(1.85, -0.35, distFromShore);
        float surfLine1 = smoothstep(0.76, 0.86, sin(distFromShore * 0.82 + uTime * 2.6 + sin(vWorldPos.x * 0.2) * 0.8))
                        * smoothstep(14.0, 0.5, distFromShore);
        float surfLine2 = smoothstep(0.80, 0.89, cos(distFromShore * 0.48 + uTime * 2.0 - vWorldPos.x * 0.12))
                        * smoothstep(26.0, 3.0, distFromShore) * 0.82;
        float foamMask = clamp(shoreFoam + surfLine1 + surfLine2, 0.0, 1.0);
        vec3 col = mix(waterCol, vec3(0.97, 0.99, 1.0), foamMask);

        // Reflexo cintilante dourado do Sol no horizonte (-52, -162) em pinceladas cartoon suaves sobre as ondas
        float distZ = max(0.0, -vWorldPos.z);
        float sunTrackX = -52.0 + sin(vWorldPos.z * 0.14 + uTime * 2.2) * 1.4;
        float pathW = mix(5.0, 20.0, clamp(distZ / 165.0, 0.0, 1.0));
        float sunGlow = exp(-pow(abs(vWorldPos.x - sunTrackX) / pathW, 1.8)) * smoothstep(8.0, 48.0, distZ);
        float glintWave = sin(vWorldPos.z * 0.36 + uTime * 2.5 + sin(vWorldPos.x * 0.11) * 1.1) * 0.5 + 0.5;
        float sparkle = smoothstep(0.42, 0.84, glintWave);
        col = mix(col, vec3(1.0, 0.93, 0.58), clamp(sunGlow * (0.38 + 0.58 * sparkle), 0.0, 0.84));

        // Fusão suave na linha extrema do horizonte
        float horizonBlend = smoothstep(148.0, 232.0, distZ);
        col = mix(col, vec3(0.56, 0.89, 1.0), horizonBlend * 0.65);

        float alpha = smoothstep(-1.2, 0.35, distFromShore) * (1.0 - smoothstep(238.0, 260.0, distZ));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  mats.push(cartoonSeaMat);

  const seaGeo = new THREE.PlaneGeometry(420, 260, 68, 44);
  seaGeo.rotateX(-Math.PI / 2);
  geos.push(seaGeo);
  const seaMesh = new THREE.Mesh(seaGeo, cartoonSeaMat);
  seaMesh.position.set(0, -0.05, -138);
  group.add(seaMesh);

  // Sol cartoon estilizado pousado sobre o horizonte do mar (afastado do portal de saída!)
  const sunMat = new THREE.ShaderMaterial({
    uniforms: cartoonSeaUniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float pulse = 1.0 + 0.03 * sin(uTime * 2.2);
        float rr = r / pulse;

        // Contorno e anéis cartoon vibrantes do Sol de praia tropical
        float disc = smoothstep(0.46, 0.42, rr);
        float warmRing = smoothstep(0.68, 0.43, rr) * 0.62;
        float softHalo = smoothstep(0.98, 0.48, rr) * 0.32;

        vec3 centerGold = vec3(1.0, 0.96, 0.56);
        vec3 rimOrange  = vec3(1.0, 0.62, 0.16);
        vec3 skyGlow    = vec3(1.0, 0.82, 0.38);

        vec3 col = mix(rimOrange, centerGold, smoothstep(0.44, 0.16, rr));
        col = mix(skyGlow, col, smoothstep(0.88, 0.40, rr));
        float alpha = clamp(disc + warmRing + softHalo, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  mats.push(sunMat);
  const sunGeo = new THREE.PlaneGeometry(36, 36);
  geos.push(sunGeo);
  const cartoonHorizonSunMesh = new THREE.Mesh(sunGeo, sunMat);
  cartoonHorizonSunMesh.position.set(-52, 8.6, -162);
  cartoonHorizonSunMesh.renderOrder = 2;
  group.add(cartoonHorizonSunMesh);

  // Guarda-sóis coloridos, pranchas, árvores e rochas cartoon em um grupo próprio para contornos pretos nítidos
  const beachCartoonPropsGroup = new THREE.Group();
  group.add(beachCartoonPropsGroup);

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.75, 10);
  const canopyConeGeo = new THREE.ConeGeometry(1.85, 0.72, 16);
  const surfGeo = new THREE.BoxGeometry(0.62, 2.15, 0.10);
  geos.push(poleGeo, canopyConeGeo, surfGeo);

  const woodPoleMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7, fog: false });
  mats.push(woodPoleMat);

  const createStripeUmbrellaTex = (colorHex: number): THREE.DataTexture => {
    const col = new THREE.Color(colorHex);
    const cr = Math.round(col.r * 255);
    const cg = Math.round(col.g * 255);
    const cb = Math.round(col.b * 255);
    const data = new Uint8Array(16 * 1 * 4);
    for (let x = 0; x < 16; x++) {
      const idx = x * 4;
      const isColor = Math.floor(x / 2) % 2 === 0;
      data[idx + 0] = isColor ? cr : 255;
      data[idx + 1] = isColor ? cg : 251;
      data[idx + 2] = isColor ? cb : 235;
      data[idx + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, 16, 1, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    texs.push(tex);
    return tex;
  };

  const umbrellaSpecs: Array<[number, number, number, number]> = [
    [-14.2, -1.8, 0xef4444, -0.09],
    [-17.8, 6.2, 0x06b6d4, 0.08],
    [10.8, -4.6, 0xf59e0b, -0.07],
    [19.8, 3.8, 0x22c55e, 0.10],
  ];
  for (const [ux, uz, colorHex, tilt] of umbrellaSpecs) {
    const uGroup = new THREE.Group();
    const gy = sampleHardcoreContinuousBeachGroundY(ux, uz);
    uGroup.position.set(ux, gy, uz);
    uGroup.rotation.z = tilt;

    const uPole = new THREE.Mesh(poleGeo, woodPoleMat);
    uPole.position.y = 1.32;
    uPole.userData.isPropOutline = true;
    uGroup.add(uPole);

    const stripeTex = createStripeUmbrellaTex(colorHex);
    const canopyMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      emissive: new THREE.Color(colorHex).multiplyScalar(0.10),
      roughness: 0.52,
      fog: false,
    });
    mats.push(canopyMat);
    const canopy = new THREE.Mesh(canopyConeGeo, canopyMat);
    canopy.position.y = 2.65;
    canopy.userData.isPropOutline = true;
    uGroup.add(canopy);
    beachCartoonPropsGroup.add(uGroup);
  }

  const surfSpecs: Array<[number, number, number, number]> = [
    [-11.2, 4.4, 0xec4899, 0.18],
    [10.2, 2.2, 0x38bdf8, -0.15],
    [13.4, -5.8, 0xfacc15, 0.12],
  ];
  for (const [sx, sz, colorHex, rotZ] of surfSpecs) {
    const sbMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex).multiplyScalar(0.14),
      roughness: 0.42,
      fog: false,
    });
    mats.push(sbMat);
    const sb = new THREE.Mesh(surfGeo, sbMat);
    sb.position.set(sx, sampleHardcoreContinuousBeachGroundY(sx, sz) + 0.92, sz);
    sb.rotation.set(-0.08, 0.35, rotZ);
    sb.userData.isPropOutline = true;
    beachCartoonPropsGroup.add(sb);
  }

  // Duna / Vegetação Verde Costeira sob as árvores da esquerda e em pontos isolados da borda direita
  const coastalGrassMat = new THREE.MeshStandardMaterial({
    color: 0x3b8a47,
    roughness: 0.9,
    metalness: 0.02,
    fog: false,
  });
  const shrubLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2d7a42,
    roughness: 0.84,
    metalness: 0.03,
    fog: false,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x7b7268,
    roughness: 0.88,
    metalness: 0.04,
    fog: false,
  });
  mats.push(coastalGrassMat, shrubLeafMat, rockMat);

  const bushGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  geos.push(bushGeo, rockGeo);

  // Árvores tropicais de alta qualidade (Coqueiros, Bananeiras, Bougainvilleas, Mangueiras), moitas e rochas com bordas pretas cartoon
  const treeTypes: Array<'palm' | 'banana' | 'bougainvillea' | 'mango'> = [
    'palm',
    'palm',
    'banana',
    'bougainvillea',
    'palm',
    'mango',
  ];

  for (let i = 0; i < 10; i++) {
    const zPos = 36 - i * 5.2 + Math.sin(i * 2.1) * 1.4;
    if (zPos < sampleShoreZ(-12) - 1.5) continue;
    const xOuter = -11.5 - (i % 3) * 2.8 - Math.abs(Math.sin(i * 1.4)) * 2.0;
    const tree = buildTropicalTree(treeTypes[i % treeTypes.length], {
      flatMaterials: true,
      variantSeed: i,
    });
    const scale = 1.08 + (i % 4) * 0.16;
    tree.scale.setScalar(scale);
    tree.rotation.y = i * 1.37;
    tree.position.set(xOuter, sampleHardcoreContinuousBeachGroundY(xOuter, zPos), zPos);
    beachCartoonPropsGroup.add(tree);

    for (let b = 0; b < 2; b++) {
      const bx = xOuter + 1.4 - b * 2.1;
      const bz = zPos + (b === 0 ? -1.8 : 1.7);
      if (bz < sampleShoreZ(bx) - 1.0) continue;
      const bush = new THREE.Mesh(bushGeo, b === 0 ? shrubLeafMat : coastalGrassMat);
      const bs = 0.68 + ((i + b) % 3) * 0.30;
      bush.scale.set(bs * 1.25, bs * 0.72, bs * 1.15);
      bush.position.set(bx, sampleHardcoreContinuousBeachGroundY(bx, bz) + bs * 0.25, bz);
      bush.rotation.y = i + b;
      beachCartoonPropsGroup.add(bush);
    }
  }

  for (let i = 0; i < 8; i++) {
    const zPos = 30 - i * 6.2 + Math.cos(i * 1.7) * 1.4;
    const rx = 23.0 + (i % 2) * 3.4;
    if (zPos < sampleShoreZ(rx) - 1.5) continue;
    if (i % 2 === 0) {
      const rightPalm = buildTropicalTree(i % 4 === 0 ? 'palm' : 'banana', {
        flatMaterials: true,
        variantSeed: i + 10,
      });
      const rScale = 0.98 + (i % 3) * 0.14;
      rightPalm.scale.setScalar(rScale);
      rightPalm.rotation.y = i * 2.15 + 0.4;
      rightPalm.position.set(rx, sampleHardcoreContinuousBeachGroundY(rx, zPos), zPos);
      beachCartoonPropsGroup.add(rightPalm);
    }
    const clump = new THREE.Mesh(bushGeo, shrubLeafMat);
    const cs = 0.56 + (i % 3) * 0.22;
    clump.scale.set(cs * 1.3, cs * 0.65, cs * 1.15);
    clump.position.set(rx - 0.8, sampleHardcoreContinuousBeachGroundY(rx - 0.8, zPos + 1.2) + cs * 0.22, zPos + 1.2);
    beachCartoonPropsGroup.add(clump);

    if (i % 3 === 1) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      const rs = 0.65 + (i % 3) * 0.35;
      rock.scale.set(rs * 1.35, rs * 0.78, rs * 1.15);
      rock.position.set(rx + 2.2, sampleHardcoreContinuousBeachGroundY(rx + 2.2, zPos - 1.5) + rs * 0.18, zPos - 1.5);
      rock.rotation.set(0.15, i * 0.8, 0.1);
      beachCartoonPropsGroup.add(rock);
    }
  }

  addCartoonOutlinesToGroup(beachCartoonPropsGroup, { curved: false, boldOutlines: true });

  // Oculta o antigo oceano estreito lateral (X > 17.8) e conecta seu update à nossa baía cartoon panorâmica
  const oceanBackdrop = buildBeachSandAndOceanBackdrop(maxAnisotropy);
  oceanBackdrop.group.visible = false;
  const origOceanUpdate = oceanBackdrop.update;
  oceanBackdrop.update = (elapsed: number, moveZ = 0) => {
    cartoonSeaUniforms.uTime.value = elapsed;
    origOceanUpdate(elapsed, moveZ);
  };
  group.add(oceanBackdrop.group);

  const sandWind = buildBlownBeachSandWindEffect();
  sandWind.group.visible = false;
  group.add(sandWind.group);

  const sandParticles = buildCoastalWindSandParticles();
  sandParticles.group.visible = false;
  group.add(sandParticles.group);

  return {
    group,
    oceanBackdrop,
    sandWind,
    sandParticles,
    preloadTextures: [...texs, oceanBackdrop.sandTex],
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
      oceanBackdrop.sandTex.dispose();
      sandParticles.dispose();
      group.clear();
    },
  };
}



