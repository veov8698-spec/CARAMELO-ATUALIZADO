import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowUpDown, Award, CheckCircle2, Crown, Lock, Maximize2, RotateCw, X, ZoomIn } from 'lucide-react';
import {
  TROPHIES_CATALOG,
  TROPHY_MATERIAL_META,
  hasHardcoreChampionTrophy,
  type TrophyCategory,
  type TrophyDefinition,
  type TrophyId,
  type UnlockedTrophiesStore,
} from '../../game/trophiesCatalog';
import { buildCartoon3DTrophy, type Built3DTrophy } from '../../game/trophy3dBuilder';
import { createTrophyStudioContext } from './trophy3dStudio';
import { TrophyArtwork } from './TrophyArtwork';
import { getLocalizedTrophy, getTrophyCategoryLabel, useI18n } from '../../i18n';

export interface TrophiesModalProps {
  open: boolean;
  store: UnlockedTrophiesStore;
  onClose: () => void;
  onPlayClickSound?: () => void;
}

type CategoryTab = 'all' | TrophyCategory;
type SortMode = 'category' | 'material';

interface CardInteraction {
  hovered: boolean;
  dragging: boolean;
  pendingTouchDrag: boolean;
  startPointerX: number;
  startPointerY: number;
  dragYawOffset: number;
  dragPitchOffset: number;
  lastPointerX: number;
  lastPointerY: number;
}

const DEFAULT_INTERACTION = (): CardInteraction => ({
  hovered: false,
  dragging: false,
  pendingTouchDrag: false,
  startPointerX: 0,
  startPointerY: 0,
  dragYawOffset: 0,
  dragPitchOffset: 0,
  lastPointerX: 0,
  lastPointerY: 0,
});

const CATEGORY_LABELS: Record<TrophyCategory, string> = {
  hardcore: 'Hardcore',
  moto: 'Motoboy',
  caramelo: 'Caramelo',
};

/**
 * Sala de Troféus 3D Cartoon + Texturas Realistas/Cartoon:
 * - Usa UM único WebGLRenderer offscreen compartilhado com blit 2D por cartão visível,
 *   garantindo zero estouro de contexto WebGL e 100% de travamento espacial na rolagem
 *   (nenhum troféu sai do lugar ao deslizar a lista no celular ou desktop).
 * - Cabeçalho e barra de filtros fixos acima da área isolada de rolagem.
 * - Badges nítidos de Material (Papelão -> Diamante) + Dificuldade (Fácil -> Hardcore).
 */
export const TrophiesModal: React.FC<TrophiesModalProps> = ({
  open,
  store,
  onClose,
  onPlayClickSound,
}) => {
  const { lang, pick, tr } = useI18n();
  const [tab, setTab] = useState<CategoryTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('category');
  const [webglFallback, setWebglFallback] = useState(false);
  const [zoomedTrophyId, setZoomedTrophyId] = useState<TrophyId | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1.85);

  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Map<TrophyId, HTMLDivElement>>(new Map());
  const canvasRefs = useRef<Map<TrophyId, HTMLCanvasElement>>(new Map());
  const ctx2dRefs = useRef<Map<TrophyId, CanvasRenderingContext2D | null>>(new Map());
  const interactRef = useRef<Map<TrophyId, CardInteraction>>(new Map());
  const zoomStageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomStageCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const zoomedTrophyIdRef = useRef<TrophyId | null>(null);
  const zoomScaleRef = useRef<number>(1.85);
  const zoomCamStateRef = useRef({
    yaw: 0,
    pitch: 0.04,
    dragging: false,
    lastX: 0,
    lastY: 0,
    entryBlend: 0,
    curCamDist: 4.15,
  });

  zoomedTrophyIdRef.current = zoomedTrophyId;
  zoomScaleRef.current = zoomScale;

  const unlockedSet = useMemo(() => new Set(store.unlockedIds), [store.unlockedIds]);
  const unlockedCount = unlockedSet.size;
  const isHardcoreChampion = hasHardcoreChampionTrophy(store);

  const categoryCounts = useMemo(() => {
    const counts = {
      all: TROPHIES_CATALOG.length,
      hardcore: TROPHIES_CATALOG.filter((t) => t.category === 'hardcore').length,
      moto: TROPHIES_CATALOG.filter((t) => t.category === 'moto').length,
      caramelo: TROPHIES_CATALOG.filter((t) => t.category === 'caramelo').length,
    };
    return counts;
  }, []);

  const items = useMemo<TrophyDefinition[]>(() => {
    const filtered =
      tab === 'all'
        ? [...TROPHIES_CATALOG]
        : TROPHIES_CATALOG.filter((item) => item.category === tab);

    if (sortMode === 'material') {
      return filtered.sort((a, b) => {
        const orderDiff =
          TROPHY_MATERIAL_META[a.material].order - TROPHY_MATERIAL_META[b.material].order;
        if (orderDiff !== 0) return orderDiff;
        return a.detailLevel - b.detailLevel;
      });
    }

    return filtered;
  }, [tab, sortMode]);

  const tabs: Array<{ id: CategoryTab; label: string }> = [
    { id: 'all', label: `${getTrophyCategoryLabel('all', lang)} (${categoryCounts.all})` },
    { id: 'caramelo', label: `${getTrophyCategoryLabel('caramelo', lang)} (${categoryCounts.caramelo})` },
    { id: 'moto', label: `${getTrophyCategoryLabel('moto', lang)} (${categoryCounts.moto})` },
    { id: 'hardcore', label: `${getTrophyCategoryLabel('hardcore', lang)} (${categoryCounts.hardcore})` },
  ];

  useEffect(() => {
    if (!open) {
      setZoomedTrophyId(null);
    }
  }, [open]);

  const openCinematicZoom = (id: TrophyId) => {
    onPlayClickSound?.();
    zoomStageCtxRef.current = null;
    zoomCamStateRef.current = {
      yaw: 0.0,
      pitch: 0.04,
      dragging: false,
      lastX: 0,
      lastY: 0,
      entryBlend: 0,
      curCamDist: 4.15,
    };
    setZoomScale(1.85);
    setZoomedTrophyId(id);
  };

  // Loop 3D único offscreen + blit direto no canvas embutido de cada cartão visível!
  useEffect(() => {
    if (!open) return;

    const modalEl = modalBoxRef.current;
    const viewportEl = scrollViewportRef.current;
    if (!modalEl || !viewportEl) return;

    const studio = createTrophyStudioContext({ maxDpr: 1.75 });
    if (!studio) {
      setWebglFallback(true);
      return;
    }

    setWebglFallback(false);
    const { renderer, scene, dispose } = studio;
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.set(0, 0.2, 4.15);
    camera.lookAt(0, 0.1, 0);

    const offscreenCanvas = renderer.domElement;

    // Constrói todos os 20 troféus 3D cartoon compartilhando Scene/Luzes/Environment
    const builtMap = new Map<TrophyId, Built3DTrophy>();
    const groupMap = new Map<TrophyId, THREE.Group>();

    for (const def of TROPHIES_CATALOG) {
      const unlocked = unlockedSet.has(def.id);
      const built = buildCartoon3DTrophy(def.id, unlocked);
      built.root.visible = false;
      scene.add(built.root);
      builtMap.set(def.id, built);
      groupMap.set(def.id, built.root);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let lastRenderAt = lastTime;
    let elapsed = 0;
    let lastOffscreenW = 0;
    let lastOffscreenH = 0;
    const isCoarseMobile =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const minFrameMs = isCoarseMobile ? 42 : 16;

    // Cacheia medidas dos cartões visíveis somente no scroll/resize, zerando reflows no loop de 60fps
    interface VisibleSlotRect {
      id: TrophyId;
      cssW: number;
      cssH: number;
    }
    let visibleSlots: VisibleSlotRect[] = [];
    const recomputeVisibleSlots = () => {
      const viewRect = viewportEl.getBoundingClientRect();
      if (viewRect.width <= 4 || viewRect.height <= 4) {
        visibleSlots = [];
        return;
      }
      const next: VisibleSlotRect[] = [];
      slotRefs.current.forEach((slotEl, id) => {
        const rect = slotEl.getBoundingClientRect();
        if (rect.width < 12 || rect.height < 12) return;
        if (
          rect.bottom < viewRect.top - 24 ||
          rect.top > viewRect.bottom + 24 ||
          rect.right < viewRect.left - 24 ||
          rect.left > viewRect.right + 24
        ) {
          return;
        }
        next.push({
          id,
          cssW: Math.max(1, Math.round(rect.width)),
          cssH: Math.max(1, Math.round(rect.height)),
        });
      });
      visibleSlots = next;
    };

    recomputeVisibleSlots();
    const onViewportScroll = () => recomputeVisibleSlots();
    viewportEl.addEventListener('scroll', onViewportScroll, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recomputeVisibleSlots) : null;
    ro?.observe(viewportEl);

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      if (minFrameMs > 0 && now - lastRenderAt < minFrameMs) {
        return;
      }
      lastRenderAt = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const renderDpr = renderer.getPixelRatio();
      const activeZoomId = zoomedTrophyIdRef.current;

      if (activeZoomId) {
        const zoomCanvas = zoomStageCanvasRef.current;
        const builtZoom = builtMap.get(activeZoomId);
        const grpZoom = groupMap.get(activeZoomId);
        if (zoomCanvas && builtZoom && grpZoom) {
          const zRect = zoomCanvas.getBoundingClientRect();
          if (zRect.width > 16 && zRect.height > 16) {
            const cssW = Math.max(1, Math.round(zRect.width));
            const cssH = Math.max(1, Math.round(zRect.height));
            const pxW = Math.max(1, Math.round(cssW * renderDpr));
            const pxH = Math.max(1, Math.round(cssH * renderDpr));

            if (cssW !== lastOffscreenW || cssH !== lastOffscreenH) {
              lastOffscreenW = cssW;
              lastOffscreenH = cssH;
              renderer.setSize(cssW, cssH, false);
            }
            if (zoomCanvas.width !== pxW || zoomCanvas.height !== pxH) {
              zoomCanvas.width = pxW;
              zoomCanvas.height = pxH;
              zoomStageCtxRef.current = zoomCanvas.getContext('2d');
            }

            const zState = zoomCamStateRef.current;
            zState.entryBlend = Math.min(1, zState.entryBlend + dt * 2.6);
            const targetDist = THREE.MathUtils.clamp(3.9 / Math.max(1.05, zoomScaleRef.current), 1.45, 3.6);
            zState.curCamDist = THREE.MathUtils.lerp(
              zState.curCamDist,
              targetDist,
              1 - Math.exp(-7.5 * dt),
            );

            const gentleFrontSway = zState.dragging ? 0 : Math.sin(elapsed * 0.95) * 0.14;
            grpZoom.visible = true;
            grpZoom.rotation.y = zState.yaw + gentleFrontSway;
            grpZoom.rotation.x = 0.05 + zState.pitch;
            grpZoom.position.y = Math.sin(elapsed * 1.9) * 0.035;
            builtZoom.update(dt, elapsed, true);

            const aspect = cssW / cssH;
            if (Math.abs(camera.aspect - aspect) > 0.005) {
              camera.aspect = aspect;
              camera.updateProjectionMatrix();
            }
            const zoomElev = THREE.MathUtils.lerp(0.32, 0.12, zState.entryBlend);
            camera.position.set(0, zoomElev, zState.curCamDist);
            camera.lookAt(0, 0.14, 0);

            renderer.clear(true, true, true);
            renderer.render(scene, camera);

            if (!zoomStageCtxRef.current) {
              zoomStageCtxRef.current = zoomCanvas.getContext('2d');
            }
            if (zoomStageCtxRef.current) {
              zoomStageCtxRef.current.clearRect(0, 0, pxW, pxH);
              zoomStageCtxRef.current.drawImage(offscreenCanvas, 0, 0, pxW, pxH);
            }
            grpZoom.visible = false;
            return;
          }
        }
      }

      if (visibleSlots.length === 0) {
        recomputeVisibleSlots();
      }

      for (const slot of visibleSlots) {
        const id = slot.id;
        const built = builtMap.get(id);
        const grp = groupMap.get(id);
        const cardCanvas = canvasRefs.current.get(id);
        if (!built || !grp || !cardCanvas) continue;

        const { cssW, cssH } = slot;
        const pxW = Math.max(1, Math.round(cssW * renderDpr));
        const pxH = Math.max(1, Math.round(cssH * renderDpr));

        if (cssW !== lastOffscreenW || cssH !== lastOffscreenH) {
          lastOffscreenW = cssW;
          lastOffscreenH = cssH;
          renderer.setSize(cssW, cssH, false);
        }

        if (cardCanvas.width !== pxW || cardCanvas.height !== pxH) {
          cardCanvas.width = pxW;
          cardCanvas.height = pxH;
        }

        let interaction = interactRef.current.get(id);
        if (!interaction) {
          interaction = DEFAULT_INTERACTION();
          interactRef.current.set(id, interaction);
        }

        if (!interaction.dragging) {
          const speed = interaction.hovered ? 2.15 : 0.92;
          interaction.dragYawOffset += dt * speed;
          interaction.dragPitchOffset *= Math.max(0, 1 - dt * 4.5);
        }

        grp.visible = true;
        grp.rotation.y = interaction.dragYawOffset;
        grp.rotation.x = 0.08 + interaction.dragPitchOffset + Math.sin(elapsed * 1.4) * 0.04;
        grp.position.y = Math.sin(elapsed * 2.1 + id.length) * 0.04;
        built.update(dt, elapsed, interaction.hovered);

        const aspect = cssW / cssH;
        if (Math.abs(camera.aspect - aspect) > 0.005) {
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
        }
        const camDist = aspect < 0.9 ? 4.45 : 4.05;
        camera.position.set(0, 0.2, camDist);
        camera.lookAt(0, 0.1, 0);

        renderer.clear(true, true, true);
        renderer.render(scene, camera);

        let ctx2d = ctx2dRefs.current.get(id);
        if (ctx2d === undefined) {
          ctx2d = cardCanvas.getContext('2d');
          ctx2dRefs.current.set(id, ctx2d);
        }
        if (ctx2d) {
          ctx2d.clearRect(0, 0, pxW, pxH);
          ctx2d.drawImage(offscreenCanvas, 0, 0, pxW, pxH);
        }

        grp.visible = false;
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      viewportEl.removeEventListener('scroll', onViewportScroll);
      ro?.disconnect();
      builtMap.forEach((b) => {
        scene.remove(b.root);
        b.dispose();
      });
      dispose();
    };
  }, [open, unlockedSet]);

  if (!open) return null;

  const setSlotRef = (id: TrophyId) => (el: HTMLDivElement | null) => {
    if (el) {
      slotRefs.current.set(id, el);
    } else {
      slotRefs.current.delete(id);
    }
  };

  const setCanvasRef = (id: TrophyId) => (el: HTMLCanvasElement | null) => {
    if (el) {
      canvasRefs.current.set(id, el);
    } else {
      canvasRefs.current.delete(id);
      ctx2dRefs.current.delete(id);
    }
  };

  const getInteraction = (id: TrophyId): CardInteraction => {
    let cur = interactRef.current.get(id);
    if (!cur) {
      cur = DEFAULT_INTERACTION();
      interactRef.current.set(id, cur);
    }
    return cur;
  };

  const progressPct = Math.round((unlockedCount / TROPHIES_CATALOG.length) * 100);

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Sala de Troféus 3D"
      onClick={() => {
        onPlayClickSound?.();
        onClose();
      }}
    >
      <div
        ref={modalBoxRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl h-[90dvh] max-h-[92dvh] flex flex-col rounded-3xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.88)] border-[3px] border-[#f59e0b]"
        style={{
          background: 'linear-gradient(180deg, #1b0f0a 0%, #24130b 55%, #120806 100%)',
        }}
      >
        {/* Cabeçalho Fixo (não acompanha a rolagem) */}
        <div
          className="relative z-20 shrink-0 flex items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-6 py-3 border-b border-amber-500/35"
          style={{
            background: 'linear-gradient(90deg, rgba(120,53,15,0.45) 0%, rgba(28,14,8,0.8) 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center border-2 border-amber-300/70 shadow-lg shrink-0"
              style={{ background: 'linear-gradient(135deg, #facc15 0%, #b45309 100%)' }}
            >
              {isHardcoreChampion ? (
                <Crown className="w-6 h-6 text-[#3b0704]" />
              ) : (
                <Award className="w-6 h-6 text-[#3b0704]" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-amber-100 leading-none">
                  {tr('SALA DE TROFÉUS')}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-amber-400/20 text-amber-200 border border-amber-400/45">
                  {unlockedCount}/{TROPHIES_CATALOG.length} ({progressPct}%)
                </span>
                {isHardcoreChampion && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-gradient-to-r from-amber-500 to-red-600 text-white border border-yellow-300/80 shadow">
                    {pick({ pt: 'Campeão Hardcore', en: 'Hardcore Champion', es: 'Campeón Hardcore', ja: 'ハードコア王者' })}
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-200/75 mt-1">
                {tr('Toque em um troféu para abrir o Zoom Cinematográfico na frente')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClickSound?.();
              onClose();
            }}
            aria-label="Fechar troféus"
            className="w-10 h-10 rounded-xl bg-red-600/90 hover:bg-red-500 text-white flex items-center justify-center border-2 border-red-300/70 shadow-lg transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Filtros + Ordenação de Material Fixa */}
        <div className="relative z-20 shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-6 py-2.5 bg-black/35 border-b border-amber-500/20">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onPlayClickSound?.();
                    setTab(item.id);
                    if (scrollViewportRef.current) {
                      scrollViewportRef.current.scrollTop = 0;
                    }
                  }}
                  className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[10.5px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer border whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#2b1003] border-yellow-200 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                      : 'bg-black/45 text-amber-100/75 border-amber-500/25 hover:bg-amber-950/60 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onPlayClickSound?.();
              setSortMode((prev) => (prev === 'category' ? 'material' : 'category'));
              if (scrollViewportRef.current) {
                scrollViewportRef.current.scrollTop = 0;
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider border border-cyan-400/35 bg-cyan-950/45 text-cyan-200 hover:bg-cyan-900/55 transition-colors cursor-pointer shrink-0"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>
              {sortMode === 'material'
                ? pick({ pt: 'Ordem: Papelão → Diamante', en: 'Order: Cardboard → Diamond', es: 'Orden: Cartón → Diamante', ja: '順：ダンボール→ダイヤ' })
                : pick({ pt: 'Ordem: Por Modo', en: 'Order: By Mode', es: 'Orden: Por Modo', ja: '順：モード別' })}
            </span>
          </button>
        </div>

        {/* Área de Rolagem Isolada e Contida (troféus renderizados dentro de cada cartão) */}
        <div
          ref={scrollViewportRef}
          data-trophies-scroll-region="true"
          className="relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 w-full min-w-0">
            {items.map((item) => {
              const unlocked = unlockedSet.has(item.id);
              const matMeta = TROPHY_MATERIAL_META[item.material];
              const isChamp = Boolean(item.isHardcoreChampion);
              const loc = getLocalizedTrophy(item, lang);

              return (
                <div
                  key={item.id}
                  data-trophy-card={item.id}
                  className={`group relative w-full min-w-0 rounded-2xl flex flex-col overflow-hidden border-2 transition-colors duration-200 ${
                    unlocked
                      ? isChamp
                        ? 'bg-gradient-to-b from-[#431507]/85 to-[#1c0b06]/95 border-amber-300 shadow-[0_0_24px_rgba(250,204,21,0.3)]'
                        : 'bg-gradient-to-b from-[#2b170e]/85 to-[#160c08]/95'
                      : 'bg-[#17181d]/88 border-zinc-700/80 opacity-95'
                  }`}
                  style={
                    unlocked && !isChamp
                      ? {
                          borderColor: matMeta.badgeBorder,
                          boxShadow: `0 10px 26px rgba(0,0,0,0.45), 0 0 18px ${matMeta.glowColor}`,
                        }
                      : undefined
                  }
                >
                  {/* Top Tags: Categoria + Material + Status com wrap seguro sem corte horizontal */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5 px-3 pt-2.5 pb-1 min-w-0">
                    <div className="flex items-center gap-1 flex-wrap min-w-0 flex-1">
                      <span
                        className="px-2 py-0.5 rounded-md text-[8.5px] sm:text-[9px] font-black uppercase tracking-wider border whitespace-nowrap"
                        style={{
                          background: unlocked ? matMeta.badgeBg : 'rgba(39,39,42,0.75)',
                          borderColor: unlocked ? matMeta.badgeBorder : '#52525b',
                          color: unlocked ? matMeta.badgeText : '#d4d4d8',
                        }}
                      >
                        {loc.materialLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[8.5px] sm:text-[9px] font-black uppercase tracking-wider bg-black/50 text-amber-100/85 border border-white/15 max-w-full truncate">
                        {loc.categoryLabel} • {loc.difficultyLabel}
                      </span>
                    </div>

                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8.5px] sm:text-[9px] font-black uppercase bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 shrink-0 whitespace-nowrap">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>{tr('Liberado')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[8.5px] sm:text-[9px] font-black uppercase bg-zinc-700/65 text-zinc-300 border border-zinc-500/50 shrink-0 whitespace-nowrap">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{tr('Bloqueado')}</span>
                      </span>
                    )}
                  </div>

                  {/* Palco 3D Interativo Embutido no Cartão */}
                  <div
                    ref={setSlotRef(item.id)}
                    onPointerEnter={() => {
                      getInteraction(item.id).hovered = true;
                    }}
                    onPointerLeave={() => {
                      const inter = getInteraction(item.id);
                      inter.hovered = false;
                      inter.dragging = false;
                      inter.pendingTouchDrag = false;
                    }}
                    onPointerDown={(e) => {
                      const inter = getInteraction(item.id);
                      inter.lastPointerX = e.clientX;
                      inter.lastPointerY = e.clientY;
                      inter.startPointerX = e.clientX;
                      inter.startPointerY = e.clientY;
                      if (e.pointerType === 'mouse') {
                        inter.dragging = true;
                        inter.pendingTouchDrag = false;
                        try {
                          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                        } catch {
                          // ignore
                        }
                      } else {
                        // Em telas touch, só trava rotação 3D se o gesto for claramente horizontal, liberando rolagem vertical fluida!
                        inter.dragging = false;
                        inter.pendingTouchDrag = true;
                      }
                    }}
                    onPointerMove={(e) => {
                      const inter = getInteraction(item.id);
                      if (inter.pendingTouchDrag && !inter.dragging) {
                        const adx = Math.abs(e.clientX - inter.startPointerX);
                        const ady = Math.abs(e.clientY - inter.startPointerY);
                        if (ady > 8 && ady > adx) {
                          inter.pendingTouchDrag = false;
                          return;
                        }
                        if (adx > 8 && adx > ady * 1.15) {
                          inter.dragging = true;
                          inter.pendingTouchDrag = false;
                          inter.lastPointerX = e.clientX;
                          inter.lastPointerY = e.clientY;
                        } else {
                          return;
                        }
                      }
                      if (!inter.dragging) return;
                      const dx = e.clientX - inter.lastPointerX;
                      const dy = e.clientY - inter.lastPointerY;
                      inter.lastPointerX = e.clientX;
                      inter.lastPointerY = e.clientY;
                      inter.dragYawOffset += dx * 0.018;
                      inter.dragPitchOffset = Math.max(
                        -0.38,
                        Math.min(0.38, inter.dragPitchOffset + dy * 0.008),
                      );
                    }}
                    onPointerUp={(e) => {
                      const inter = getInteraction(item.id);
                      const movedDist = Math.hypot(
                        e.clientX - inter.startPointerX,
                        e.clientY - inter.startPointerY,
                      );
                      inter.dragging = false;
                      inter.pendingTouchDrag = false;
                      try {
                        if ((e.currentTarget as HTMLDivElement).hasPointerCapture?.(e.pointerId)) {
                          (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        // ignore
                      }
                      if (movedDist < 7) {
                        openCinematicZoom(item.id);
                      }
                    }}
                    onPointerCancel={() => {
                      const inter = getInteraction(item.id);
                      inter.dragging = false;
                      inter.pendingTouchDrag = false;
                    }}
                    className="relative w-full h-36 sm:h-44 cursor-grab active:cursor-grabbing flex items-center justify-center overflow-hidden touch-pan-y"
                  >
                    <div
                      className="pointer-events-none absolute inset-x-10 bottom-3 top-4 rounded-full blur-2xl opacity-50 transition-opacity group-hover:opacity-85"
                      style={{
                        background: unlocked
                          ? `radial-gradient(circle, ${matMeta.glowColor} 0%, transparent 72%)`
                          : 'radial-gradient(circle, rgba(161,161,170,0.16) 0%, transparent 70%)',
                      }}
                    />

                    {!webglFallback && (
                      <canvas
                        ref={setCanvasRef(item.id)}
                        className="pointer-events-none relative z-10 block w-full h-full"
                      />
                    )}

                    <button
                      type="button"
                      data-trophy-zoom-btn={item.id}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        openCinematicZoom(item.id);
                      }}
                      className="absolute bottom-2 right-2 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/90 hover:bg-amber-400 text-[#2b1003] text-[9px] font-black uppercase tracking-wider border border-yellow-200/80 shadow-md cursor-pointer transition-transform active:scale-95"
                    >
                      <ZoomIn className="w-3 h-3" />
                      <span>Zoom</span>
                    </button>

                    {webglFallback && (
                      <TrophyArtwork
                        trophyId={item.id}
                        unlocked={unlocked}
                        className="w-24 h-24 relative z-10"
                      />
                    )}
                  </div>

                  {/* Título & Requisito embaixo do modelo */}
                  <div
                    onClick={() => openCinematicZoom(item.id)}
                    className="relative z-10 px-3.5 pb-3 pt-2 border-t border-white/10 bg-black/35 text-center mt-auto min-w-0 cursor-pointer hover:bg-white/5 transition-colors"
                  >
                    <h3
                      className={`text-sm font-black uppercase tracking-wide leading-tight break-words ${
                        unlocked ? 'text-amber-100' : 'text-zinc-200'
                      }`}
                    >
                      {loc.title}
                    </h3>
                    <p className="mt-1 text-[11px] font-semibold leading-snug text-amber-100/75 min-h-[2.1em] break-words">
                      {loc.requirement}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Overlay de Zoom Cinematográfico Frontal do Troféu */}
        {zoomedTrophyId && (() => {
          const zItem = TROPHIES_CATALOG.find((t) => t.id === zoomedTrophyId);
          if (!zItem) return null;
          const zUnlocked = unlockedSet.has(zItem.id);
          const zMatMeta = TROPHY_MATERIAL_META[zItem.material];
          const zLoc = getLocalizedTrophy(zItem, lang);
          return (
            <div
              data-testid="trophy-cinematic-zoom-modal"
              onClick={() => setZoomedTrophyId(null)}
              className="absolute inset-0 z-40 flex flex-col items-center justify-center p-3 sm:p-6 bg-black/88 backdrop-blur-lg"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-2xl rounded-3xl overflow-hidden border-[3px] border-amber-400 shadow-[0_24px_80px_rgba(0,0,0,0.95)] flex flex-col"
                style={{
                  background: 'radial-gradient(circle at 50% 35%, #3d1d0c 0%, #140905 72%, #070403 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-amber-500/30 bg-black/45">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Maximize2 className="w-4 h-4 text-amber-300" />
                    <span className="text-xs font-black uppercase tracking-wider text-amber-200">
                      {tr('ZOOM 3D FRONTAL')}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase border"
                      style={{
                        background: zUnlocked ? zMatMeta.badgeBg : 'rgba(39,39,42,0.85)',
                        borderColor: zUnlocked ? zMatMeta.badgeBorder : '#71717a',
                        color: zUnlocked ? zMatMeta.badgeText : '#e4e4e7',
                      }}
                    >
                      {zLoc.materialLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-white/10 text-amber-100">
                      {zLoc.categoryLabel} • {zLoc.difficultyLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="trophy-zoom-close"
                    onClick={() => {
                      onPlayClickSound?.();
                      setZoomedTrophyId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-black uppercase border border-red-300/70 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>{tr('Fechar')}</span>
                  </button>
                </div>

                {/* Palco Cinematográfico Central Frente ao Troféu */}
                <div
                  onPointerDown={(e) => {
                    zoomCamStateRef.current.dragging = true;
                    zoomCamStateRef.current.lastX = e.clientX;
                    zoomCamStateRef.current.lastY = e.clientY;
                    try {
                      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    } catch {}
                  }}
                  onPointerMove={(e) => {
                    if (!zoomCamStateRef.current.dragging) return;
                    const dx = e.clientX - zoomCamStateRef.current.lastX;
                    const dy = e.clientY - zoomCamStateRef.current.lastY;
                    zoomCamStateRef.current.lastX = e.clientX;
                    zoomCamStateRef.current.lastY = e.clientY;
                    zoomCamStateRef.current.yaw += dx * 0.015;
                    zoomCamStateRef.current.pitch = Math.max(
                      -0.42,
                      Math.min(0.42, zoomCamStateRef.current.pitch + dy * 0.009),
                    );
                  }}
                  onPointerUp={(e) => {
                    zoomCamStateRef.current.dragging = false;
                    try {
                      if ((e.currentTarget as HTMLDivElement).hasPointerCapture?.(e.pointerId)) {
                        (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                      }
                    } catch {}
                  }}
                  onPointerCancel={() => {
                    zoomCamStateRef.current.dragging = false;
                  }}
                  className="relative w-full h-64 sm:h-80 flex items-center justify-center cursor-grab active:cursor-grabbing overflow-hidden touch-none"
                >
                  <div
                    className="pointer-events-none absolute inset-x-16 top-6 bottom-6 rounded-full blur-3xl opacity-75"
                    style={{
                      background: zUnlocked
                        ? `radial-gradient(circle, ${zMatMeta.glowColor} 0%, transparent 72%)`
                        : 'radial-gradient(circle, rgba(161,161,170,0.22) 0%, transparent 72%)',
                    }}
                  />
                  {!webglFallback ? (
                    <canvas
                      ref={zoomStageCanvasRef}
                      data-testid="trophy-zoom-canvas"
                      className="relative z-10 block w-full h-full pointer-events-none"
                    />
                  ) : (
                    <TrophyArtwork
                      trophyId={zItem.id}
                      unlocked={zUnlocked}
                      className="w-40 h-40 relative z-10"
                    />
                  )}
                </div>

                {/* Controles de Zoom + Detalhes do Troféu */}
                <div className="px-4 py-3.5 bg-black/60 border-t border-amber-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 flex-1 min-w-[180px] text-[11px] font-black text-amber-200">
                      <ZoomIn className="w-4 h-4 text-amber-400 shrink-0" />
                      <input
                        type="range"
                        data-testid="trophy-zoom-slider"
                        min={1.25}
                        max={2.6}
                        step={0.05}
                        value={zoomScale}
                        onChange={(e) => setZoomScale(Number(e.target.value))}
                        className="flex-1 accent-amber-400 cursor-pointer"
                      />
                      <span className="tabular-nums w-10 text-right">{zoomScale.toFixed(1)}x</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        onPlayClickSound?.();
                        zoomCamStateRef.current.yaw = 0;
                        zoomCamStateRef.current.pitch = 0.04;
                        setZoomScale(1.85);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 text-[10px] font-black uppercase border border-amber-400/50 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{tr('Centralizar Frente')}</span>
                    </button>
                  </div>

                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-black uppercase text-amber-100">
                        {zLoc.title}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          zUnlocked
                            ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/60'
                            : 'bg-zinc-700/80 text-zinc-300 border border-zinc-500/60'
                        }`}
                      >
                        {zUnlocked ? tr('Liberado') : tr('Bloqueado')}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-amber-100/80 mt-1">
                      {zLoc.requirement}
                    </p>
                    <p className="text-[10px] font-bold text-amber-300/65 mt-1">
                      {tr('Arraste para girar • Ajuste o zoom cinematográfico')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
