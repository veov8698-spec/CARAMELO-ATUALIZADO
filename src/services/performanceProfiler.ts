import Stats from 'stats-gl';
import type * as THREE from 'three';

export interface PerformanceFrameMetrics {
  frameMs: number;
  cpuTotalMs: number;
  cpuRenderMs: number;
  cpuLodCullMs: number;
  cpuHudMs: number;
  drawCalls: number;
  triangles: number;
  lines: number;
  points: number;
  geometries: number;
  textures: number;
  programs: number;
  pixelRatio: number;
  canvasWidth: number;
  canvasHeight: number;
  shadowMapEnabled: boolean;
  shadowMapSize: number;
  graphicsPreset: string;
  renderDistance: string;
  fpsLimit: number;
  phase: string;
  playMode: string;
  mapId: string;
  deviceTier: string;
}

export interface PerformanceTelemetrySnapshot {
  fps: number;
  avgFps: number;
  low1PercentFps: number;
  p95FrameMs: number;
  avgFrameMs: number;
  avgCpuTotalMs: number;
  avgCpuRenderMs: number;
  avgCpuLodCullMs: number;
  avgCpuHudMs: number;
  gpuMs: number | null;
  drawCalls: number;
  triangles: number;
  lines: number;
  points: number;
  geometries: number;
  textures: number;
  programs: number;
  pixelRatio: number;
  canvasWidth: number;
  canvasHeight: number;
  shadowMapEnabled: boolean;
  shadowMapSize: number;
  hudEmitsPerSec: number;
  appRendersPerSec: number;
  jsHeapUsedMB: number | null;
  sampleCount: number;
  graphicsPreset: string;
  renderDistance: string;
  fpsLimit: number;
  phase: string;
  playMode: string;
  mapId: string;
  deviceTier: string;
  overlayVisible: boolean;
}

export function computePercentilesAndRates(
  frameMsSamples: readonly number[],
  cpuTotalSamples: readonly number[],
  cpuRenderSamples: readonly number[],
  cpuLodSamples: readonly number[],
  cpuHudSamples: readonly number[],
): {
  avgFps: number;
  low1PercentFps: number;
  p95FrameMs: number;
  avgFrameMs: number;
  avgCpuTotalMs: number;
  avgCpuRenderMs: number;
  avgCpuLodCullMs: number;
  avgCpuHudMs: number;
} {
  const n = frameMsSamples.length;
  if (n === 0) {
    return {
      avgFps: 0,
      low1PercentFps: 0,
      p95FrameMs: 0,
      avgFrameMs: 0,
      avgCpuTotalMs: 0,
      avgCpuRenderMs: 0,
      avgCpuLodCullMs: 0,
      avgCpuHudMs: 0,
    };
  }

  let sumFrame = 0;
  let sumCpu = 0;
  let sumRender = 0;
  let sumLod = 0;
  let sumHud = 0;

  for (let i = 0; i < n; i++) {
    sumFrame += frameMsSamples[i];
    sumCpu += cpuTotalSamples[i] ?? 0;
    sumRender += cpuRenderSamples[i] ?? 0;
    sumLod += cpuLodSamples[i] ?? 0;
    sumHud += cpuHudSamples[i] ?? 0;
  }

  const avgFrameMs = sumFrame / n;
  const sorted = [...frameMsSamples].sort((a, b) => a - b);
  const p95Idx = Math.min(n - 1, Math.max(0, Math.floor((n - 1) * 0.95)));
  const low1Count = Math.max(1, Math.ceil(n * 0.02));
  let worstSum = 0;
  for (let i = n - low1Count; i < n; i++) {
    worstSum += sorted[i];
  }
  const worstAvgMs = worstSum / low1Count;

  const avgFps = avgFrameMs > 0.05 ? Math.round((1000 / avgFrameMs) * 10) / 10 : 0;
  const low1PercentFps = worstAvgMs > 0.05 ? Math.round((1000 / worstAvgMs) * 10) / 10 : 0;

  return {
    avgFps,
    low1PercentFps,
    p95FrameMs: Math.round(sorted[p95Idx] * 100) / 100,
    avgFrameMs: Math.round(avgFrameMs * 100) / 100,
    avgCpuTotalMs: Math.round((sumCpu / n) * 100) / 100,
    avgCpuRenderMs: Math.round((sumRender / n) * 100) / 100,
    avgCpuLodCullMs: Math.round((sumLod / n) * 100) / 100,
    avgCpuHudMs: Math.round((sumHud / n) * 100) / 100,
  };
}

const RING_SIZE = 120;

class PerformanceTelemetryController {
  private readonly frameRing = new Float64Array(RING_SIZE);
  private readonly cpuTotalRing = new Float64Array(RING_SIZE);
  private readonly cpuRenderRing = new Float64Array(RING_SIZE);
  private readonly cpuLodRing = new Float64Array(RING_SIZE);
  private readonly cpuHudRing = new Float64Array(RING_SIZE);
  private ringHead = 0;
  private ringCount = 0;

  private hudEmitTimestamps: number[] = [];
  private appRenderTimestamps: number[] = [];
  private latestSnapshot: PerformanceTelemetrySnapshot | null = null;
  private lastStats: PerformanceFrameMetrics = {
    frameMs: 16.67,
    cpuTotalMs: 0,
    cpuRenderMs: 0,
    cpuLodCullMs: 0,
    cpuHudMs: 0,
    drawCalls: 0,
    triangles: 0,
    lines: 0,
    points: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
    pixelRatio: 1,
    canvasWidth: 0,
    canvasHeight: 0,
    shadowMapEnabled: false,
    shadowMapSize: 0,
    graphicsPreset: 'high',
    renderDistance: 'medium',
    fpsLimit: 0,
    phase: 'title',
    playMode: 'caramelo',
    mapId: 'favela',
    deviceTier: 'high',
  };

  private statsGl: Stats | null = null;
  private statsRenderer: THREE.WebGLRenderer | null = null;
  private statsScene: THREE.Scene | null = null;
  private overlayHost: HTMLDivElement | null = null;
  private metricsLabelEl: HTMLDivElement | null = null;
  private overlayVisible = false;
  private lastDomRefreshMs = 0;
  private overlayListeners = new Set<(visible: boolean) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      // Contador visual de FPS/Stats-GL desativado por padrão (inclusive em links com ?perf=1)
      this.overlayVisible = false;
      try {
        window.localStorage.removeItem('caramelo_perf_overlay');
      } catch {
        // Ignore storage restrictions
      }

      (window as unknown as Record<string, unknown>).__CARAMELO_PERF__ = {
        getSnapshot: () => this.getSnapshot(),
        resetWindow: () => this.resetWindow(),
        setOverlayVisible: (v: boolean) => this.setOverlayVisible(v, false),
        getOverlayVisible: () => this.overlayVisible,
        inspectScene: () => this.inspectScene(),
        inspectGroupDetail: (prefix: string) => this.inspectGroupDetail(prefix),
        inspectPrograms: () => this.inspectPrograms(),
      };
    }
  }

  public isOverlayVisible(): boolean {
    return this.overlayVisible;
  }

  public subscribeOverlay(cb: (visible: boolean) => void): () => void {
    this.overlayListeners.add(cb);
    return () => {
      this.overlayListeners.delete(cb);
    };
  }

  public setOverlayVisible(visible: boolean, _persist = false): void {
    this.overlayVisible = visible;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem('caramelo_perf_overlay');
      } catch {}
    }
    this.syncOverlayDom();
    for (const cb of this.overlayListeners) {
      cb(visible);
    }
  }

  public attachRenderer(renderer: THREE.WebGLRenderer, scene?: THREE.Scene | null): void {
    this.statsRenderer = renderer;
    if (scene !== undefined) {
      this.statsScene = scene;
    }
    if (this.overlayVisible) {
      this.ensureStatsGlInitialized();
    }
    this.syncOverlayDom();
  }

  public attachScene(scene: THREE.Scene | null): void {
    this.statsScene = scene;
  }

  public detachRenderer(renderer: THREE.WebGLRenderer): void {
    if (this.statsRenderer !== renderer) return;
    this.statsRenderer = null;
    this.statsScene = null;
    if (this.statsGl) {
      try {
        this.statsGl.dispose();
      } catch {}
      this.statsGl = null;
    }
    if (this.overlayHost && this.overlayHost.parentNode) {
      this.overlayHost.parentNode.removeChild(this.overlayHost);
    }
    this.overlayHost = null;
    this.metricsLabelEl = null;
  }

  public inspectScene(): Record<string, unknown> | null {
    if (!this.statsScene) return null;
    const byTopNode = new Map<
      string,
      {
        name: string;
        meshes: number;
        skinned: number;
        instanced: number;
        lines: number;
        outlines: number;
        transparent: number;
        curved: number;
        tris: number;
      }
    >();
    const uniqueMats = new Set<string>();
    const uniqueGeos = new Set<string>();
    let hiddenRoots = 0;

    const addBucket = (key: string) => {
      let b = byTopNode.get(key);
      if (!b) {
        b = {
          name: key,
          meshes: 0,
          skinned: 0,
          instanced: 0,
          lines: 0,
          outlines: 0,
          transparent: 0,
          curved: 0,
          tris: 0,
        };
        byTopNode.set(key, b);
      }
      return b;
    };

    const walkVisible = (obj: THREE.Object3D, topLabel: string) => {
      if (!obj.visible) return;
      const anyObj = obj as unknown as {
        isMesh?: boolean;
        isSkinnedMesh?: boolean;
        isInstancedMesh?: boolean;
        isLineSegments?: boolean;
        isLine?: boolean;
        count?: number;
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if (anyObj.isMesh || anyObj.isLineSegments || anyObj.isLine) {
        const b = addBucket(topLabel);
        if (anyObj.isLineSegments || anyObj.isLine) {
          b.lines += 1;
        } else if (anyObj.isInstancedMesh) {
          b.instanced += 1;
        } else if (anyObj.isSkinnedMesh) {
          b.skinned += 1;
        } else {
          b.meshes += 1;
        }
        if (obj.userData?.isOutlineMesh || obj.name.includes('outline')) {
          b.outlines += 1;
        }
        const geo = anyObj.geometry;
        if (geo) {
          uniqueGeos.add(geo.uuid);
          const idxCount = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
          const mult = anyObj.isInstancedMesh ? Math.max(0, anyObj.count ?? 0) : 1;
          b.tris += Math.round((idxCount / 3) * mult);
        }
        const mats = Array.isArray(anyObj.material) ? anyObj.material : anyObj.material ? [anyObj.material] : [];
        for (const m of mats) {
          uniqueMats.add(m.uuid);
          if (m.transparent) b.transparent += 1;
          if (m.userData?.hasWorldCurvature) b.curved += 1;
        }
      }
      for (const ch of obj.children) {
        walkVisible(ch, topLabel);
      }
    };

    for (const rootChild of this.statsScene.children) {
      if (!rootChild.visible) {
        hiddenRoots++;
        continue;
      }
      const rawName = rootChild.name || rootChild.type || 'Unnamed';
      const label = rawName.replace(/_\d+$/, '_*').replace(/(left|right)_\d+/i, '$1_*');
      walkVisible(rootChild, label);
    }

    const sorted = Array.from(byTopNode.values()).sort(
      (a, b) => b.meshes + b.skinned + b.instanced + b.lines - (a.meshes + a.skinned + a.instanced + a.lines),
    );
    const rInfo = this.statsRenderer?.info;
    return {
      hiddenRootCount: hiddenRoots,
      visibleTopGroups: sorted.slice(0, 30),
      uniqueVisibleGeometries: uniqueGeos.size,
      uniqueVisibleMaterials: uniqueMats.size,
      programsCount: rInfo?.programs?.length ?? 0,
      renderCalls: rInfo?.render?.calls ?? 0,
      renderTriangles: rInfo?.render?.triangles ?? 0,
      renderLines: rInfo?.render?.lines ?? 0,
    };
  }

  private ensureStatsGlInitialized(): void {
    if (this.statsGl || !this.statsRenderer || typeof document === 'undefined') return;
    try {
      const host = document.createElement('div');
      host.id = 'caramelo-stats-gl-host';
      host.style.cssText =
        'position:fixed;top:8px;left:8px;z-index:99999;pointer-events:none;display:flex;flex-direction:column;gap:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;';

      const statsWrap = document.createElement('div');
      statsWrap.style.cssText =
        'position:relative;height:52px;min-width:270px;pointer-events:auto;';

      const stats = new Stats({
        trackGPU: true,
        trackCPT: false,
        trackHz: false,
        trackFPS: true,
        horizontal: true,
        minimal: false,
        logsPerSecond: 6,
        graphsPerSecond: 20,
      });
      stats.dom.style.position = 'relative';
      stats.dom.style.display = 'flex';
      stats.dom.style.pointerEvents = 'auto';
      stats.init(this.statsRenderer);
      statsWrap.appendChild(stats.dom);

      const label = document.createElement('div');
      label.style.cssText =
        'background:rgba(10,14,24,0.92);color:#e2e8f0;border:1px solid rgba(251,191,36,0.5);border-radius:8px;padding:6px 9px;font-size:10.5px;line-height:1.38;white-space:pre;';

      host.appendChild(statsWrap);
      host.appendChild(label);
      document.body.appendChild(host);

      this.statsGl = stats;
      this.overlayHost = host;
      this.metricsLabelEl = label;
    } catch {
      this.statsGl = null;
    }
  }

  private syncOverlayDom(): void {
    if (this.overlayVisible) {
      this.ensureStatsGlInitialized();
      if (this.overlayHost) {
        this.overlayHost.style.display = 'flex';
      }
    } else if (this.overlayHost) {
      this.overlayHost.style.display = 'none';
    }
  }

  public beginRenderPass(): void {
    // stats-gl's init(renderer) already patches renderer.render() to bracket begin()/end() automatically.
  }

  public endRenderPass(): void {
    if (this.overlayVisible && this.statsGl) {
      this.statsGl.update();
    }
  }

  public recordHudEmit(nowMs = performance.now()): void {
    this.hudEmitTimestamps.push(nowMs);
    if (this.hudEmitTimestamps.length > 180) {
      this.hudEmitTimestamps.splice(0, this.hudEmitTimestamps.length - 180);
    }
  }

  public recordReactAppRender(nowMs = performance.now()): void {
    this.appRenderTimestamps.push(nowMs);
    if (this.appRenderTimestamps.length > 180) {
      this.appRenderTimestamps.splice(0, this.appRenderTimestamps.length - 180);
    }
  }

  public resetWindow(): void {
    this.ringHead = 0;
    this.ringCount = 0;
    this.hudEmitTimestamps.length = 0;
    this.appRenderTimestamps.length = 0;
    this.latestSnapshot = null;
  }

  public recordFrame(metrics: PerformanceFrameMetrics, nowMs = performance.now()): void {
    const clampedFrameMs = Math.max(0.5, Math.min(250, metrics.frameMs));
    this.frameRing[this.ringHead] = clampedFrameMs;
    this.cpuTotalRing[this.ringHead] = Math.max(0, metrics.cpuTotalMs);
    this.cpuRenderRing[this.ringHead] = Math.max(0, metrics.cpuRenderMs);
    this.cpuLodRing[this.ringHead] = Math.max(0, metrics.cpuLodCullMs);
    this.cpuHudRing[this.ringHead] = Math.max(0, metrics.cpuHudMs);
    this.ringHead = (this.ringHead + 1) % RING_SIZE;
    if (this.ringCount < RING_SIZE) {
      this.ringCount++;
    }
    this.lastStats = metrics;
    this.latestSnapshot = null;

    if (this.overlayVisible && this.metricsLabelEl && nowMs - this.lastDomRefreshMs >= 180) {
      this.lastDomRefreshMs = nowMs;
      const snap = this.getSnapshot(nowMs);
      const gpuPart = snap.gpuMs !== null ? ` | GPU ${snap.gpuMs.toFixed(1)}ms` : '';
      const heapPart = snap.jsHeapUsedMB !== null ? ` | Heap ${snap.jsHeapUsedMB}MB` : '';
      this.metricsLabelEl.textContent =
        `FPS ${snap.avgFps.toFixed(0)} (1% low ${snap.low1PercentFps.toFixed(0)}) | ` +
        `Frame ${snap.avgFrameMs.toFixed(1)}ms | CPU ${snap.avgCpuTotalMs.toFixed(1)}ms ` +
        `(Render ${snap.avgCpuRenderMs.toFixed(1)} | LOD ${snap.avgCpuLodCullMs.toFixed(1)})${gpuPart}\n` +
        `Calls ${snap.drawCalls} | Tris ${(snap.triangles / 1000).toFixed(1)}k | Lines ${snap.lines} | ` +
        `Geo ${snap.geometries} Tex ${snap.textures} Prog ${snap.programs}\n` +
        `Preset ${snap.graphicsPreset.toUpperCase()} (${snap.renderDistance}) | DPR ${snap.pixelRatio.toFixed(2)} ` +
        `(${snap.canvasWidth}x${snap.canvasHeight}) | HUD ${snap.hudEmitsPerSec}/s React ${snap.appRendersPerSec}/s${heapPart}`;
    }
  }

  private countRecentPerSec(timestamps: number[], nowMs: number): number {
    const cutoff = nowMs - 1000;
    let firstValid = 0;
    while (firstValid < timestamps.length && timestamps[firstValid] < cutoff) {
      firstValid++;
    }
    if (firstValid > 0) {
      timestamps.splice(0, firstValid);
    }
    return timestamps.length;
  }

  public getSnapshot(nowMs = performance.now()): PerformanceTelemetrySnapshot {
    if (this.latestSnapshot && nowMs - this.lastDomRefreshMs < 40) {
      return this.latestSnapshot;
    }

    const n = this.ringCount;
    const frameArr: number[] = new Array(n);
    const cpuArr: number[] = new Array(n);
    const renderArr: number[] = new Array(n);
    const lodArr: number[] = new Array(n);
    const hudArr: number[] = new Array(n);
    const startIdx = n < RING_SIZE ? 0 : this.ringHead;
    for (let i = 0; i < n; i++) {
      const idx = (startIdx + i) % RING_SIZE;
      frameArr[i] = this.frameRing[idx];
      cpuArr[i] = this.cpuTotalRing[idx];
      renderArr[i] = this.cpuRenderRing[idx];
      lodArr[i] = this.cpuLodRing[idx];
      hudArr[i] = this.cpuHudRing[idx];
    }

    const summary = computePercentilesAndRates(frameArr, cpuArr, renderArr, lodArr, hudArr);
    const m = this.lastStats;
    const instantFps = m.frameMs > 0.05 ? Math.round((1000 / m.frameMs) * 10) / 10 : 0;

    let gpuMs: number | null = null;
    if (this.statsGl && this.statsGl.averageGpu?.logs?.length) {
      const logs = this.statsGl.averageGpu.logs;
      const latestGpu = logs[logs.length - 1];
      if (typeof latestGpu === 'number' && Number.isFinite(latestGpu)) {
        gpuMs = Math.round(latestGpu * 100) / 100;
      }
    }

    let jsHeapUsedMB: number | null = null;
    if (typeof performance !== 'undefined') {
      const mem = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory;
      if (mem && typeof mem.usedJSHeapSize === 'number') {
        jsHeapUsedMB = Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
      }
    }

    const snap: PerformanceTelemetrySnapshot = {
      fps: instantFps,
      avgFps: summary.avgFps,
      low1PercentFps: summary.low1PercentFps,
      p95FrameMs: summary.p95FrameMs,
      avgFrameMs: summary.avgFrameMs,
      avgCpuTotalMs: summary.avgCpuTotalMs,
      avgCpuRenderMs: summary.avgCpuRenderMs,
      avgCpuLodCullMs: summary.avgCpuLodCullMs,
      avgCpuHudMs: summary.avgCpuHudMs,
      gpuMs,
      drawCalls: m.drawCalls,
      triangles: m.triangles,
      lines: m.lines,
      points: m.points,
      geometries: m.geometries,
      textures: m.textures,
      programs: m.programs,
      pixelRatio: m.pixelRatio,
      canvasWidth: m.canvasWidth,
      canvasHeight: m.canvasHeight,
      shadowMapEnabled: m.shadowMapEnabled,
      shadowMapSize: m.shadowMapSize,
      hudEmitsPerSec: this.countRecentPerSec(this.hudEmitTimestamps, nowMs),
      appRendersPerSec: this.countRecentPerSec(this.appRenderTimestamps, nowMs),
      jsHeapUsedMB,
      sampleCount: n,
      graphicsPreset: m.graphicsPreset,
      renderDistance: m.renderDistance,
      fpsLimit: m.fpsLimit,
      phase: m.phase,
      playMode: m.playMode,
      mapId: m.mapId,
      deviceTier: m.deviceTier,
      overlayVisible: this.overlayVisible,
    };

    this.latestSnapshot = snap;
    return snap;
  }

  public inspectPrograms(): Record<string, unknown> {
    const progs = (this.statsRenderer?.info as unknown as { programs?: Array<{ name?: string; usedTimes?: number; cacheKey?: string }> })?.programs || [];
    const byName = new Map<string, { count: number; totalUses: number }>();
    for (const pr of progs) {
      const k = `${pr.name || 'unknown'}`;
      const cur = byName.get(k) || { count: 0, totalUses: 0 };
      cur.count += 1;
      cur.totalUses += pr.usedTimes ?? 0;
      byName.set(k, cur);
    }
    return {
      total: progs.length,
      byName: Array.from(byName.entries()),
      sampleKeys: progs.slice(0, 25).map((pr) => ({ name: pr.name, uses: pr.usedTimes, key: (pr.cacheKey || '').slice(0, 140) })),
    };
  }

  public inspectGroupDetail(prefix: string): Record<string, unknown> | null {
    if (!this.statsScene) return null;
    const target = this.statsScene.children.find((c) => c.visible && (c.name || '').startsWith(prefix));
    if (!target) return null;
    const rows: Array<Record<string, unknown>> = [];
    let totalTris = 0;
    target.traverseVisible((o) => {
      if (o === target) return;
      const anyO = o as unknown as {
        isMesh?: boolean;
        isInstancedMesh?: boolean;
        isSkinnedMesh?: boolean;
        isLineSegments?: boolean;
        isLine?: boolean;
        count?: number;
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      if (!(anyO.isMesh || anyO.isLineSegments || anyO.isLine)) return;
      const m = Array.isArray(anyO.material) ? anyO.material[0] : anyO.material;
      const ud = m?.userData || {};
      const geo = anyO.geometry;
      const idx = geo?.index ? geo.index.count : geo?.attributes?.position?.count ?? 0;
      const mult = anyO.isInstancedMesh ? Math.max(0, anyO.count ?? 0) : 1;
      const tris = Math.round((idx / 3) * mult);
      totalTris += tris;
      const std = m as THREE.MeshStandardMaterial | undefined;
      rows.push({
        name: o.name || o.parent?.name || '',
        kind: anyO.isInstancedMesh ? 'Inst' : anyO.isSkinnedMesh ? 'Skin' : anyO.isLineSegments ? 'Line' : 'Mesh',
        tris,
        lodBucket: o.userData?.mergedLodBucket ?? null,
        matType: m?.type ?? null,
        hasMap: Boolean(std?.map),
        vc: Boolean(m?.vertexColors),
        r: typeof std?.roughness === 'number' ? Number(std.roughness.toFixed(2)) : null,
        met: typeof std?.metalness === 'number' ? Number(std.metalness.toFixed(2)) : null,
        trans: Boolean(m?.transparent),
        pureWc: Boolean(ud.isStandardWorldCurvatureOnly),
        wc: Boolean(ud.hasWorldCurvature),
        fade: Boolean(ud.isHouseFadeableMat || ud.isFavelaFadeMat),
        fog: Boolean(ud.horizonDepthFog),
        col: std?.color ? std.color.getHexString() : null,
        matId: m?.uuid?.slice(0, 6) ?? null,
      });
    });
    rows.sort((a, b) => Number(b.tris) - Number(a.tris));
    return {
      name: target.name,
      drawCount: rows.length,
      totalTris,
      topRows: rows.slice(0, 45),
    };
  }
}

export const performanceTelemetry = new PerformanceTelemetryController();
