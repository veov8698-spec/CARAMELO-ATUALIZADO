export type GraphicsQualityPreset = 'low' | 'medium' | 'high' | 'ultra';
export type RenderDistanceTier = 'low' | 'medium' | 'high';
export type BrowserEngineKind =
  | 'chromium'
  | 'safari'
  | 'firefox'
  | 'android_webview'
  | 'ios_webkit'
  | 'other';
export type HardwareTier = 'low' | 'mid' | 'high';

export interface DevicePerformanceProfile {
  engine: BrowserEngineKind;
  isMobile: boolean;
  isWebViewOrTwa: boolean;
  isLowMemory: boolean;
  cpuCores: number;
  deviceMemoryGb: number | null;
  nativeDpr: number;
  maxTextureSize: number;
  maxCapabilitiesAnisoHint: number;
  gpuRenderer: string;
  isSoftwareGl: boolean;
  tier: HardwareTier;
  tierLabel: string;
}

export interface AdaptiveRenderConfig {
  maxPixelRatio: number;
  minAdaptiveDpr: number;
  shadowMapSize: number;
  enableProjectedShadows: boolean;
  maxAnisotropyCap: number;
  maxTrafficCount: number;
  particleDensityScale: number;
  sunQuality: number;
  enableAtmosphericParticles: boolean;
  enableContactShadows: boolean;
  roadBumpScale: number;
  toneMappingExposure: number;
  cullScale: number;
}

let cachedProfile: DevicePerformanceProfile | null = null;

/**
 * Detecta hardware, GPU WebGL e engine de navegador uma única vez por sessão,
 * evitando alocar contextos WebGL repetidos ao trocar de mapa ou tela.
 */
export function detectDevicePerformanceProfile(): DevicePerformanceProfile {
  if (cachedProfile) return cachedProfile;

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    cachedProfile = {
      engine: 'chromium',
      isMobile: false,
      isWebViewOrTwa: false,
      isLowMemory: false,
      cpuCores: 4,
      deviceMemoryGb: 8,
      nativeDpr: 1,
      maxTextureSize: 4096,
      maxCapabilitiesAnisoHint: 8,
      gpuRenderer: 'unknown',
      isSoftwareGl: false,
      tier: 'high',
      tierLabel: 'Desktop Padrão',
    };
    return cachedProfile;
  }

  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isMobile = isAndroid || isIOS || isCoarsePointer || Math.min(window.innerWidth, window.innerHeight) <= 768;

  const isStandalonePwa =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone) ||
    (typeof document !== 'undefined' && document.referrer.startsWith('android-app://'));

  const isAndroidWebView = isAndroid && (/; wv\)/i.test(ua) || isStandalonePwa);
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
  const engine: BrowserEngineKind = isAndroidWebView
    ? 'android_webview'
    : isIOS && !/CriOS|FxiOS/i.test(ua)
    ? 'ios_webkit'
    : isFirefox
    ? 'firefox'
    : isSafari
    ? 'safari'
    : /Chrome|Chromium|Edg|OPR|CriOS|SamsungBrowser/i.test(ua)
    ? 'chromium'
    : 'other';

  const cpuCores = Math.max(2, Number(navigator.hardwareConcurrency) || 4);
  const rawMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const deviceMemoryGb = typeof rawMemory === 'number' && rawMemory > 0 ? rawMemory : null;
  const isLowMemory = deviceMemoryGb !== null && deviceMemoryGb <= 3;
  const nativeDpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));

  let gpuRenderer = 'unknown';
  let maxTextureSize = 4096;
  let maxCapabilitiesAnisoHint = isMobile ? 4 : 8;
  let isSoftwareGl = false;

  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2', {
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      }) ||
      probeCanvas.getContext('webgl', {
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      });

    if (!gl) {
      isSoftwareGl = true;
    } else {
      const texLimit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (typeof texLimit === 'number' && texLimit > 0) {
        maxTextureSize = texLimit;
      }
      const extAniso =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (extAniso) {
        const maxA = gl.getParameter(extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        if (typeof maxA === 'number' && maxA > 0) {
          maxCapabilitiesAnisoHint = maxA;
        }
      }
      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererVal = debugExt
        ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      gpuRenderer = String(rendererVal || 'unknown');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    // Segue com heurística de hardware se navegador bloquear probe
  }

  const weakMobileGpu = /Adreno\s*\(TM\)\s*(3\d\d|4\d\d|50\d|51\d|610)|Mali-(4\d\d|T\d\d\d|G31|G51|G52)|PowerVR\s*GE8/i.test(
    gpuRenderer,
  );
  const strongDesktopGpu = /RTX|GTX|RX\s*\d{3,4}|Radeon\s*RX|Apple\s*M[1-9]|Iris\s*Xe|Arc\s*A\d/i.test(
    gpuRenderer,
  );
  const strongMobileGpu = /Adreno\s*\(TM\)\s*(7\d\d|8\d\d|65\d|66\d)|Apple\s*GPU|Mali-G7(7|8|1\d)|Immortalis/i.test(
    gpuRenderer,
  );

  let tier: HardwareTier = 'mid';
  if (isSoftwareGl || isLowMemory || weakMobileGpu || (isMobile && cpuCores <= 4)) {
    tier = 'low';
  } else if (
    strongDesktopGpu ||
    strongMobileGpu ||
    (!isMobile && cpuCores >= 6 && (deviceMemoryGb === null || deviceMemoryGb >= 8)) ||
    (isMobile && cpuCores >= 8 && (deviceMemoryGb === null || deviceMemoryGb >= 6))
  ) {
    tier = 'high';
  }

  const engineLabel =
    engine === 'android_webview'
      ? 'Android App/WebView'
      : engine === 'ios_webkit'
      ? 'iOS WebKit'
      : engine === 'safari'
      ? 'Safari'
      : engine === 'firefox'
      ? 'Firefox'
      : 'Chromium';
  const tierLabel = `${isMobile ? 'Mobile' : 'PC'} • ${engineLabel} • Nível ${
    tier === 'high' ? 'Alto' : tier === 'mid' ? 'Médio' : 'Leve'
  }`;

  cachedProfile = {
    engine,
    isMobile,
    isWebViewOrTwa: isAndroidWebView || isStandalonePwa,
    isLowMemory,
    cpuCores,
    deviceMemoryGb,
    nativeDpr,
    maxTextureSize,
    maxCapabilitiesAnisoHint,
    gpuRenderer,
    isSoftwareGl,
    tier,
    tierLabel,
  };
  return cachedProfile;
}

/**
 * Escolhe o preset inicial ideal quando o jogador abre o jogo pela primeira vez.
 */
export function getSmartDefaultGraphicsPreset(
  profile: DevicePerformanceProfile = detectDevicePerformanceProfile(),
): GraphicsQualityPreset {
  if (profile.isSoftwareGl) return 'low';
  if (profile.isMobile) {
    if (profile.tier === 'low') return 'low';
    return 'medium';
  }
  if (profile.tier === 'high') return 'ultra';
  if (profile.tier === 'mid') return 'high';
  return 'medium';
}

/**
 * Resolve parâmetros de renderização calibrados por navegador e hardware,
 * mantendo o modo ULTRA bonito e jogável até em celulares intermediários ou Safari/Firefox.
 */
export function resolveAdaptiveRenderConfig(
  preset: GraphicsQualityPreset,
  renderDistance: RenderDistanceTier,
  profile: DevicePerformanceProfile = detectDevicePerformanceProfile(),
): AdaptiveRenderConfig {
  if (profile.isSoftwareGl) {
    return {
      maxPixelRatio: 1,
      minAdaptiveDpr: 0.75,
      shadowMapSize: 512,
      enableProjectedShadows: false,
      maxAnisotropyCap: 1,
      maxTrafficCount: 2,
      particleDensityScale: 0.35,
      sunQuality: 0.3,
      enableAtmosphericParticles: false,
      enableContactShadows: false,
      roadBumpScale: 0,
      toneMappingExposure: 1.04,
      cullScale: 0.65,
    };
  }

  const dpr = profile.nativeDpr;
  const isFirefoxDesktop = !profile.isMobile && profile.engine === 'firefox';
  const isMobileWebKitOrWebView =
    profile.isMobile ||
    profile.engine === 'safari' ||
    profile.engine === 'ios_webkit' ||
    isFirefoxDesktop;

  let maxDprCap =
    preset === 'low' ? 1.0 : preset === 'medium' ? 1.22 : preset === 'high' ? 1.48 : 1.75;

  if (profile.isMobile) {
    // Telas de celular (CSS ~390x844) têm bem menos área lógica que PC 1080p: usar 1.12–2.0x DPR
    // entrega nitidez HD real na tela AMOLED/Retina com MENOS pixels totais que um monitor 720p/1080p!
    maxDprCap =
      profile.tier === 'high'
        ? preset === 'ultra'
          ? 2.0
          : preset === 'high'
          ? 1.75
          : preset === 'medium'
          ? 1.5
          : 1.28
        : profile.tier === 'mid'
        ? preset === 'ultra'
          ? 1.85
          : preset === 'high'
          ? 1.62
          : preset === 'medium'
          ? 1.42
          : 1.2
        : preset === 'ultra'
        ? 1.6
        : preset === 'high'
        ? 1.42
        : preset === 'medium'
        ? 1.28
        : 1.12;
  } else if (profile.engine === 'firefox') {
    // No Firefox Desktop, WebRender + ANGLE MSAA tem custo extra por pixel: calibra DPR para 60 FPS estável
    maxDprCap = Math.min(
      maxDprCap,
      preset === 'ultra' ? 1.35 : preset === 'high' ? 1.25 : preset === 'medium' ? 1.12 : 1.0,
    );
  } else if (profile.engine === 'safari') {
    maxDprCap = Math.min(maxDprCap, preset === 'ultra' ? 1.65 : 1.4);
  }

  const maxPixelRatio = Math.max(profile.isMobile && dpr >= 1.5 ? 1.12 : 0.85, Math.min(dpr, maxDprCap));
  const minAdaptiveDpr = profile.isMobile
    ? preset === 'low' || profile.tier === 'low'
      ? 0.7
      : 0.85
    : 0.86;

  const enableProjectedShadows = profile.isMobile
    ? preset === 'ultra' || (preset === 'high' && profile.tier === 'high')
    : preset !== 'low';
  const shadowMapSize =
    preset === 'low'
      ? 512
      : profile.isMobile
      ? preset === 'ultra'
        ? 768
        : 512
      : preset === 'ultra'
      ? profile.tier === 'low' || isFirefoxDesktop
        ? 1024
        : 1536
      : 1024;

  const rawAniso = profile.isMobile
    ? preset === 'high' || preset === 'ultra'
      ? 4
      : 2
    : preset === 'low'
    ? 1
    : preset === 'medium'
    ? 2
    : preset === 'high'
    ? 4
    : isMobileWebKitOrWebView
    ? 4
    : 8;
  const maxAnisotropyCap = Math.max(1, Math.min(profile.maxCapabilitiesAnisoHint, rawAniso));

  const maxTrafficCount =
    preset === 'low'
      ? 2
      : preset === 'medium'
      ? profile.isMobile
        ? 2
        : 3
      : profile.isMobile && profile.tier !== 'high'
      ? 3
      : 4;

  const particleDensityScale =
    preset === 'low'
      ? 0.4
      : preset === 'medium'
      ? profile.isMobile
        ? 0.55
        : 0.72
      : preset === 'high'
      ? profile.isMobile
        ? 0.75
        : 1.0
      : profile.isMobile && profile.tier !== 'high'
      ? 0.82
      : 1.0;

  const sunQuality = preset === 'low' ? 0.35 : preset === 'medium' ? 0.65 : preset === 'high' ? 0.9 : 1.12;
  const enableAtmosphericParticles =
    preset === 'high' || preset === 'ultra' || (!profile.isMobile && profile.tier !== 'low' && preset !== 'low');
  const enableContactShadows = preset !== 'low' || profile.isMobile;
  const roadBumpScale = profile.isMobile
    ? preset === 'ultra'
      ? 0.042
      : preset === 'high'
      ? 0.024
      : 0
    : preset === 'low'
    ? 0
    : preset === 'medium'
    ? 0.032
    : preset === 'high'
    ? 0.052
    : 0.072;
  const toneMappingExposure =
    preset === 'low' ? 1.04 : preset === 'medium' ? 1.06 : preset === 'high' ? 1.08 : 1.1;

  const distFactor = renderDistance === 'low' ? 0.72 : renderDistance === 'medium' ? 0.9 : 1.08;
  const presetDistFactor =
    preset === 'low'
      ? 0.84
      : preset === 'ultra'
      ? profile.isMobile && profile.tier === 'low'
        ? 0.95
        : 1.08
      : 1.0;

  return {
    maxPixelRatio,
    minAdaptiveDpr,
    shadowMapSize,
    enableProjectedShadows,
    maxAnisotropyCap,
    maxTrafficCount,
    particleDensityScale,
    sunQuality,
    enableAtmosphericParticles,
    enableContactShadows,
    roadBumpScale,
    toneMappingExposure,
    cullScale: distFactor * presetDistFactor,
  };
}

/**
 * Agenda tarefas não-críticas (ex: aquecimento de cache/miniaturas) nos intervalos ociosos da CPU,
 * compatível com Safari/WebKit e Android WebView.
 */
export function scheduleIdleTask(task: () => void, timeoutMs = 450): () => void {
  if (typeof window === 'undefined') return () => {};
  const ric = (
    window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    }
  ).requestIdleCallback;

  if (typeof ric === 'function') {
    const id = ric(() => task(), { timeout: timeoutMs });
    return () => {
      (
        window as unknown as { cancelIdleCallback?: (id: number) => void }
      ).cancelIdleCallback?.(id);
    };
  }

  const tid = window.setTimeout(task, Math.min(180, timeoutMs));
  return () => window.clearTimeout(tid);
}

/**
 * Registra o Service Worker em builds de produção (Web + Play Store TWA)
 * mantendo o Dev Server / HMR 100% livre durante o desenvolvimento.
 */
export function registerProductionServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const isDevHost =
    window.location.port === '3000' ||
    window.location.port === '5173' ||
    window.location.hostname === 'localhost' && window.location.port !== '';

  if (isDevHost || !(import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD) {
    return;
  }

  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignora falha silenciosa em WebViews sem SW habilitado
      });
    },
    { once: true },
  );
}
