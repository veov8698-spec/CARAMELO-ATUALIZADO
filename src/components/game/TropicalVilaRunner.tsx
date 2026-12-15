import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Coins,
  Shield,
  Trophy,
  Play,
  Pause,
  RotateCcw,
  Home,
  Megaphone,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Award,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Sun,
  Sunset,
  Moon,
  MoveHorizontal,
  Gamepad2,
  Check,
  Lock,
  Flame,
  Zap,
  Images,
  Bell,
  BellOff,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  RunnerCanvas,
  type GameDifficulty,
  type GamePhase,
  type HudSnapshot,
  type MapId,
} from '../RunnerCanvas';
import { TrophiesModal } from './TrophiesModal';
import { TrophyArtwork } from './TrophyArtwork';
import { Trophy3DMenuCanvas } from './Trophy3DMenuCanvas';
import { ControlSchemeModal } from './ControlSchemeModal';
import {
  resolveBackNavigationAction,
  shouldArmHistoryBackGuard,
  willRetainBackGuardAfterAction,
  type BackNavigationAction,
  type BackNavigationSnapshot,
} from '../../game/backNavigation';
import { DragTutorialOverlay } from './DragTutorialOverlay';
import {
  hasChosenControlScheme,
  hasSeenDragTutorial,
  loadControlScheme,
  markDragTutorialSeen,
  saveControlScheme,
  type GameplayControlScheme,
} from '../../game/controlScheme';
import {
  evaluateMatchTrophies,
  hasHardcoreChampionTrophy,
  loadUnlockedTrophies,
  saveUnlockedTrophies,
  TROPHIES_CATALOG,
  TROPHY_MATERIAL_META,
  type TrophyDefinition,
  type UnlockedTrophiesStore,
} from '../../game/trophiesCatalog';
import {
  getInitialLivesForDifficulty,
  canUseCarameloDiaboInDifficulty,
} from '../../game/rules';
import { HardcoreVictoryScreen } from './HardcoreVictoryScreen';
import { ShareablePhotoHero } from './ShareablePhotoHero';
import type { CashDenomination } from '../../game/builders';
import type { SkyPreset } from '../../game/textures';
import type { Skin } from '../../types';
import { storage, isInfiniteMoneyUser, isAdmModeUser } from '../../services/storageService';
import { MENU_ORDER, getBrasilMap, isBrasilMapId, isBrasilMapUnlocked } from '../../game/brasil/maps';
import { sound } from '../../services/soundEffects';
import {
  detectDevicePerformanceProfile,
  getSmartDefaultGraphicsPreset,
} from '../../services/devicePerformance';
import { performanceTelemetry } from '../../services/performanceProfiler';
import {
  hasRootHudStructureChanged,
  patchTransientFxState,
  resetRunCashState,
  resetTransientFxState,
  setRunCashState,
  setTransientFxState,
} from '../../services/gameplayFxStore';
import {
  ConnectedCoinCounterHud,
  TransientFeedbackBadges,
  TransientGameplayOverlays,
} from './TransientGameplayOverlays';
import {
  SteelCornerBrackets,
  OctagonCloseButton,
  OctagonIconBadge,
  SteelCoinPill,
  SteelRivet,
} from '../common/CartoonWoodUI';
import { GalleryModal } from '../game3d/GalleryModal';
import { MarketingPortalModal } from './MarketingPortalModal';
import { ProfilePhotoSelectorModal } from '../player/ProfilePhotoSelectorModal';
import { CartoonSpiralTransition } from '../common/CartoonSpiralTransition';
import { AuthModal } from '../auth/AuthModal';
import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import {
  MOTORCYCLES_CATALOG,
  getSavedEquippedMotoId,
  saveEquippedMotoId,
  getUnlockedMotoIds,
  saveUnlockedMotoIds,
  getMotoSpecById,
  type MotorcycleSpec,
} from '../../game/motosCatalog';
import {
  MOTOBOYS_CATALOG,
  getMotoboySpecById,
  getSavedMotoboyId,
  saveMotoboyId,
  getUnlockedMotoboyIds,
  saveUnlockedMotoboyIds,
  type MotoboyCharacterId,
  type MotoboySpec,
} from '../../services/motoboyModelLoader';
import {
  CARAMELO_CATALOG,
  isDiaboCarameloId,
  getCarameloSpecById,
  getSavedEquippedCarameloId,
  saveEquippedCarameloId,
  getUnlockedCarameloIds,
  saveUnlockedCarameloIds,
  getSavedPlayMode,
  savePlayMode,
  type CarameloSpec,
  type PlayMode,
} from '../../services/carameloModelLoader';
import {
  Garage3DShowroom,
  prewarmShowroomWebGLIdle,
  type GarageShowroomMode,
} from './Garage3DShowroom';
import { CoinCounterHud } from './CoinCounterHud';
import { PowersShopModal } from './PowersShopModal';
import {
  BitePrecisionBarOverlay,
  CarameloAttackWarningBadge,
  CarameloBiteButton,
  CarameloStaminaDial,
  DaylightAndGlareOverlays,
  GameplayPowerDockOverlay,
  GroundComboOverlay,
  HardcoreDialogueAndFadeOverlays,
  HeliTurboOverlay,
  MotoboyFloatingHeartsOverlay,
  MotoSpeedometerDial,
  MotoThrowPizzaButton,
  TopCenterRouteBar,
  TopLeftLivesAndPizzas,
  TopRightScoreTelemetry,
  hasDiscreteHudStructureChanged,
} from './GameplayHudWidgets';
import { getHudSnapshot, setHudSnapshot } from '../../services/hudStore';
import {
  MAX_POWERS_PER_GAMEPLAY,
  POWER_UPS_CATALOG,
  createFreshUsedPowersInRun,
  getPowerActivationEligibility,
  getPowerMaxStock,
  getPowerSpecById,
  loadPowerInventory,
  savePowerInventory,
  type PowerInventoryMap,
  type PowerUpId,
} from '../../game/powersCatalog';
import {
  getCachedCaramelo3DPortrait,
  getCachedMotoboy3DPortrait,
  getCachedMoto3DCardThumb,
  getOrRenderCaramelo3DPortrait,
  getOrRenderMapGameplayCapture,
  getOrRenderMotoboy3DPortrait,
  getOrRenderMoto3DCardThumb,
} from '../../services/garage3dThumbnailRenderer';
import {
  RANK_TIERS,
  getRankTierByTrophies,
  getRankProgressInfo,
  getChallengeStageForRank,
  loadPlayerRankingState,
  evaluateMatchCompetitiveProgress,
  claimCompetitiveMission,
  buildCompetitiveLeaderboard,
  loadAllRankEmblemSprites,
  renderProceduralRankEmblem,
  isDailyMissionNotificationsEnabled,
  setDailyMissionNotificationsEnabled,
  DAILY_NOTIF_PREF_EVENT,
  type PlayerRankingState,
  type CompetitiveMission,
  type RankTierDefinition,
} from '../../services/rankingSystem';
import { getDefaultProfilePhotoForSeed, sanitizeProfilePhotoUrl } from '../../data/initialData';
import {
  useI18n,
  LANGUAGE_OPTIONS,
  getDevilSpeechBeat,
  getTrophyCategoryLabel,
  getChallengeStageLabel,
  getLocalizedPowerEligibilityReason,
  getLocalizedCaramelo,
  getLocalizedMission,
  getLocalizedMoto,
  getLocalizedMotoboy,
  getLocalizedPower,
  getLocalizedPowerStatusReason,
  getLocalizedRank,
  getLocalizedTrophy,
  localizeCrashOrEndReason,
} from '../../i18n';
import {
  MIN_HUD_CONTROL_SCALE,
  MAX_HUD_CONTROL_SCALE,
  HUD_SCALE_PRESETS,
  loadHudControlScale,
  saveHudControlScale,
  computeResponsiveControlMetrics,
} from '../../game/hudLayout';

// 📸 FOTOS FINAIS DE PERDA / GAME OVER (Alternadas dinamicamente ou fixadas pelo Admin/Galeria)
const FINAL_GAME_OVER_IMAGES = [
  '/images/gameover/dog_selfie_gas_station.jpg',
  '/images/gameover/favela_selfie_scene.jpg',
  '/images/gameover/low_poly_dog_selfie.jpg',
  '/images/gameover/low_poly_dog_selfie_1.jpg',
  '/images/gameover/low_poly_selfie_scene.jpg',
  '/images/gameover/sunset_park_selfie.jpg',
];

const HARDCORE_VICTORY_IMAGES = [
  '/profile_photos/avatar_3d_motoboy_lenda.jpg',
  '/profile_photos/caricatura_motoboy_grau_br.jpg',
  '/profile_photos/avatar_3d_caramelo_brasa_negra.jpg',
  '/images/gameover/sunset_park_selfie.jpg',
];

const INFERNO_DEFEAT_IMAGES = [
  '/profile_photos/caricatura_caramelo_diabo.jpg',
  '/profile_photos/avatar_3d_caramelo_brasa_negra.jpg',
  ...FINAL_GAME_OVER_IMAGES,
];

let lastGameOverImageIndex = -1;
const LAST_GAMEOVER_IDX_KEY = 'viralata_last_gameover_idx_v1';

function getNextGameOverImage(pool: string[] = FINAL_GAME_OVER_IMAGES): string {
  try {
    if (lastGameOverImageIndex === -1 && typeof window !== 'undefined') {
      const saved = localStorage.getItem(LAST_GAMEOVER_IDX_KEY);
      if (saved !== null) {
        const n = parseInt(saved, 10);
        if (!isNaN(n)) lastGameOverImageIndex = n;
      }
    }
  } catch {}

  try {
    const directPinnedUrl =
      storage.getPinnedGameOverImageUrl?.() ||
      (typeof window !== 'undefined'
        ? localStorage.getItem('viralata_pinned_gameover_image_url_v1')
        : null);
    if (directPinnedUrl && typeof directPinnedUrl === 'string' && directPinnedUrl.trim().length > 0) {
      return directPinnedUrl.trim();
    }

    const pinnedId =
      storage.getPinnedGameOverImageId?.() ||
      (typeof window !== 'undefined'
        ? localStorage.getItem('viralata_pinned_gameover_image_v1')
        : null);
    const customImages = storage.getGameOverImages();
    if (pinnedId && customImages && customImages.length > 0) {
      const pinned = customImages.find((img) => img.id === pinnedId || img.url === pinnedId);
      if (pinned && pinned.url) {
        return pinned.url;
      }
    }

    const pickRandom = (len: number) => {
      if (len <= 1) return 0;
      let nextIdx = Math.floor(Math.random() * len);
      if (nextIdx === lastGameOverImageIndex) {
        nextIdx = (nextIdx + 1) % len;
      }
      lastGameOverImageIndex = nextIdx;
      try {
        localStorage.setItem(LAST_GAMEOVER_IDX_KEY, String(nextIdx));
      } catch {}
      return nextIdx;
    };

    if (customImages && customImages.length > 0) {
      const urls = customImages.map((img) => img.url).filter(Boolean);
      if (urls.length > 0) {
        const idx = pickRandom(urls.length);
        return urls[idx];
      }
    }
  } catch (e) {
    console.warn('[GameOver] Erro no sorteio custom:', e);
  }

  const len = pool.length;
  let nextIdx = Math.floor(Math.random() * len);
  if (len > 1 && nextIdx === lastGameOverImageIndex) {
    nextIdx = (nextIdx + 1) % len;
  }
  lastGameOverImageIndex = nextIdx;
  try {
    localStorage.setItem(LAST_GAMEOVER_IDX_KEY, String(nextIdx));
  } catch {}
  return pool[nextIdx];
}

const PROP_SKIN_TO_CARAMELO_ID: Record<string, string> = {
  'skin-tradicional': 'caramelo_default',
  'skin-juliete': 'caramelo_style',
  'skin-cria': 'caramelo_praia',
  'skin-cibernetico': 'caramelo_cyber',
  'skin-dourado': 'caramelo_skin1',
  'skin-capivara': 'caramelo_samurai',
  'skin-super': 'caramelo_super',
};

const CARAMELO_TO_STORE_SKIN_IDS: Record<string, string[]> = {
  caramelo_default: ['caramelo_default', 'skin-tradicional'],
  caramelo_style: ['caramelo_style', 'skin-juliete'],
  caramelo_praia: ['caramelo_praia', 'skin-cria'],
  caramelo_cyber: ['caramelo_cyber', 'skin-cibernetico'],
  caramelo_samurai: ['caramelo_samurai', 'skin-capivara'],
  caramelo_skin1: ['caramelo_skin1', 'skin-dourado'],
  caramelo_skin2: ['caramelo_skin2'],
  caramelo_novo1: ['caramelo_novo1'],
  caramelo_novo2: ['caramelo_novo2'],
  caramelo_super: ['caramelo_super', 'skin-super'],
  caramelo_diabo: ['caramelo_diabo'],
  caramelo_diabo_abissal: ['caramelo_diabo_abissal'],
};

function resolveCarameloIdFromSkin(skin?: Skin | string): string | null {
  if (!skin) return null;
  const rawId = typeof skin === 'string' ? skin : skin.id;
  if (!rawId) return null;
  if (PROP_SKIN_TO_CARAMELO_ID[rawId]) return PROP_SKIN_TO_CARAMELO_ID[rawId];
  return CARAMELO_CATALOG.some((c) => c.id === rawId) ? rawId : null;
}

function syncStoreSkinFromCaramelo(carameloId: string) {
  const candidates = CARAMELO_TO_STORE_SKIN_IDS[carameloId];
  if (!candidates) return;
  for (const candidateId of candidates) {
    if (storage.equipSkin(candidateId)) return;
  }
}

type DifficultyStarKey = 'easy' | 'medium' | 'hard' | 'extreme' | 'infinite';

interface RunStarSummary {
  stars: number;
  difficulty: string;
  playMode: PlayMode;
  isVictory: boolean;
  pizzaDone: number;
  pizzaGoal: number;
  hitsTaken: number;
  dogBitesTaken: number;
  bitesLanded: number;
  distanceMeters: number;
}

function clampTenStars(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.min(10, Math.max(0, Math.round(num)));
}

function formatMatchDuration(seconds?: number): string {
  const totalSec = Math.max(0, Math.round(seconds ?? 0));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeRunStarsEvaluation(params: {
  finalSnap: HudSnapshot;
  playMode: PlayMode;
  difficulty: string;
  isVictory: boolean;
}): RunStarSummary {
  const { finalSnap, playMode, difficulty, isVictory } = params;
  const dist = Math.max(0, Math.floor(finalSnap.distance || 0));
  const pizzaDone = Math.max(0, finalSnap.pizzasDelivered ?? 0);
  const pizzaGoal = Math.max(0, finalSnap.pizzaMissionGoal ?? 0);
  const hitsTaken = Math.max(0, finalSnap.vehicleHitsTaken ?? 0);
  const dogBitesTaken = Math.max(0, finalSnap.dogBitesTaken ?? 0);
  const maxMotoHp = Math.max(1, finalSnap.targetMotoboyMaxHp ?? 10);
  const curMotoHp = Math.max(0, finalSnap.targetMotoboyHp ?? maxMotoHp);
  const bitesLanded = Math.max(0, maxMotoHp - curMotoHp);

  let stars = 0;
  if (playMode === 'caramelo') {
    if (isVictory) {
      const hitPenalty = Math.min(6, hitsTaken);
      stars = Math.max(2, 10 - hitPenalty);
    } else {
      const damageScore = Math.round((Math.min(maxMotoHp, bitesLanded) / maxMotoHp) * 6);
      const distBonus = (dist >= 1200 ? 2 : dist >= 450 ? 1 : 0);
      const hitPenalty = Math.min(4, hitsTaken);
      stars = Math.min(7, Math.max(0, damageScore + distBonus - hitPenalty));
    }
  } else if (isVictory) {
    const missingRatio = pizzaGoal > 0 ? Math.max(0, pizzaGoal - pizzaDone) / pizzaGoal : 0;
    const deliveryPenalty = Math.min(3, Math.ceil(missingRatio * 3));
    const hitPenalty = Math.min(4, hitsTaken);
    const bitePenalty = Math.min(4, dogBitesTaken);
    stars = Math.max(2, 10 - deliveryPenalty - hitPenalty - bitePenalty);
  } else {
    const deliveryScore =
      pizzaGoal > 0
        ? Math.round((Math.min(pizzaDone, pizzaGoal) / pizzaGoal) * 5)
        : Math.min(5, Math.floor(pizzaDone / 2) + (pizzaDone > 0 ? 1 : 0));
    const distScore = dist >= 1600 ? 3 : dist >= 850 ? 2 : dist >= 300 ? 1 : 0;
    const hitPenalty = Math.min(3, hitsTaken);
    const bitePenalty = Math.min(3, dogBitesTaken);
    stars = Math.min(8, Math.max(0, deliveryScore + distScore - hitPenalty - bitePenalty));
  }

  return {
    stars: clampTenStars(stars),
    difficulty,
    playMode,
    isVictory,
    pizzaDone,
    pizzaGoal,
    hitsTaken,
    dogBitesTaken,
    bitesLanded,
    distanceMeters: dist,
  };
}

const CartoonYellowStarSvg: React.FC<{
  active: boolean;
  className?: string;
  animateIndex?: number;
}> = ({ active, className = 'w-3 h-3', animateIndex }) => (
  <svg
    viewBox="0 0 24 24"
    style={
      active && animateIndex !== undefined
        ? { animationDelay: `${animateIndex * 75}ms` }
        : undefined
    }
    className={`${className} ${active && animateIndex !== undefined ? 'star-pop-in' : ''} drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]`}
  >
    <polygon
      points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3"
      fill={active ? '#facc15' : '#3a2211'}
      stroke={active ? '#140702' : '#78350f'}
      strokeWidth={active ? '2.4' : '2.1'}
      strokeLinejoin="round"
    />
    {active ? (
      <polygon points="12,4.5 14,8.6 18.5,9.2 12,11" fill="#fef08a" opacity="0.92" />
    ) : (
      <polygon
        points="12,5 14.2,9.2 18.6,9.9 15.3,13 16.1,17.4 12,15.3 7.9,17.4 8.7,13 5.4,9.9 9.8,9.2"
        fill="#241309"
        opacity="0.7"
      />
    )}
  </svg>
);

const DifficultyTenStarsBadge: React.FC<{ earnedStars: number }> = ({ earnedStars }) => {
  const clamped = clampTenStars(earnedStars);
  return (
    <div className="flex flex-col items-center gap-0.5 mt-1 w-full">
      <div className="grid grid-cols-5 gap-[2px] items-center justify-items-center">
        {Array.from({ length: 10 }).map((_, idx) => (
          <CartoonYellowStarSvg
            key={idx}
            active={idx < clamped}
            className="w-2.5 h-2.5 sm:w-3 sm:h-3"
          />
        ))}
      </div>
      <span className="text-[8px] font-mono font-black text-[#fef08a]/95 leading-none">
        {clamped}/10 ★
      </span>
    </div>
  );
};

export interface TropicalVilaRunnerProps {
  onBackToMenu?: () => void;
  onOpenShop?: () => void;
  equippedSkin?: Skin | string;
  startInSettings?: boolean;
}

export type GameState = 'IDLE' | 'PLAYING';

const LowHpWarningOverlay = React.memo(function LowHpWarningOverlay({
  hp,
  maxHp,
}: {
  hp: number;
  maxHp: number;
}) {
  const { tr } = useI18n();
  if (hp <= 0 || maxHp <= 1 || hp > 1) return null;
  return (
    <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-30 animate-pulse">
      <div className="px-4 py-1.5 rounded-full bg-red-600/95 border-2 border-amber-300 shadow-[0_0_20px_rgba(220,38,38,0.85)] text-white text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-1.5">
        <span>⚠️</span>
        <span>{tr('ÚLTIMA VIDA! CUIDADO NA PISTA!')}</span>
      </div>
    </div>
  );
});

export const TropicalVilaRunner: React.FC<TropicalVilaRunnerProps> = ({
  onBackToMenu,
  onOpenShop,
  equippedSkin,
  startInSettings = false,
}) => {
  performanceTelemetry.recordReactAppRender();
  const { lang, setLang, intlLocale, tr, pick } = useI18n();
  // Estado de tela principal: 'IDLE' (menu inicial) ou 'PLAYING' (corrida ativa)
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [phase, setPhase] = useState<GamePhase>('title');
  const phaseRef = useRef<GamePhase>('title');
  phaseRef.current = phase;
  const [runNonce, setRunNonce] = useState(0);
  const [menuSessionNonce, setMenuSessionNonce] = useState(0);
  const startTimeRef = useRef<number>(Date.now());

  // Moto equipada, Piloto Motoboy, Caramelo e Modo de Jogo ('moto' | 'caramelo')
  const [equippedMotoId, setEquippedMotoId] = useState<string>(getSavedEquippedMotoId);
  const [selectedGarageMotoId, setSelectedGarageMotoId] = useState<string>(getSavedEquippedMotoId);
  const [unlockedMotoIds, setUnlockedMotoIds] = useState<string[]>(() =>
    isInfiniteMoneyUser(storage.getCurrentUser())
      ? MOTORCYCLES_CATALOG.map((m) => m.id)
      : getUnlockedMotoIds()
  );

  const [equippedMotoboyId, setEquippedMotoboyId] = useState<MotoboyCharacterId>(getSavedMotoboyId);
  const [selectedGarageMotoboyId, setSelectedGarageMotoboyId] =
    useState<MotoboyCharacterId>(getSavedMotoboyId);
  const [unlockedMotoboyIds, setUnlockedMotoboyIds] = useState<MotoboyCharacterId[]>(() =>
    isInfiniteMoneyUser(storage.getCurrentUser())
      ? MOTOBOYS_CATALOG.map((m) => m.id)
      : getUnlockedMotoboyIds()
  );

  const [equippedCarameloId, setEquippedCarameloId] = useState<string>(() => {
    const resolved = resolveCarameloIdFromSkin(equippedSkin);
    if (resolved) {
      saveEquippedCarameloId(resolved);
      return resolved;
    }
    return getSavedEquippedCarameloId();
  });
  const [selectedGarageCarameloId, setSelectedGarageCarameloId] =
    useState<string>(() => resolveCarameloIdFromSkin(equippedSkin) ?? getSavedEquippedCarameloId());
  const [unlockedCarameloIds, setUnlockedCarameloIds] = useState<string[]>(() => {
    const currentUser = storage.getCurrentUser();
    if (isInfiniteMoneyUser(currentUser)) {
      return CARAMELO_CATALOG.map((c) => c.id);
    }
    const base = new Set(getUnlockedCarameloIds());
    const inv = currentUser?.inventarioSkinIds ?? [];
    for (const skinId of inv) {
      const mapped = resolveCarameloIdFromSkin(skinId);
      if (mapped) base.add(mapped);
    }
    const propMapped = resolveCarameloIdFromSkin(equippedSkin);
    if (propMapped) base.add(propMapped);
    return Array.from(base);
  });

  const externalEquippedSkinId =
    typeof equippedSkin === 'string' ? equippedSkin : equippedSkin?.id ?? '';
  const prevExternalSkinIdRef = useRef<string>(externalEquippedSkinId);
  const equippedCarameloIdRef = useRef<string>(equippedCarameloId);
  equippedCarameloIdRef.current = equippedCarameloId;

  useEffect(() => {
    if (!externalEquippedSkinId || externalEquippedSkinId === prevExternalSkinIdRef.current) {
      return;
    }
    prevExternalSkinIdRef.current = externalEquippedSkinId;
    const resolved = resolveCarameloIdFromSkin(externalEquippedSkinId);
    if (!resolved) return;
    setUnlockedCarameloIds((prev) => {
      if (prev.includes(resolved)) return prev;
      const next = [...prev, resolved];
      saveUnlockedCarameloIds(next);
      return next;
    });
    if (resolved !== equippedCarameloIdRef.current) {
      setEquippedCarameloId(resolved);
      saveEquippedCarameloId(resolved);
      setSelectedGarageCarameloId(resolved);
    }
  }, [externalEquippedSkinId]);

  const [hardcoreCleared, setHardcoreCleared] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('caramelo_hardcore_cleared_v1') === 'true' ||
        localStorage.getItem('caramelo_hardcore_cleared_moto_v1') === 'true' ||
        localStorage.getItem('caramelo_hardcore_cleared_caramelo_v1') === 'true'
      );
    } catch {
      return false;
    }
  });

  // Sempre inicia e entra no menu principal com o Modo Caramelo selecionado por padrão
  const [playMode, setPlayMode] = useState<PlayMode>('caramelo');
  const playModeRef = useRef<PlayMode>(playMode);
  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);
  const forceMenuCarameloDefault = useCallback(() => {
    setPlayMode('caramelo');
    savePlayMode('caramelo');
    sound.setPlayerPlayMode('caramelo');
  }, []);
  useEffect(() => {
    savePlayMode('caramelo');
    sound.setPlayerPlayMode('caramelo');
  }, []);
  const [garageSection, setGarageSection] = useState<GarageShowroomMode>('caramelos');
  const [garageModalScope, setGarageModalScope] = useState<'garage' | 'caramelos'>('garage');
  const [isStageFullscreen3D, setIsStageFullscreen3D] = useState<boolean>(false);
  const [garageStepBanner, setGarageStepBanner] = useState<string | null>(null);
  const [deniedPurchaseFlash, setDeniedPurchaseFlash] = useState<string | null>(null);
  const deniedPurchaseTimerRef = useRef<number | null>(null);
  const [menuIntroSpiralPhase, setMenuIntroSpiralPhase] = useState<'in' | null>('in');

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMenuIntroSpiralPhase(null);
    }, 380);
    return () => window.clearTimeout(t);
  }, []);
  const [cashPickupToast, setCashPickupToast] = useState<{
    text: string;
    denom: CashDenomination;
  } | null>(null);
  const [cashPopActive, setCashPopActive] = useState<boolean>(false);
  const [lastCashDenom, setLastCashDenom] = useState<CashDenomination>(10);
  const [runCashCollected, setRunCashCollected] = useState<number>(0);
  const [lensSplash, setLensSplash] = useState<{ id: number; intensity: number } | null>(null);
  const lensSplashTimerRef = useRef<number | null>(null);
  const [lensBlurPx, setLensBlurPx] = useState<number>(0);
  const lensBlurTimerRef = useRef<number | null>(null);
  const [lobbyExiting, setLobbyExiting] = useState<boolean>(false);
  const lobbyExitTimerRef = useRef<number | null>(null);
  const blueFlashTimerRef = useRef<number | null>(null);
  const redDamageFlashTimerRef = useRef<number | null>(null);
  const lastDamageFlashNonceRef = useRef<number>(0);
  const soulLiberatedTimerRef = useRef<number | null>(null);
  const lastSoulLiberatedNonceRef = useRef<number>(0);
  const [showExtremeConfirmModal, setShowExtremeConfirmModal] = useState<boolean>(false);
  const [extremeTypedChars, setExtremeTypedChars] = useState<number>(0);
  const [lockedModeModal, setLockedModeModal] = useState<'extreme' | 'infinite' | 'diabo' | null>(null);
  const [extremeSlashTransition, setExtremeSlashTransition] = useState<boolean>(false);
  const biteBadgeTimerRef = useRef<number | null>(null);
  const lastBiteNonceRef = useRef<number>(0);
  const dodgeBadgeTimerRef = useRef<number | null>(null);
  const lastDodgeNonceRef = useRef<number>(0);
  const [pizzaDeliveredBadge, setPizzaDeliveredBadge] = useState<number | null>(null);
  const pizzaBadgeTimerRef = useRef<number | null>(null);
  const lastPizzaNonceRef = useRef<number>(0);
  const [deliveryProgressPopup, setDeliveryProgressPopup] = useState<{
    delivered: number;
    goal: number;
    id: number;
  } | null>(null);
  const deliveryProgressTimerRef = useRef<number | null>(null);
  const [lastRunStarSummary, setLastRunStarSummary] = useState<RunStarSummary | null>(null);
  const [previewedMapId, setPreviewedMapId] = useState<MapId | null>(null);
  const [rankingState, setRankingState] = useState<PlayerRankingState>(() => loadPlayerRankingState());
  const [rankEmblemSprites, setRankEmblemSprites] = useState<Record<number, string>>({});
  const [showRankingModal, setShowRankingModal] = useState<boolean>(false);
  const [rankingModalTab, setRankingModalTab] = useState<'patentes' | 'missoes' | 'top'>('patentes');
  const [rankingMissionModeFilter, setRankingMissionModeFilter] = useState<'all' | 'moto' | 'caramelo'>('all');
  const [isRunVictory, setIsRunVictory] = useState<boolean>(false);
  const [isMissionCompletedVictory, setIsMissionCompletedVictory] = useState<boolean>(false);
  const [isHardcoreFinaleVictory, setIsHardcoreFinaleVictory] = useState<boolean>(false);
  const [gameOverPanelTab, setGameOverPanelTab] = useState<'records' | 'vitorias'>('records');
  const [showPowersModal, setShowPowersModal] = useState<boolean>(false);
  const [showTrophiesModal, setShowTrophiesModal] = useState<boolean>(false);
  const [trophiesStore, setTrophiesStore] = useState<UnlockedTrophiesStore>(() => loadUnlockedTrophies());
  const trophiesStoreRef = useRef<UnlockedTrophiesStore>(trophiesStore);
  trophiesStoreRef.current = trophiesStore;
  const [powerInventory, setPowerInventory] = useState<PowerInventoryMap>(() =>
    loadPowerInventory(storage.getCurrentUser()?.id),
  );
  const powerHudNoticeTimerRef = useRef<number | null>(null);
  const [deliveryMissionStats, setDeliveryMissionStats] = useState<{
    totalDeliveredAllTime: number;
    bestDeliveredInRun: number;
    missionsCompleted: number;
    bestPerformanceScore: number;
  }>(() => {
    try {
      const total = parseInt(localStorage.getItem('caramelo_total_pizzas_v1') || '0', 10) || 0;
      const bestRun = parseInt(localStorage.getItem('caramelo_best_pizzas_run_v1') || '0', 10) || 0;
      const missions = parseInt(localStorage.getItem('caramelo_missions_done_v1') || '0', 10) || 0;
      const bestPerf = parseInt(localStorage.getItem('caramelo_best_mission_score_v1') || '0', 10) || 0;
      return {
        totalDeliveredAllTime: total,
        bestDeliveredInRun: bestRun,
        missionsCompleted: missions,
        bestPerformanceScore: bestPerf,
      };
    } catch {
      return {
        totalDeliveredAllTime: 0,
        bestDeliveredInRun: 0,
        missionsCompleted: 0,
        bestPerformanceScore: 0,
      };
    }
  });
  const [difficultyStars, setDifficultyStars] = useState<
    Record<DifficultyStarKey, number>
  >(() => {
    try {
      const rawV2 = localStorage.getItem('caramelo_difficulty_stars_v2');
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        return {
          easy: clampTenStars(parsed?.easy),
          medium: clampTenStars(parsed?.medium),
          hard: clampTenStars(parsed?.hard),
          extreme: clampTenStars(parsed?.extreme),
          infinite: clampTenStars(parsed?.infinite),
        };
      }
      const rawLegacy = localStorage.getItem('caramelo_difficulty_stars_v1');
      if (rawLegacy) {
        const parsed = JSON.parse(rawLegacy);
        const convertLegacy = (v: unknown) => {
          const n = Math.min(3, Math.max(0, Number(v) || 0));
          return n >= 3 ? 10 : n * 3;
        };
        return {
          easy: convertLegacy(parsed?.easy),
          medium: convertLegacy(parsed?.medium),
          hard: convertLegacy(parsed?.hard),
          extreme: convertLegacy(parsed?.extreme),
          infinite: 0,
        };
      }
    } catch {}
    return { easy: 0, medium: 0, hard: 0, extreme: 0, infinite: 0 };
  });
  const [runBills, setRunBills] = useState<{ n10: number; n50: number; n100: number; n200: number }>({
    n10: 0,
    n50: 0,
    n100: 0,
    n200: 0,
  });
  const streetCashCollectedRef = useRef<number>(0);
  const streetBillsRef = useRef<{ n10: number; n50: number; n100: number; n200: number }>({
    n10: 0,
    n50: 0,
    n100: 0,
    n200: 0,
  });
  const [showSeLascouTransition, setShowSeLascouTransition] = useState<boolean>(false);
  const seLascouTimerRef = useRef<number | null>(null);

  // Clima e Shader de Céu
  const [skyPreset, setSkyPreset] = useState<SkyPreset>(() => {
    try {
      const saved = localStorage.getItem('caramelo_sky_preset') as SkyPreset;
      if (saved && ['sunset_dramatic', 'tropical_morning', 'violet_dusk'].includes(saved)) {
        return saved;
      }
    } catch {}
    return 'tropical_morning';
  });

  // Modais & Seleção de Mapas
  const [isSettingsOpen, setIsSettingsOpen] = useState(startInSettings);
  const [settingsTab, setSettingsTab] = useState<
    'gameplay' | 'graphics' | 'audio' | 'weather' | 'dev' | 'account'
  >('gameplay');
  const [dailyNotifEnabled, setDailyNotifEnabled] = useState<boolean>(() =>
    isDailyMissionNotificationsEnabled(),
  );

  useEffect(() => {
    const onNotifPrefChange = (ev: Event) => {
      const customEv = ev as CustomEvent<{ enabled?: boolean }>;
      if (typeof customEv.detail?.enabled === 'boolean') {
        setDailyNotifEnabled(customEv.detail.enabled);
      } else {
        setDailyNotifEnabled(isDailyMissionNotificationsEnabled());
      }
    };
    window.addEventListener(DAILY_NOTIF_PREF_EVENT, onNotifPrefChange);
    return () => window.removeEventListener(DAILY_NOTIF_PREF_EVENT, onNotifPrefChange);
  }, []);

  const handleToggleDailyNotifications = () => {
    const next = !dailyNotifEnabled;
    setDailyNotifEnabled(next);
    setDailyMissionNotificationsEnabled(next);
    sound.playClick();
    if (next) {
      sound.playSoftNotificationBark();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {});
      }
    }
  };

  const handleTestDailyNotification = () => {
    sound.playClick();
    window.dispatchEvent(new CustomEvent('caramelo_trigger_daily_mission_preview'));
  };
  const [isSettingsAuthOpen, setIsSettingsAuthOpen] = useState(false);
  const [fullscreenImageModal, setFullscreenImageModal] = useState<{
    url: string;
    title?: string;
    subtitle?: string;
    wideAspect?: boolean;
    loadingHd?: boolean;
  } | null>(null);
  const fullscreenReqIdRef = useRef(0);

  const openFullscreenPreview = useCallback(
    (
      url: string,
      title: string,
      subtitle: string,
      hdLoader?: () => Promise<string>,
      wideAspect = false
    ) => {
      const reqId = ++fullscreenReqIdRef.current;
      setFullscreenImageModal({
        url,
        title,
        subtitle,
        wideAspect,
        loadingHd: Boolean(hdLoader),
      });
      if (hdLoader) {
        hdLoader()
          .then((hdUrl) => {
            if (fullscreenReqIdRef.current !== reqId) return;
            setFullscreenImageModal((cur) =>
              cur ? { ...cur, url: hdUrl, loadingHd: false } : null
            );
          })
          .catch(() => {
            if (fullscreenReqIdRef.current !== reqId) return;
            setFullscreenImageModal((cur) => (cur ? { ...cur, loadingHd: false } : null));
          });
      }
    },
    []
  );
  const [showSkinsModal, setShowSkinsModal] = useState(false);
  const [showMapSelectModal, setShowMapSelectModal] = useState(false);
  const [devGodMode, setDevGodMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('caramelo_dev_god_mode_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [selectedMapId, setSelectedMapId] = useState<MapId>(() => {
    try {
      const saved = localStorage.getItem('caramelo_selected_map_id') as MapId;
      if (saved === 'favela' || saved === 'praia' || isBrasilMapId(saved)) return saved;
    } catch {}
    return 'amazonia';
  });
  // Memoriza o mapa normal do jogador para restaurar perfeitamente ao desmarcar o Modo Extremo!
  const lastNormalMapIdRef = useRef<MapId>(
    selectedMapId === 'inferno' ? 'amazonia' : selectedMapId
  );

  useEffect(() => {
    if (selectedMapId !== 'inferno') {
      lastNormalMapIdRef.current = selectedMapId;
    }
  }, [selectedMapId]);

  const [moto3DThumbs, setMoto3DThumbs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const m of MOTORCYCLES_CATALOG) {
      const cached = getCachedMoto3DCardThumb(m.id);
      if (cached) initial[m.id] = cached;
    }
    return initial;
  });
  const [motoboy3DThumbs, setMotoboy3DThumbs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const mb of MOTOBOYS_CATALOG) {
      const cached = getCachedMotoboy3DPortrait(mb.id);
      if (cached) initial[mb.id] = cached;
    }
    return initial;
  });
  const [caramelo3DThumbs, setCaramelo3DThumbs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const dog of CARAMELO_CATALOG) {
      const cached = getCachedCaramelo3DPortrait(dog.id);
      if (cached) initial[dog.id] = cached;
    }
    return initial;
  });
  const carameloStripRef = useRef<HTMLDivElement | null>(null);
  const [motoPrefetchRange, setMotoPrefetchRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 5,
  });
  const [motoboyPrefetchRange, setMotoboyPrefetchRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 4,
  });
  const [carameloPrefetchRange, setCarameloPrefetchRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 5,
  });
  const [map3DCaptures, setMap3DCaptures] = useState<Record<string, string>>({
    favela: '/images/maps/capa_favela.jpg',
    praia: '/images/maps/capa_praia.jpg',
    inferno: '/images/maps/capa_inferno.jpg',
  });
  const [isHoldingGrau, setIsHoldingGrau] = useState(false);
  const [isHoldingJump, setIsHoldingJump] = useState(false);
  const [isSceneReady, setIsSceneReady] = useState(false);
  const [initialLoadProgress, setInitialLoadProgress] = useState(6);
  const [showInitialLoader, setShowInitialLoader] = useState(true);
  const initialLoaderTimerRef = useRef<number | null>(null);
  const [trophyUnlockQueue, setTrophyUnlockQueue] = useState<TrophyDefinition[]>([]);
  const isSceneReadyRef = useRef(false);
  const [isIntroCutsceneActive, setIsIntroCutsceneActive] = useState(false);
  const [mapLoadingState, setMapLoadingState] = useState<{
    active: boolean;
    progress: number;
    stepLabel: string;
    targetMapId: MapId;
    fadingOut: boolean;
  } | null>(null);
  const [prewarmRequestNonce, setPrewarmRequestNonce] = useState(0);
  const pendingPrewarmRef = useRef<{
    targetMap: MapId;
    finish: () => void;
    completed: boolean;
  } | null>(null);
  const mapLoadTimersRef = useRef<number[]>([]);
  const extremeSlashTimerRef = useRef<number | null>(null);

  const handlePrewarmProgress = useCallback(
    (progressPct: number, done: boolean) => {
      const clamped = Math.max(0, Math.min(100, Math.round(progressPct)));
      setMapLoadingState((prev) => {
        if (!prev || !prev.active) return prev;
        return {
          ...prev,
          progress: Math.max(prev.progress, clamped),
          stepLabel: done
            ? 'PRONTO!'
            : clamped < 45
            ? 'BOT ESCANEANDO CENÁRIO 3D...'
            : clamped < 85
            ? 'COMPILANDO SHADERS E TEXTURAS...'
            : 'FINALIZANDO PISTA...',
        };
      });
      if (done && pendingPrewarmRef.current && !pendingPrewarmRef.current.completed) {
        pendingPrewarmRef.current.completed = true;
        pendingPrewarmRef.current.finish();
      }
    },
    []
  );

  useEffect(() => {
    sound.setInGameplay(phase === 'playing' || phase === 'paused');
  }, [phase]);

  // Limpeza completa ao desmontar a tela de jogo (evita vazamento de áudios ou timers ativos)
  useEffect(() => {
    return () => {
      for (const tid of mapLoadTimersRef.current) {
        window.clearTimeout(tid);
      }
      mapLoadTimersRef.current = [];
      if (extremeSlashTimerRef.current !== null) {
        window.clearTimeout(extremeSlashTimerRef.current);
        extremeSlashTimerRef.current = null;
      }
      sound.stopProceduralBikeEngine();
      sound.stopAllAudio();
    };
  }, []);

  // Sincroniza retratos 3D do cache local (zero novo contexto WebGL em Menu/Gameplay)
  useEffect(() => {
    const cachedCaramelo = getCachedCaramelo3DPortrait(equippedCarameloId);
    if (cachedCaramelo) {
      setCaramelo3DThumbs((prev) =>
        prev[equippedCarameloId] ? prev : { ...prev, [equippedCarameloId]: cachedCaramelo }
      );
    }
    const cachedMotoboy = getCachedMotoboy3DPortrait(equippedMotoboyId);
    if (cachedMotoboy) {
      setMotoboy3DThumbs((prev) =>
        prev[equippedMotoboyId] ? prev : { ...prev, [equippedMotoboyId]: cachedMotoboy }
      );
    }
  }, [equippedMotoboyId, equippedCarameloId]);

  useEffect(() => {
    const isEndScreen = phase === 'gameover';
    if (phase === 'playing' || phase === 'paused') return;
    if (!isSceneReady && !showRankingModal && !isEndScreen) return;
    let cancelled = false;
    const needsAll = showRankingModal || isEndScreen;
    const delayMs = needsAll ? 80 : 600;
    const tid = window.setTimeout(() => {
      if (cancelled) return;
      if (needsAll) {
        loadAllRankEmblemSprites()
          .then((sprites) => {
            if (!cancelled) setRankEmblemSprites(sprites);
          })
          .catch(() => {});
        return;
      }
      const runSingle = () => {
        if (cancelled) return;
        const tierIdx = getRankTierByTrophies(rankingState.trophies).index;
        const url = renderProceduralRankEmblem(tierIdx);
        if (url && !cancelled) {
          setRankEmblemSprites((prev) => (prev[tierIdx] ? prev : { ...prev, [tierIdx]: url }));
        }
      };
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      };
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(runSingle, { timeout: 1200 });
      } else {
        runSingle();
      }
    }, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(tid);
    };
  }, [isSceneReady, showRankingModal, phase, rankingState.trophies]);

  // Item 10 & 12: Carregamento progressivo e sem engasgos das miniaturas 3D da Garagem (aguarda palco principal estabilizar e prioriza visíveis!)
  useEffect(() => {
    if (!showSkinsModal) return;
    let cancelled = false;

    const loadQueueProgressive = async (
      ids: string[],
      currentMap: Record<string, string>,
      getCached: (id: string) => string | null,
      renderThumb: (id: string) => Promise<string>,
      setMap: React.Dispatch<React.SetStateAction<Record<string, string>>>
    ) => {
      const hydrated: Record<string, string> = {};
      const missing: string[] = [];
      for (const id of ids) {
        if (currentMap[id]) continue;
        const cached = getCached(id);
        if (cached) {
          hydrated[id] = cached;
        } else {
          missing.push(id);
        }
      }
      if (Object.keys(hydrated).length > 0 && !cancelled) {
        setMap((prev) => ({ ...hydrated, ...prev }));
      }
      for (const id of missing) {
        if (cancelled) return;
        try {
          const url = await renderThumb(id);
          if (cancelled) return;
          setMap((prev) => (prev[id] ? prev : { ...prev, [id]: url }));
        } catch {}
      }
    };

    const buildWindowIds = <T extends { id: string }>(
      catalog: T[],
      selectedId: string,
      range: { start: number; end: number }
    ): string[] => {
      const selIdx = Math.max(0, catalog.findIndex((item) => item.id === selectedId));
      const idxSet = new Set<number>([selIdx]);
      const winStart = Math.max(0, range.start - 1);
      const winEnd = Math.min(catalog.length - 1, range.end + 2);
      for (let idx = winStart; idx <= winEnd; idx++) {
        idxSet.add(idx);
      }
      if (selIdx > 0) idxSet.add(selIdx - 1);
      if (selIdx + 1 < catalog.length) idxSet.add(selIdx + 1);
      return Array.from(idxSet)
        .sort((a, b) => Math.abs(a - selIdx) - Math.abs(b - selIdx))
        .map((idx) => catalog[idx]?.id)
        .filter((id): id is string => Boolean(id));
    };

    const loadSequentially = async () => {
      if (garageSection === 'motos') {
        const ids = buildWindowIds(MOTORCYCLES_CATALOG, selectedGarageMotoId, motoPrefetchRange);
        await loadQueueProgressive(
          ids,
          moto3DThumbs,
          getCachedMoto3DCardThumb,
          getOrRenderMoto3DCardThumb,
          setMoto3DThumbs
        );
      } else if (garageSection === 'motoboys') {
        const ids = buildWindowIds(MOTOBOYS_CATALOG, selectedGarageMotoboyId, motoboyPrefetchRange);
        await loadQueueProgressive(
          ids,
          motoboy3DThumbs,
          (id) => getCachedMotoboy3DPortrait(id as MotoboyCharacterId),
          (id) => getOrRenderMotoboy3DPortrait(id as MotoboyCharacterId),
          setMotoboy3DThumbs
        );
      } else if (garageSection === 'caramelos') {
        const ids = buildWindowIds(CARAMELO_CATALOG, selectedGarageCarameloId, carameloPrefetchRange);
        await loadQueueProgressive(
          ids,
          caramelo3DThumbs,
          getCachedCaramelo3DPortrait,
          getOrRenderCaramelo3DPortrait,
          setCaramelo3DThumbs
        );
      }
    };

    // Dá prioridade ao estúdio 3D principal renderizar o primeiro quadro antes de enfileirar miniaturas
    const startTimer = window.setTimeout(() => {
      if (!cancelled) {
        void loadSequentially();
      }
    }, 360);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
    };
  }, [
    showSkinsModal,
    garageSection,
    selectedGarageMotoId,
    selectedGarageMotoboyId,
    selectedGarageCarameloId,
    motoPrefetchRange,
    motoboyPrefetchRange,
    carameloPrefetchRange,
  ]);

  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [showMarketingModal, setShowMarketingModal] = useState(false);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [isPhotoSelectorOpen, setIsPhotoSelectorOpen] = useState(false);

  // Áudio & Tela Cheia
  const [soundMuted, setSoundMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Usuário e Moedas
  const [currentUser, setCurrentUser] = useState(() => storage.getCurrentUser());
  const isAdmUser = isAdmModeUser(currentUser);
  const effectiveDevGodMode = isAdmUser && devGodMode;
  const handleToggleAdmGodMode = () => {
    if (!isAdmUser) return;
    sound.playClick();
    setDevGodMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('caramelo_dev_god_mode_v1', next ? 'true' : 'false');
      } catch {}
      showQuickToast(
        next
          ? tr('🛡️ MODO DEUS (ADM) ATIVADO! Atravesse carros e ônibus sem morrer!')
          : tr('🛡️ Modo Deus (ADM) desativado — colisão normal ativa!')
      );
      return next;
    });
  };
  const handleDeliverFortyPizzas = () => {
    if (!isAdmUser || playMode !== 'moto' || difficulty === 'infinite') return;
    sound.playClick();
    const res = controlTriggerRef.current?.deliverFortyPizzas?.();
    if (!res) return;
    if (res.triggeredFinale) {
      showQuickToast(tr('🍕 +40 pizzas entregues! CUTSCENE FINAL INICIADA!'));
      setPhase('playing');
    } else {
      showQuickToast(
        `🍕 ${tr('+40 pizzas entregues! Faltam')} ${res.remainingPizzas} ${tr('para o final!')}`,
      );
    }
  };
  const [selectedProfilePhoto, setSelectedProfilePhoto] = useState<string>(() => {
    const cu = storage.getCurrentUser();
    if (cu) return storage.getResolvedProfilePhoto(cu);
    try {
      const savedGuest = localStorage.getItem('caramelo_profile_photo_url_v1');
      if (savedGuest) return sanitizeProfilePhotoUrl(savedGuest, 'Caramelo');
    } catch {}
    return getDefaultProfilePhotoForSeed('Caramelo');
  });
  const [userCoins, setUserCoins] = useState(() => {
    const cu = storage.getCurrentUser();
    if (isInfiniteMoneyUser(cu)) return 999999999;
    return cu?.ossoCoins ?? 0;
  });
  const [authRequireAccount, setAuthRequireAccount] = useState(false);
  const pendingStartAfterAuthRef = useRef(false);
  const promptedInitialAuthRef = useRef(false);

  // Desbloqueio progressivo: Modo Extremo e Modo Infinito gratuitos e liberados para todos!
  const [unlockedHardcore, setUnlockedHardcore] = useState<boolean>(true);

  const [unlockedInfinite, setUnlockedInfinite] = useState<boolean>(true);

  // Configurações Gráficas e de Controle (Modo Fácil é o inicial principal por padrão)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard' | 'extreme' | 'infinite'>(() => {
    try {
      const saved = localStorage.getItem('caramelo_difficulty_v2') as any;
      if (saved && ['easy', 'medium', 'hard', 'extreme', 'infinite'].includes(saved)) return saved;
    } catch {}
    return 'easy';
  });
  const difficultyStateRef = useRef(difficulty);
  difficultyStateRef.current = difficulty;

  // Garante que a música de menu comece automaticamente assim que entrar na tela do jogo (saindo do início)
  useEffect(() => {
    if (phase !== 'title' || gameState !== 'IDLE') return;

    const triggerMenuTrack = () => {
      if (difficulty === 'extreme' || selectedMapId === 'inferno') {
        sound.setMenuExtremeMode(true);
      } else {
        sound.startMenuMusic(true);
      }
    };

    triggerMenuTrack();

    const resumeOnFirstGesture = () => {
      if (phase === 'title' && gameState === 'IDLE') {
        triggerMenuTrack();
      }
      window.removeEventListener('pointerdown', resumeOnFirstGesture);
      window.removeEventListener('keydown', resumeOnFirstGesture);
    };

    window.addEventListener('pointerdown', resumeOnFirstGesture, { passive: true });
    window.addEventListener('keydown', resumeOnFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', resumeOnFirstGesture);
      window.removeEventListener('keydown', resumeOnFirstGesture);
    };
  }, [phase, gameState, difficulty, selectedMapId]);

  // Mapa 3D ativo: no modo extremo fica Inferno; no modo infinito permite escolher qualquer mapa (inclusive Inferno)!
  const active3DMapId: MapId =
    difficulty === 'extreme'
      ? 'inferno'
      : difficulty === 'infinite'
      ? selectedMapId
      : selectedMapId === 'inferno'
      ? (lastNormalMapIdRef.current || 'amazonia')
      : selectedMapId;
  const active3DMapIdRef = useRef<MapId>(active3DMapId);
  active3DMapIdRef.current = active3DMapId;

  // Hardcore exige o Caramelo Diabo; nos outros modos, o Diabo só libera após zerar o Hardcore!
  const effectiveCarameloId =
    difficulty === 'extreme'
      ? isDiaboCarameloId(equippedCarameloId)
        ? equippedCarameloId
        : 'caramelo_diabo'
      : isDiaboCarameloId(equippedCarameloId) &&
        !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared)
      ? 'caramelo_default'
      : equippedCarameloId;

  const prevEffectiveCarameloIdRef = useRef<string>(effectiveCarameloId);
  useEffect(() => {
    if (prevEffectiveCarameloIdRef.current === effectiveCarameloId) return;
    prevEffectiveCarameloIdRef.current = effectiveCarameloId;
    setSelectedGarageCarameloId(effectiveCarameloId);
  }, [effectiveCarameloId]);

  const prevActiveMapIdRef = useRef<MapId>(active3DMapId);
  useEffect(() => {
    sound.setActiveMap(active3DMapId);
    if (prevActiveMapIdRef.current !== active3DMapId) {
      prevActiveMapIdRef.current = active3DMapId;
      isSceneReadyRef.current = false;
      setIsSceneReady(false);
      setInitialLoadProgress(6);
      if (initialLoaderTimerRef.current !== null) {
        window.clearTimeout(initialLoaderTimerRef.current);
        initialLoaderTimerRef.current = null;
      }
      // Timeout de segurança: nunca trava o loader inicial indefinidamente (ex.: 55% em WebGL lento)
      setShowInitialLoader(true);
    }
    if (active3DMapId !== 'inferno') return;
    const cachedDiabo = getCachedCaramelo3DPortrait('caramelo_diabo');
    if (cachedDiabo) {
      setCaramelo3DThumbs((prev) =>
        prev['caramelo_diabo'] ? prev : { ...prev, caramelo_diabo: cachedDiabo }
      );
    }
    // Só renderiza em tela final/modal; evita criar WebGLRenderer offscreen durante a corrida
    if (phase !== 'gameover' && !showSkinsModal) return;
    let cancelled = false;
    const tid = window.setTimeout(() => {
      if (cancelled) return;
      if (!cachedDiabo) {
        getOrRenderCaramelo3DPortrait('caramelo_diabo')
          .then((url) => {
            if (!cancelled) {
              setCaramelo3DThumbs((prev) =>
                prev['caramelo_diabo'] ? prev : { ...prev, caramelo_diabo: url }
              );
            }
          })
          .catch(() => {});
      }
      if (phase === 'gameover' && !motoboy3DThumbs[equippedMotoboyId]) {
        getOrRenderMotoboy3DPortrait(equippedMotoboyId)
          .then((url) => {
            if (!cancelled) {
              setMotoboy3DThumbs((prev) =>
                prev[equippedMotoboyId] ? prev : { ...prev, [equippedMotoboyId]: url }
              );
            }
          })
          .catch(() => {});
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(tid);
    };
  }, [active3DMapId, phase, showSkinsModal, equippedMotoboyId]);

  // Sincroniza atalho de mapa clicado diretamente nos cards da Home
  useEffect(() => {
    try {
      const launchMap = localStorage.getItem('caramelo_home_launch_map') as MapId | null;
      if (!launchMap) return;
      localStorage.removeItem('caramelo_home_launch_map');
      if (launchMap === 'inferno') {
        setSelectedMapId('inferno');
        setDifficulty('extreme');
        localStorage.setItem('caramelo_difficulty_v2', 'extreme');
        sound.setMenuExtremeMode(true);
        setShowExtremeConfirmModal(true);
      } else if (launchMap === 'favela' || launchMap === 'praia') {
        setSelectedMapId(launchMap);
        localStorage.setItem('caramelo_selected_map_id', launchMap);
        setDifficulty((prev) => {
          if (prev === 'extreme') {
            localStorage.setItem('caramelo_difficulty_v2', 'easy');
            sound.setMenuExtremeMode(false);
            return 'easy';
          }
          return prev;
        });
      }
    } catch {}
  }, []);

  const devicePerfProfile = React.useMemo(() => detectDevicePerformanceProfile(), []);

  const [graphicsPreset, setGraphicsPreset] = useState<'low' | 'medium' | 'high' | 'ultra'>(() => {
    try {
      const saved = localStorage.getItem('caramelo_graphics_preset') as any;
      if (saved && ['low', 'medium', 'high', 'ultra'].includes(saved)) return saved;
    } catch {}
    return getSmartDefaultGraphicsPreset(devicePerfProfile);
  });

  const [renderDistance, setRenderDistance] = useState<'low' | 'medium' | 'high'>(() => {
    try {
      const saved = localStorage.getItem('caramelo_render_distance') as any;
      if (saved && ['low', 'medium', 'high'].includes(saved)) return saved;
    } catch {}
    return devicePerfProfile.isMobile && devicePerfProfile.tier === 'low' ? 'low' : 'medium';
  });

  const [fpsLimit, setFpsLimit] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('caramelo_fps_limit');
      if (saved !== null) return parseInt(saved, 10);
    } catch {}
    // Em celulares (incluindo telas 90Hz/120Hz), VSync nativo (0) evita engasgos de pulo 2:1
    return devicePerfProfile.isMobile ? 0 : 60;
  });

  useEffect(() => {
    performanceTelemetry.setOverlayVisible(false, false);
  }, []);

  const [showOnScreenControls, setShowOnScreenControls] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('caramelo_touch_controls');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  const [invertTouch, setInvertTouch] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('caramelo_invert_touch');
      if (saved !== null) return saved === 'true';
    } catch {}
    return false;
  });

  // Opacidade ajustável dos botões de controle na tela (Mobile Touch)
  const [touchControlsOpacity, setTouchControlsOpacity] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('caramelo_touch_opacity');
      if (saved !== null) {
        const val = parseFloat(saved);
        if (!isNaN(val) && val >= 0.15 && val <= 1.0) return val;
      }
    } catch {}
    return 0.85;
  });

  // Tamanho organizado dos botões na tela (Mobile & Desktop)
  const [hudControlScale, setHudControlScale] = useState<number>(() => loadHudControlScale());
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );

  useEffect(() => {
    const updateWidth = () => {
      const nextW = window.visualViewport?.width || window.innerWidth || 1024;
      setViewportWidth(Math.round(nextW));
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    window.visualViewport?.addEventListener('resize', updateWidth);
    return () => {
      window.removeEventListener('resize', updateWidth);
      window.visualViewport?.removeEventListener('resize', updateWidth);
    };
  }, []);

  const responsiveHudMetrics = useMemo(
    () => computeResponsiveControlMetrics(hudControlScale, viewportWidth),
    [hudControlScale, viewportWidth]
  );

  const handleUpdateHudControlScale = useCallback((nextScale: number) => {
    const saved = saveHudControlScale(nextScale);
    setHudControlScale(saved);
  }, []);

  const jumpPointerIdRef = useRef<number | null>(null);
  const leftSteerPointerIdRef = useRef<number | null>(null);
  const leftSteerHeldDirRef = useRef<'left' | 'right' | null>(null);
  const rightSteerPointerIdRef = useRef<number | null>(null);
  const rightSteerHeldDirRef = useRef<'left' | 'right' | null>(null);

  const handleJumpButtonPointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    jumpPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
    setIsHoldingJump(true);
    controlTriggerRef.current?.setHoldJump?.(true);
  }, []);

  const handleJumpButtonRelease = useCallback(
    (e?: React.PointerEvent<HTMLButtonElement>, force = false) => {
      e?.stopPropagation();
      if (
        !force &&
        e &&
        jumpPointerIdRef.current !== null &&
        e.pointerId !== jumpPointerIdRef.current
      ) {
        return;
      }
      jumpPointerIdRef.current = null;
      setIsHoldingJump(false);
      controlTriggerRef.current?.setHoldJump?.(false);
    },
    []
  );

  const handleJumpButtonPointerLeave = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          return;
        }
      } catch {}
      handleJumpButtonRelease(e);
    },
    [handleJumpButtonRelease]
  );

  const releaseSteerSide = useCallback(
    (side: 'left' | 'right', e?: React.PointerEvent<HTMLButtonElement>) => {
      const pidRef = side === 'left' ? leftSteerPointerIdRef : rightSteerPointerIdRef;
      const dirRef = side === 'left' ? leftSteerHeldDirRef : rightSteerHeldDirRef;
      if (e && pidRef.current !== null && e.pointerId !== pidRef.current) {
        return;
      }
      pidRef.current = null;
      const heldDir = dirRef.current;
      dirRef.current = null;
      if (heldDir === 'left') {
        controlTriggerRef.current?.setHoldLeft?.(false);
      } else if (heldDir === 'right') {
        controlTriggerRef.current?.setHoldRight?.(false);
      }
    },
    []
  );

  const renderHoldJumpButton = (sizeClass: string) => (
    <button
      type="button"
      data-testid="btn-pular"
      data-holding-jump={isHoldingJump ? 'true' : 'false'}
      data-no-drag-steer="true"
      onPointerDown={handleJumpButtonPointerDown}
      onPointerUp={(e) => handleJumpButtonRelease(e)}
      onPointerCancel={(e) => handleJumpButtonRelease(e)}
      onLostPointerCapture={(e) => handleJumpButtonRelease(e)}
      onPointerLeave={handleJumpButtonPointerLeave}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative before:content-[''] before:absolute before:-inset-1.5 group ${sizeClass} rounded-full border-[3.5px] flex items-center justify-center transition-all duration-75 touch-none cursor-pointer ${
        isHoldingJump
          ? 'bg-gradient-to-b from-[#86efac] via-[#22c55e] to-[#15803d] border-white shadow-[0_3px_0_#052e16,0_0_22px_rgba(74,222,128,0.95)] translate-y-1 scale-95 ring-4 ring-emerald-300/75'
          : 'bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#14532d] border-[#fef08a] shadow-[0_6px_0_#052e16,0_10px_18px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,255,255,0.6)]'
      }`}
      aria-label={tr('Pular Obstáculos (Espaço)')}
      title={tr('Toque para pular ou segure para um salto mais longo (Espaço ou Seta para Cima)')}
    >
      <div
        className={`w-[82%] h-[82%] rounded-full border-2 flex flex-col items-center justify-center ${
          isHoldingJump
            ? 'bg-gradient-to-b from-[#22c55e] via-[#16a34a] to-[#14532d] border-[#fef08a]'
            : 'bg-gradient-to-b from-[#15803d] via-[#166534] to-[#052e16] border-[#86efac]/70'
        }`}
      >
        <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
          <path
            d="M24 9 L11 24 H19 V39 H29 V24 H37 Z"
            fill="#fde047"
            stroke="#1f0901"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </svg>
        <span className="font-fun font-black text-[9px] sm:text-[10px] text-[#fef08a] tracking-widest uppercase -mt-1 cartoon-text-outline">
          {tr('PULAR')}
        </span>
      </div>
    </button>
  );

  const [controlScheme, setControlScheme] = useState<GameplayControlScheme>(() =>
    loadControlScheme()
  );
  const [showFirstControlChoiceModal, setShowFirstControlChoiceModal] = useState<boolean>(false);
  const [dragTutorialCompleted, setDragTutorialCompleted] = useState<boolean>(() =>
    hasSeenDragTutorial()
  );

  useEffect(() => {
    if (phase !== 'playing' || controlScheme !== 'buttons' || playMode !== 'moto') {
      setIsHoldingGrau(false);
      controlTriggerRef.current?.setHoldWheelie?.(false);
    }
    if (phase !== 'playing' || controlScheme !== 'buttons') {
      setIsHoldingJump(false);
      controlTriggerRef.current?.setHoldJump?.(false);
    }
    if (phase !== 'playing') {
      if (lensSplashTimerRef.current !== null) {
        window.clearTimeout(lensSplashTimerRef.current);
        lensSplashTimerRef.current = null;
      }
      resetTransientFxState();
    }
  }, [phase, controlScheme, playMode]);

  useEffect(() => {
    const releaseHold = () => {
      setIsHoldingGrau(false);
      controlTriggerRef.current?.setHoldWheelie?.(false);
      setIsHoldingJump(false);
      controlTriggerRef.current?.setHoldJump?.(false);
    };
    window.addEventListener('blur', releaseHold);
    return () => window.removeEventListener('blur', releaseHold);
  }, []);

  const handleCompleteDragTutorial = useCallback(() => {
    markDragTutorialSeen();
    setDragTutorialCompleted(true);
  }, []);

  // HUD
  const initialDifficultyLives = getInitialLivesForDifficulty(difficulty);
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    bestScore: storage.getCurrentUser()?.stats.maiorPontuacao || 0,
    coins: 0,
    distance: 0,
    hp: initialDifficultyLives,
    maxHp: initialDifficultyLives,
    combo: 0,
    speed: 13.5,
    housesPassed: 0,
    leftHouseId: 1,
    leftHouseName: 'Casas Brasileiras',
    rightHouseId: 2,
    rightHouseName: 'Sobrado Tropical',
  });

  useEffect(() => {
    const livesForDiff = getInitialLivesForDifficulty(difficulty);
    if (gameState === 'IDLE') {
      lastPizzaNonceRef.current = 0;
      lastBiteNonceRef.current = 0;
      lastDodgeNonceRef.current = 0;
      lastDamageFlashNonceRef.current = 0;
      lastSoulLiberatedNonceRef.current = 0;
      setHud((prev) => {
        const next = {
          ...prev,
          hp: livesForDiff,
          maxHp: livesForDiff,
        };
        setHudSnapshot(next);
        return next;
      });
    }
  }, [difficulty, gameState]);

  const [finalSummary, setFinalSummary] = useState<HudSnapshot | null>(null);
  const [gameOverImage, setGameOverImage] = useState<string | null>(null);
  const [gameOverReason, setGameOverReason] = useState<string>('');
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [earnedRunMoney, setEarnedRunMoney] = useState<{
    n10: number;
    n50: number;
    n100: number;
    n200: number;
    total: number;
  }>({ n10: 0, n50: 0, n100: 0, n200: 0, total: 0 });

  const [typedEvilSpeech, setTypedEvilSpeech] = useState<string>('');
  const [activeSpeechFullLen, setActiveSpeechFullLen] = useState<number>(0);
  const evilSpeechIndexRef = useRef<number>(0);

  // Sequência cinematográfica de diálogos com digitação e voz dedicada (Caramelo do Mal -> Motoboy)
  useEffect(() => {
    const beat =
      hud.hardcoreFinaleDialogueBeat ?? (hud.hardcoreEvilSpeechVisible ? 1 : 0);
    if (!beat) {
      setTypedEvilSpeech('');
      setActiveSpeechFullLen(0);
      return;
    }

    const isMotoboyBeat = beat === 3;
    const fullText = getDevilSpeechBeat(beat, lang);
    setActiveSpeechFullLen(fullText.length);
    setTypedEvilSpeech(fullText.slice(0, 1));
    evilSpeechIndexRef.current = 1;

    if (isMotoboyBeat) {
      sound.playMotoboyTauntSfx();
      sound.playMotoboyChatterBlip(0, fullText[0]);
    } else {
      sound.playMonsterIntroGrowl();
      sound.playMonsterChatterBlip(0, fullText[0]);
    }

    const interval = window.setInterval(() => {
      evilSpeechIndexRef.current += 1;
      const idx = evilSpeechIndexRef.current;
      if (idx <= fullText.length) {
        setTypedEvilSpeech(fullText.slice(0, idx));
        const char = fullText[idx - 1];
        if (char && char !== ' ' && char !== '.' && char !== ',') {
          if (isMotoboyBeat) {
            sound.playMotoboyChatterBlip(idx, char);
          } else {
            sound.playMonsterChatterBlip(idx, char);
          }
        }
      } else {
        window.clearInterval(interval);
      }
    }, isMotoboyBeat ? 38 : 36);

    return () => {
      window.clearInterval(interval);
    };
  }, [hud.hardcoreFinaleDialogueBeat, hud.hardcoreEvilSpeechVisible, lang]);

  const controlTriggerRef = useRef<{
    left: () => void;
    right: () => void;
    jump: () => void;
    roll: () => void;
    wheelie?: () => void;
    bite?: () => void;
    throwPizza?: () => void;
    activatePower?: (powerId: PowerUpId) => boolean;
    deliverFortyPizzas?: () => { remainingPizzas: number; triggeredFinale: boolean };
    setHoldLeft?: (down: boolean) => void;
    setHoldRight?: (down: boolean) => void;
    setHoldWheelie?: (down: boolean) => void;
    setHoldJump?: (down: boolean) => void;
  } | null>(null);

  const shareToastTimerRef = useRef<number | null>(null);
  const restartMusicTimerRef = useRef<number | null>(null);
  const langRef = useRef(lang);
  langRef.current = lang;
  const rankingStateRef = useRef(rankingState);
  rankingStateRef.current = rankingState;

  const showQuickToast = useCallback((msg: string) => {
    setShareToast(msg);
    if (shareToastTimerRef.current !== null) {
      window.clearTimeout(shareToastTimerRef.current);
    }
    shareToastTimerRef.current = window.setTimeout(() => {
      shareToastTimerRef.current = null;
      setShareToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const handleSelectControlScheme = useCallback(
    (scheme: GameplayControlScheme, resumeAfter = false) => {
      sound.playUiClick('confirm');
      saveControlScheme(scheme);
      setControlScheme(scheme);
      if (resumeAfter) {
        setShowFirstControlChoiceModal(false);
        startTimeRef.current = Date.now();
        setPhase('playing');
        setRunNonce((prev) => prev + 1);
      }
      showQuickToast(
        scheme === 'drag'
          ? tr('👆 Controle por Arrasto ativado! Troque quando quiser em Configurações.')
          : tr('🕹️ Controle por Botões ativado! Troque quando quiser em Configurações.')
      );
    },
    [showQuickToast]
  );

  // Sincroniza usuário e storage
  useEffect(() => {
    setPowerInventory(loadPowerInventory(storage.getCurrentUser()?.id));
    const unsub = storage.subscribe(() => {
      const cu = storage.getCurrentUser();
      setCurrentUser(cu);
      setPowerInventory(loadPowerInventory(cu?.id));
      if (cu) {
        setSelectedProfilePhoto(storage.getResolvedProfilePhoto(cu));
        setUserCoins(isInfiniteMoneyUser(cu) ? 999999999 : (cu.ossoCoins ?? 0));
      } else {
        setUserCoins(0);
      }
    });
    return unsub;
  }, []);

  // Não bloqueia mais o lobby com cadastro obrigatório: jogador pode correr direto sem cadastrar ou entrar como Convidado
  useEffect(() => {
    if (promptedInitialAuthRef.current) return;
    promptedInitialAuthRef.current = true;
    void startInSettings;
  }, [startInSettings]);

  // Monitora fullscreen
  useEffect(() => {
    const handleFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  // Música ao fundo com efeito dinâmico de som abafado ("de longe") ao abrir Configurações, Garagem, Loja, Mapas, Ranking ou Pausa!
  useEffect(() => {
    const anyOverlayOpen =
      isSettingsOpen ||
      isSettingsAuthOpen ||
      showSkinsModal ||
      showMapSelectModal ||
      showRankingModal ||
      showTrophiesModal ||
      isGalleryOpen ||
      showMarketingModal ||
      isPhotoSelectorOpen ||
      showExtremeConfirmModal ||
      lockedModeModal !== null ||
      phase === 'paused';
    sound.setDynamicOverlayMuffle(anyOverlayOpen);
    return () => {
      sound.setDynamicOverlayMuffle(false);
    };
  }, [
    isSettingsOpen,
    isSettingsAuthOpen,
    showSkinsModal,
    showMapSelectModal,
    showRankingModal,
    showTrophiesModal,
    isGalleryOpen,
    showMarketingModal,
    isPhotoSelectorOpen,
    showExtremeConfirmModal,
    lockedModeModal,
    phase,
  ]);

  const toggleFullscreen = () => {
    sound.playClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleHudUpdate = useCallback((snap: HudSnapshot) => {
    setHudSnapshot(snap);

    const pizzaNonce = snap.lastPizzaDeliveredNonce ?? 0;
    if (pizzaNonce <= 0) {
      lastPizzaNonceRef.current = 0;
    } else if (pizzaNonce !== lastPizzaNonceRef.current) {
      lastPizzaNonceRef.current = pizzaNonce;
      const delivered = snap.pizzasDelivered ?? 1;
      const goal = snap.pizzaMissionGoal ?? 80;
      setDeliveryProgressPopup({ delivered, goal, id: pizzaNonce });
      if (deliveryProgressTimerRef.current !== null) {
        window.clearTimeout(deliveryProgressTimerRef.current);
      }
      deliveryProgressTimerRef.current = window.setTimeout(() => {
        setDeliveryProgressPopup(null);
        deliveryProgressTimerRef.current = null;
      }, 1800);

      if (pizzaBadgeTimerRef.current !== null) window.clearTimeout(pizzaBadgeTimerRef.current);
      setPizzaDeliveredBadge(pizzaNonce);
      pizzaBadgeTimerRef.current = window.setTimeout(() => {
        setPizzaDeliveredBadge(null);
        pizzaBadgeTimerRef.current = null;
      }, 1450);
    }

    const biteRes = snap.biteLastResult;
    if (biteRes) {
      if (biteRes.nonce <= 0) {
        lastBiteNonceRef.current = 0;
      } else if (biteRes.nonce !== lastBiteNonceRef.current) {
        lastBiteNonceRef.current = biteRes.nonce;
        const q = biteRes.quality;
        if (q === 'perfect' || q === 'good' || q === 'weak') {
          if (blueFlashTimerRef.current !== null) window.clearTimeout(blueFlashTimerRef.current);
          patchTransientFxState({ blueHitFlash: { id: Date.now(), quality: q } });
          blueFlashTimerRef.current = window.setTimeout(() => {
            patchTransientFxState({ blueHitFlash: null });
            blueFlashTimerRef.current = null;
          }, 310);
        }
        const labelMap: Record<'perfect' | 'good' | 'weak' | 'miss', string> = {
          perfect: '🎯 MORDIDA PERFEITA! -2 CORAÇÕES NO MOTOBOY!',
          good: '⚡ BOA MORDIDA! -1 CORAÇÃO NO MOTOBOY!',
          weak: '🦷 PEGOU DE RASPÃO! -1 CORAÇÃO!',
          miss: '💨 ERROU O TEMPO! MOTOBOY ESCAPOU!',
        };
        if (biteBadgeTimerRef.current !== null) window.clearTimeout(biteBadgeTimerRef.current);
        patchTransientFxState({
          biteFeedbackBadge: { id: Date.now(), text: labelMap[q], tone: q },
        });
        biteBadgeTimerRef.current = window.setTimeout(() => {
          patchTransientFxState({ biteFeedbackBadge: null });
          biteBadgeTimerRef.current = null;
        }, 1350);
      }
    }

    const dodgeNonce = snap.dodgeSuccessNonce ?? 0;
    if (dodgeNonce > 0 && dodgeNonce !== lastDodgeNonceRef.current) {
      lastDodgeNonceRef.current = dodgeNonce;
      if (dodgeBadgeTimerRef.current !== null) window.clearTimeout(dodgeBadgeTimerRef.current);
      patchTransientFxState({ dodgeFeedbackBadge: Date.now() });
      dodgeBadgeTimerRef.current = window.setTimeout(() => {
        patchTransientFxState({ dodgeFeedbackBadge: null });
        dodgeBadgeTimerRef.current = null;
      }, 1350);
    }

    const damageNonce = snap.damageScreenFlashNonce ?? 0;
    if (damageNonce <= 0) {
      lastDamageFlashNonceRef.current = 0;
    } else if (damageNonce !== lastDamageFlashNonceRef.current) {
      lastDamageFlashNonceRef.current = damageNonce;
      if (redDamageFlashTimerRef.current !== null) window.clearTimeout(redDamageFlashTimerRef.current);
      patchTransientFxState({ redDamageFlash: Date.now() });
      redDamageFlashTimerRef.current = window.setTimeout(() => {
        patchTransientFxState({ redDamageFlash: null });
        redDamageFlashTimerRef.current = null;
      }, 340);
    }

    const soulNonce = snap.soulLiberatedNonce ?? 0;
    if (soulNonce <= 0) {
      lastSoulLiberatedNonceRef.current = 0;
    } else if (soulNonce !== lastSoulLiberatedNonceRef.current) {
      lastSoulLiberatedNonceRef.current = soulNonce;
      if (soulLiberatedTimerRef.current !== null) window.clearTimeout(soulLiberatedTimerRef.current);
      patchTransientFxState({ soulLiberatedBadge: Date.now() });
      soulLiberatedTimerRef.current = window.setTimeout(() => {
        patchTransientFxState({ soulLiberatedBadge: null });
        soulLiberatedTimerRef.current = null;
      }, 2200);
    }

    setHud((prev) => (hasRootHudStructureChanged(prev, snap) ? snap : prev));
  }, []);

  const handleSceneReady = useCallback(() => {
    setInitialLoadProgress(100);
    isSceneReadyRef.current = true;
    setIsSceneReady(true);
    if (initialLoaderTimerRef.current !== null) {
      window.clearTimeout(initialLoaderTimerRef.current);
    }
    initialLoaderTimerRef.current = window.setTimeout(() => {
      initialLoaderTimerRef.current = null;
      setShowInitialLoader(false);
      window.setTimeout(() => {
        if (typeof (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback === 'function') {
          (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback(
            () => prewarmShowroomWebGLIdle(),
            { timeout: 600 }
          );
        } else {
          prewarmShowroomWebGLIdle();
        }
      }, 120);
    }, 360);
  }, []);

  useEffect(() => {
    if (!showInitialLoader || isSceneReady) return;
    const safetyId = window.setTimeout(() => {
      if (!isSceneReadyRef.current) {
        handleSceneReady();
      }
    }, 4200);
    return () => window.clearTimeout(safetyId);
  }, [showInitialLoader, isSceneReady, handleSceneReady]);

  const activeUnlockedTrophyId = trophyUnlockQueue[0]?.id ?? null;
  useEffect(() => {
    if (!activeUnlockedTrophyId) return;
    try {
      confetti({
        particleCount: 75,
        spread: 86,
        origin: { y: 0.46 },
        colors: ['#fde047', '#f59e0b', '#fbbf24', '#38bdf8', '#ffffff'],
      });
    } catch {}
    const tid = window.setTimeout(() => {
      setTrophyUnlockQueue((prev) => prev.slice(1));
    }, 4400);
    return () => window.clearTimeout(tid);
  }, [activeUnlockedTrophyId]);

  useEffect(() => {
    return () => {
      if (seLascouTimerRef.current !== null) window.clearTimeout(seLascouTimerRef.current);
      if (lensSplashTimerRef.current !== null) window.clearTimeout(lensSplashTimerRef.current);
      if (lensBlurTimerRef.current !== null) window.clearTimeout(lensBlurTimerRef.current);
      if (lobbyExitTimerRef.current !== null) window.clearTimeout(lobbyExitTimerRef.current);
      if (blueFlashTimerRef.current !== null) window.clearTimeout(blueFlashTimerRef.current);
      if (redDamageFlashTimerRef.current !== null) window.clearTimeout(redDamageFlashTimerRef.current);
      if (soulLiberatedTimerRef.current !== null) window.clearTimeout(soulLiberatedTimerRef.current);
      if (biteBadgeTimerRef.current !== null) window.clearTimeout(biteBadgeTimerRef.current);
      if (dodgeBadgeTimerRef.current !== null) window.clearTimeout(dodgeBadgeTimerRef.current);
      if (pizzaBadgeTimerRef.current !== null) window.clearTimeout(pizzaBadgeTimerRef.current);
      if (deliveryProgressTimerRef.current !== null) window.clearTimeout(deliveryProgressTimerRef.current);
      if (powerHudNoticeTimerRef.current !== null) window.clearTimeout(powerHudNoticeTimerRef.current);
      if (deniedPurchaseTimerRef.current !== null) window.clearTimeout(deniedPurchaseTimerRef.current);
      if (cashPopTimerRef.current !== null) window.clearTimeout(cashPopTimerRef.current);
      if (vehiclePassBlurTimerRef.current !== null) window.clearTimeout(vehiclePassBlurTimerRef.current);
      if (extremeSlashTimerRef.current !== null) window.clearTimeout(extremeSlashTimerRef.current);
      if (initialLoaderTimerRef.current !== null) window.clearTimeout(initialLoaderTimerRef.current);
      if (shareToastTimerRef.current !== null) window.clearTimeout(shareToastTimerRef.current);
      if (restartMusicTimerRef.current !== null) window.clearTimeout(restartMusicTimerRef.current);
    };
  }, []);

  const updateStripRange = useCallback(
    (
      el: HTMLDivElement,
      totalCount: number,
      setRange: React.Dispatch<React.SetStateAction<{ start: number; end: number }>>
    ) => {
      const cardPitch = window.innerWidth < 640 ? 174 : 204;
      const startIdx = Math.max(0, Math.floor(el.scrollLeft / cardPitch));
      const visibleCards = Math.max(2, Math.ceil(el.clientWidth / cardPitch));
      const endIdx = Math.min(totalCount - 1, startIdx + visibleCards);
      setRange((prev) =>
        prev.start === startIdx && prev.end === endIdx ? prev : { start: startIdx, end: endIdx }
      );
    },
    []
  );

  const handleMotoStripScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      updateStripRange(e.currentTarget, MOTORCYCLES_CATALOG.length, setMotoPrefetchRange);
    },
    [updateStripRange]
  );

  const handleMotoboyStripScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      updateStripRange(e.currentTarget, MOTOBOYS_CATALOG.length, setMotoboyPrefetchRange);
    },
    [updateStripRange]
  );

  const handleCarameloStripScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      updateStripRange(e.currentTarget, CARAMELO_CATALOG.length, setCarameloPrefetchRange);
    },
    [updateStripRange]
  );

  // Animação letra por letra (Typewriter) + Voz de Monstro (Character Chatter / Gibberish Voice) no modal do Modo Extremo!
  const EXTREME_DEVIL_SPEECH = pick({
    pt: 'AÍ, VACILÃO! VOCÊ TEM ESSA CORAGEM MESMO DE SEGUIR?',
    en: 'HEY, PUNK! DO YOU REALLY HAVE THE GUTS TO KEEP GOING?',
    es: '¡EY, COBARDE! ¿DE VERDAD TIENES EL VALOR DE SEGUIR ADELANTE?',
    ja: 'おい、ビビり！本当にこの先へ進む度胸があるのか！？',
  });
  useEffect(() => {
    if (!showExtremeConfirmModal) {
      setExtremeTypedChars(0);
      return;
    }
    setExtremeTypedChars(0);
    sound.playMonsterIntroGrowl();

    let currentIdx = 0;
    let timeoutId: number | null = null;
    let cancelled = false;

    const stepChar = () => {
      if (cancelled) return;
      currentIdx += 1;
      setExtremeTypedChars(currentIdx);
      const ch = EXTREME_DEVIL_SPEECH[currentIdx - 1] || '';
      if (ch.trim().length > 0 && ch !== ',') {
        sound.playMonsterChatterBlip(currentIdx, ch);
      }
      if (currentIdx < EXTREME_DEVIL_SPEECH.length) {
        const delay = ch === '!' || ch === ',' ? 145 : ch === ' ' ? 26 : 42;
        timeoutId = window.setTimeout(stepChar, delay);
      }
    };

    timeoutId = window.setTimeout(stepChar, 220);
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [showExtremeConfirmModal, EXTREME_DEVIL_SPEECH]);

  const handleGameOver = useCallback((finalSnap: HudSnapshot, crashVehicleName?: string) => {
    sound.setInGameplay(false);
    const upperReason = (crashVehicleName || '').toUpperCase();
    const missionFlag = upperReason.includes('MISSÃO CONCLUÍDA');
    const victoryFlag = missionFlag || upperReason.includes('VITÓRIA');

    // Calcula estrelas dinâmicas (0 a 10) considerando entregas, batidas, mordidas e resultado
    try {
      const activeDiffKey = (localStorage.getItem('caramelo_difficulty_v2') || difficultyStateRef.current || difficulty) as DifficultyStarKey;
      const starReport = computeRunStarsEvaluation({
        finalSnap,
        playMode: playModeRef.current,
        difficulty: activeDiffKey,
        isVictory: victoryFlag,
      });
      setLastRunStarSummary(starReport);

      if (
        (activeDiffKey === 'easy' ||
          activeDiffKey === 'medium' ||
          activeDiffKey === 'hard' ||
          activeDiffKey === 'extreme' ||
          activeDiffKey === 'infinite') &&
        starReport.stars > 0
      ) {
        setDifficultyStars((prev) => {
          const nextVal = Math.max(prev[activeDiffKey] || 0, starReport.stars);
          if (nextVal === prev[activeDiffKey]) return prev;
          const next = { ...prev, [activeDiffKey]: nextVal };
          try {
            localStorage.setItem('caramelo_difficulty_stars_v2', JSON.stringify(next));
          } catch {}
          return next;
        });
      }
    } catch {}

    const activeDiffForFinale = (localStorage.getItem('caramelo_difficulty_v2') || difficultyStateRef.current || difficulty) as string;
    const hardcoreVictoryFlag =
      victoryFlag &&
      activeDiffForFinale === 'extreme' &&
      (playModeRef.current === 'moto' || upperReason.includes('PORTAL DO INFERNO'));

    setIsMissionCompletedVictory(missionFlag);
    setIsRunVictory(victoryFlag);
    setIsHardcoreFinaleVictory(hardcoreVictoryFlag);
    // Mostra primeiro o Painel de Vitória ou Painel de Derrota; ao clicar em PRÓXIMO abre a Tela de Records!
    setGameOverPanelTab('vitorias');
    setFinalSummary(finalSnap);
    const isInfernoMatch = active3DMapIdRef.current === 'inferno' || activeDiffForFinale === 'extreme';
    setGameOverImage(
      hardcoreVictoryFlag
        ? getNextGameOverImage(HARDCORE_VICTORY_IMAGES)
        : isInfernoMatch
          ? getNextGameOverImage(INFERNO_DEFEAT_IMAGES)
          : getNextGameOverImage(),
    );

    // Item 13: Avalia progresso competitivo da partida (Troféus, Missões e Subida de Patente)
    try {
      const sbRun = streetBillsRef.current;
      const runMoneyTotal = sbRun.n10 * 10 + sbRun.n50 * 50 + sbRun.n100 * 100 + sbRun.n200 * 200;
      const rankRes = evaluateMatchCompetitiveProgress(rankingStateRef.current, {
        mode: playModeRef.current,
        isVictory: victoryFlag,
        score: Math.floor(finalSnap.score),
        distance: Math.floor(finalSnap.distance),
        hpLeft: finalSnap.hp ?? 0,
        pizzasDelivered: finalSnap.pizzasDelivered ?? 0,
        dodgeCount: Math.max(0, Math.floor(finalSnap.dodgeSuccessNonce ?? 0)),
        cashEarnedInRun: runMoneyTotal,
        maxPickupCombo: Math.max(finalSnap.combo ?? 0, finalSnap.pickupComboCount ?? 0),
        bonesCollected: finalSnap.bonesCollected ?? 0,
        bitesLanded: Math.max(0, 10 - (finalSnap.targetMotoboyHp ?? 10)),
        motoboysDefeated: finalSnap.motoboysDefeated ?? (victoryFlag && playModeRef.current === 'caramelo' ? 1 : 0),
        perfectBitesCount: finalSnap.perfectBitesCount ?? 0,
        vehicleHitsTaken: finalSnap.vehicleHitsTaken ?? 0,
      });
      rankingStateRef.current = rankRes.nextState;
      setRankingState(rankRes.nextState);
    } catch {}

    // Avalia e desbloqueia Troféus dinâmicos da partida (Hardcore 80 almas, Sem perder vida, Praia, Caramelo)
    try {
      const trophyMode = playModeRef.current;
      const trophyDiff = (localStorage.getItem('caramelo_difficulty_v2') || difficultyStateRef.current || 'easy') as GameDifficulty;
      const trophyMap = active3DMapIdRef.current;
      const trophyPizzas = finalSnap.pizzasDelivered ?? 0;
      const trophySouls = finalSnap.soulsSaved ?? trophyPizzas;
      const evalRes = evaluateMatchTrophies(trophiesStoreRef.current, {
        playMode: trophyMode,
        difficulty: trophyDiff,
        mapId: trophyMap,
        isVictory: victoryFlag,
        isHardcoreFinaleVictory: hardcoreVictoryFlag,
        hpLeft: finalSnap.hp ?? 0,
        maxHp: finalSnap.maxHp ?? getInitialLivesForDifficulty(trophyDiff),
        soulsSaved: trophySouls,
        pizzasDelivered: trophyPizzas,
        vehicleHitsTaken: finalSnap.vehicleHitsTaken ?? 0,
        dogBitesTaken: finalSnap.dogBitesTaken ?? 0,
        revivesUsedInRun: finalSnap.revivesUsedInRun ?? 0,
        motoboysDefeated: finalSnap.motoboysDefeated ?? (victoryFlag && trophyMode === 'caramelo' ? 1 : 0),
        distance: Math.floor(finalSnap.distance),
        bonesCollected: finalSnap.bonesCollected ?? 0,
        maxCombo: Math.max(finalSnap.combo ?? 1, finalSnap.maxPickupCombo ?? 0),
        perfectBitesCount: finalSnap.perfectBitesCount ?? 0,
      });
      if (evalRes.newlyUnlocked.length > 0) {
        saveUnlockedTrophies(evalRes.nextStore);
        setTrophiesStore(evalRes.nextStore);
        setTrophyUnlockQueue((prev) => {
          const existingIds = new Set(prev.map((item) => item.id));
          const fresh = evalRes.newlyUnlocked.filter((item) => !existingIds.has(item.id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
        const names = evalRes.newlyUnlocked.map((t) => getLocalizedTrophy(t, langRef.current).title).join(', ');
        showQuickToast(`🏆 ${tr('Troféu liberado')}: ${names}!`);
      }
    } catch {}
    setGameOverReason(
      missionFlag && upperReason.includes('PORTAL DO INFERNO')
        ? tr('🔥 MISSÃO HARDCORE CONCLUÍDA! PORTAL DO INFERNO FECHADO & ALMAS NO CÉU!')
        : missionFlag
        ? tr('🍕 MISSÃO CONCLUÍDA! TODAS AS PIZZAS ENTREGUES & FUGA DO CARAMELO!')
        : victoryFlag
        ? tr('🏆 MOTOBOY CAPTURADO PELO CARAMELO!')
        : crashVehicleName
        ? `${tr('FIM DE ROTA')}: ${crashVehicleName.toUpperCase()}`
        : tr('ACIDENTE NA CONTRAMÃO DA VILA!'),
    );

    if (victoryFlag) {
      confetti({ particleCount: 95, spread: 92, origin: { y: 0.55 } });
      const activeDiff = (localStorage.getItem('caramelo_difficulty_v2') || difficulty) as string;
      const finishedPlayMode = playModeRef.current || getSavedPlayMode();
      if (activeDiff === 'hard') {
        setUnlockedHardcore(true);
        try {
          localStorage.setItem('caramelo_unlocked_hardcore', 'true');
        } catch {}
        showQuickToast(tr('🔥 MODO HARDCORE (EXTREMO) DESBLOQUEADO!'));
      } else if (activeDiff === 'extreme') {
        let prevCleared = false;
        try {
          prevCleared = localStorage.getItem('caramelo_hardcore_cleared_v1') === 'true';
        } catch {}
        setUnlockedInfinite(true);
        setHardcoreCleared(true);
        try {
          const cuId = storage.getCurrentUser()?.id || 'guest';
          localStorage.setItem(`caramelo_hardcore_cleared_user_${cuId}`, 'true');
          localStorage.setItem('caramelo_unlocked_infinite', 'true');
          localStorage.setItem('caramelo_hardcore_cleared_v1', 'true');
          if (finishedPlayMode === 'moto') {
            localStorage.setItem('caramelo_hardcore_cleared_moto_v1', 'true');
          } else {
            localStorage.setItem('caramelo_hardcore_cleared_caramelo_v1', 'true');
          }
        } catch {}
        if (!prevCleared) {
          showQuickToast(
            tr('🔥 HARDCORE ZERADO! Caramelo do Mau e Modo Infinito liberados em todos os modos!'),
          );
        } else {
          showQuickToast(tr('♾️ MODO INFINITO E CARAMELO DO MAU LIBERADOS EM TODOS OS MODOS!'));
        }
      }
    }

    // Atualiza estatísticas persistentes do Novo Painel de Vitórias (Item 10)
    const runDelivered = finalSnap.pizzasDelivered ?? 0;
    setDeliveryMissionStats((prev) => {
      const nextTotal = prev.totalDeliveredAllTime + runDelivered;
      const nextBestRun = Math.max(prev.bestDeliveredInRun, runDelivered);
      const nextMissions = prev.missionsCompleted + (missionFlag ? 1 : 0);
      const nextBestPerf = Math.max(prev.bestPerformanceScore, Math.floor(finalSnap.score));
      try {
        localStorage.setItem('caramelo_total_pizzas_v1', String(nextTotal));
        localStorage.setItem('caramelo_best_pizzas_run_v1', String(nextBestRun));
        localStorage.setItem('caramelo_missions_done_v1', String(nextMissions));
        localStorage.setItem('caramelo_best_mission_score_v1', String(nextBestPerf));
      } catch {}
      return {
        totalDeliveredAllTime: nextTotal,
        bestDeliveredInRun: nextBestRun,
        missionsCompleted: nextMissions,
        bestPerformanceScore: nextBestPerf,
      };
    });

    // Item 7: Se o player morrer (!victoryFlag), perde metade (50%) do dinheiro coletado na partida para ser justo!
    const sb = streetBillsRef.current;
    const isInfEnd = difficultyStateRef.current === 'infinite';
    const rawN10 = sb.n10 + (victoryFlag ? Math.max(1, finalSnap.coins + Math.floor(finalSnap.distance / 45)) : 0);
    const rawN50 = sb.n50 + (victoryFlag ? Math.floor(finalSnap.distance / 155) + Math.floor(finalSnap.combo / 4) : 0);
    const rawN100 = isInfEnd
      ? 0
      : sb.n100 + (victoryFlag ? Math.floor(finalSnap.score / 950) + (missionFlag ? 3 : 0) : 0);
    const rawN200 = isInfEnd ? 0 : sb.n200 + (missionFlag ? 1 : 0);
    const rawTotal =
      rawN10 * 10 + rawN50 * 50 + rawN100 * 100 + rawN200 * 200 || streetCashCollectedRef.current;

    const earnedHardcoreScaled = Math.min(2, Math.floor(Math.max(0, finalSnap.score) / 3500));
    const n10 = 0;
    const n50 = 0;
    const n100 = 0;
    const n200 = 0;
    const total = earnedHardcoreScaled;
    setEarnedRunMoney({ n10, n50, n100, n200, total });
    resetRunCashState();
    resetTransientFxState();

    // Transição dramática antes de abrir o Painel de Records / Painel de Vitórias
    if (seLascouTimerRef.current !== null) {
      window.clearTimeout(seLascouTimerRef.current);
    }
    if (hardcoreVictoryFlag) {
      setShowSeLascouTransition(false);
    } else {
      setShowSeLascouTransition(true);
      seLascouTimerRef.current = window.setTimeout(() => {
        setShowSeLascouTransition(false);
        seLascouTimerRef.current = null;
      }, 1750);
    }

    setPhase('gameover');

    try {
      const duracaoSegundos = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
      storage.submitGameScore(
        Math.floor(finalSnap.score),
        finalSnap.combo,
        finalSnap.housesPassed,
        duracaoSegundos,
        { n10, n50, n100, n200 },
      );
      const cu = storage.getCurrentUser();
      setCurrentUser(cu);
      if (cu?.ossoCoins !== undefined) {
        setUserCoins(cu.ossoCoins);
      } else {
        setUserCoins((c) => c + total);
      }
    } catch (e) {
      console.warn('Erro ao salvar progresso:', e);
    }
  }, []);

  // 🎨 Gera um "Share Card" combinando a foto de Game Over + resultados da corrida
  const generateShareCardFile = useCallback(
    async (
      imgUrl: string,
      lines: string[],
      filename = 'caramelo_vila_tropical.jpg',
    ): Promise<File | null> => {
      try {
        let srcBlob: Blob;
        if (imgUrl.startsWith('data:')) {
          const [header, b64] = imgUrl.split(',');
          const mime = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
          const bstr = atob(b64);
          const u8 = new Uint8Array(bstr.length);
          for (let i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
          srcBlob = new Blob([u8], { type: mime });
        } else {
          const fullUrl = imgUrl.startsWith('http')
            ? imgUrl
            : `${window.location.origin}${imgUrl.startsWith('/') ? '' : '/'}${imgUrl}`;
          srcBlob = await fetch(fullUrl).then((r) => r.blob());
        }

        const bmp = await createImageBitmap(srcBlob);
        const W = bmp.width || 600;
        const H = bmp.height || 600;
        const BANNER = Math.round(H * 0.24);

        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H + BANNER;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.fillStyle = '#0d0d0d';
        ctx.fillRect(0, 0, W, canvas.height);
        ctx.drawImage(bmp, 0, 0, W, H);

        ctx.fillStyle = 'rgba(18, 8, 3, 0.96)';
        ctx.fillRect(0, H, W, BANNER);

        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, H, W, 5);

        const fontSize = Math.max(15, Math.round(W / 23));
        const smallFontSize = Math.max(12, Math.round(W / 31));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const totalLines = lines.length;
        const lineH = BANNER / (totalLines + 1);
        lines.forEach((line, i) => {
          const isFirst = i === 0;
          ctx.font = `bold ${isFirst ? fontSize : smallFontSize}px 'Fredoka', 'Arial Rounded MT Bold', Arial, sans-serif`;
          ctx.fillStyle = isFirst ? '#fde047' : '#f3f4f6';
          ctx.shadowColor = 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = 4;
          ctx.fillText(line, W / 2, H + lineH * (i + 1), W - 24);
        });
        ctx.shadowBlur = 0;

        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, 'image/jpeg', 0.93),
        );
        if (!blob) return null;
        return new File([blob], filename, { type: 'image/jpeg' });
      } catch (err) {
        console.warn('[ShareCard] Erro ao gerar card:', err);
        return null;
      }
    },
    [],
  );

  const downloadFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, []);

  const buildShareLinesAndText = useCallback(() => {
    const pts = Math.floor(finalSummary?.score || 0);
    const dist = Math.floor(finalSummary?.distance || 0);
    const spd = Math.round(finalSummary?.speed || 60);
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://gamefy.net.br';
    const cardLines = [
      `🏍️ ${pts.toLocaleString(intlLocale)} ${tr('PTS')} • ${dist}m • ${spd} km/h`,
      `${gameOverReason || tr('VILA TROPICAL GRAU & MOTOS 3D')}`,
      `${tr('Jogue agora')}: ${shareUrl}`,
    ];
    const shareText = `${tr('Fiz')} ${pts.toLocaleString(intlLocale)} ${tr('pontos')} (${dist}m @ ${spd} km/h) — Caramelo Run! 🏍️🔥 ${shareUrl}`;
    return { cardLines, shareText, shareUrl };
  }, [finalSummary, gameOverReason, intlLocale, tr]);

  const handleWhatsAppShare = useCallback(async () => {
    sound.playClick();
    const { cardLines, shareText } = buildShareLinesAndText();
    if (gameOverImage && navigator.share) {
      const card = await generateShareCardFile(gameOverImage, cardLines, 'caramelo_zap.jpg');
      if (card && navigator.canShare?.({ files: [card] })) {
        try {
          await navigator.share({ files: [card], text: shareText, title: 'Vila Tropical 3D' });
          return;
        } catch {}
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    showQuickToast(tr('📲 Abrindo WhatsApp para compartilhar!'));
  }, [buildShareLinesAndText, gameOverImage, generateShareCardFile, showQuickToast, tr]);

  const handleInstagramShare = useCallback(async () => {
    sound.playClick();
    const { cardLines, shareText } = buildShareLinesAndText();
    if (gameOverImage) {
      const card = await generateShareCardFile(gameOverImage, cardLines, 'caramelo_stories.jpg');
      if (card) {
        if (navigator.share && navigator.canShare?.({ files: [card] })) {
          try {
            await navigator.share({ files: [card], text: shareText, title: 'Stories Vila Tropical' });
            return;
          } catch {}
        }
        downloadFile(card);
        showQuickToast(tr('📸 Card salvo! Publique nos Stories do Instagram!'));
        return;
      }
    }
    showQuickToast(tr('📸 Prepare seu print para os Stories!'));
  }, [buildShareLinesAndText, downloadFile, gameOverImage, generateShareCardFile, showQuickToast, tr]);

  const handleDownloadImage = useCallback(async () => {
    sound.playClick();
    const { cardLines } = buildShareLinesAndText();
    if (gameOverImage) {
      const card = await generateShareCardFile(gameOverImage, cardLines, 'selfie_quebrada_3d.jpg');
      if (card) {
        downloadFile(card);
        showQuickToast(tr('📥 Foto com placar salva no seu dispositivo!'));
        return;
      }
    }
    showQuickToast(tr('⚠️ Não foi possível salvar a imagem.'));
  }, [buildShareLinesAndText, downloadFile, gameOverImage, generateShareCardFile, showQuickToast, tr]);

  const handleNativeShare = useCallback(async () => {
    sound.playClick();
    const { cardLines, shareText, shareUrl } = buildShareLinesAndText();
    if (gameOverImage && navigator.share) {
      const card = await generateShareCardFile(gameOverImage, cardLines, 'caramelo_share.jpg');
      try {
        if (card && navigator.canShare?.({ files: [card] })) {
          await navigator.share({ files: [card], title: 'Vila Tropical 3D', text: shareText });
          return;
        }
        await navigator.share({ title: 'Vila Tropical 3D', text: shareText, url: shareUrl });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showQuickToast(tr('🔗 Placar + Link copiados! Cole onde quiser!'));
    } catch {
      showQuickToast(`${tr('🔗 Compartilhe:')} ${shareUrl}`);
    }
  }, [buildShareLinesAndText, gameOverImage, generateShareCardFile, showQuickToast, tr]);

  const requireRegisteredToPlay = useCallback((): boolean => {
    const cu = storage.getCurrentUser();
    if (cu) return true;
    // Permite jogar direto sem cadastrar: cria automaticamente uma sessão local de Convidado
    const guest = storage.loginAsGuest();
    setCurrentUser(guest);
    setSelectedProfilePhoto(storage.getResolvedProfilePhoto(guest));
    setUserCoins(guest.ossoCoins ?? 0);
    showQuickToast(`🐕 ${tr('Jogando sem cadastro como Convidado')} (@${guest.nickname})!`);
    return true;
  }, [showQuickToast, tr]);

  const startGame = useCallback(
    (overrideMapId?: MapId) => {
      if (!requireRegisteredToPlay()) return;
      const targetMap =
        overrideMapId ?? (difficulty === 'extreme' ? 'inferno' : selectedMapId);
      const resolvedPlayMode: PlayMode = playMode;
      if (overrideMapId && overrideMapId !== selectedMapId) {
        setSelectedMapId(overrideMapId);
        try {
          localStorage.setItem('caramelo_selected_map_id', overrideMapId);
        } catch {}
      }
      sound.setPlayerPlayMode(resolvedPlayMode);
      sound.warmUpWebAudio();
      if (targetMap === 'inferno' && resolvedPlayMode === 'moto') {
        sound.preloadHardcoreFinaleAudio();
        const thumbSrc = motoboy3DThumbs[equippedMotoboyId];
        for (const src of ['/images/caramelo_mal_bravo.jpg', thumbSrc]) {
          if (!src) continue;
          try {
            const preImg = new Image();
            preImg.src = src;
            preImg.decode?.().catch(() => {});
          } catch {}
        }
      }
      sound.setInGameplay(true);
      sound.setActiveMap(targetMap);
      sound.playUiClick('confirm');
      if (!sound.isMapGameplayTrackPlaying(targetMap)) {
        sound.startMusic(true);
      }
    if (seLascouTimerRef.current !== null) {
      window.clearTimeout(seLascouTimerRef.current);
      seLascouTimerRef.current = null;
    }
    if (lobbyExitTimerRef.current !== null) {
      window.clearTimeout(lobbyExitTimerRef.current);
      lobbyExitTimerRef.current = null;
    }
    setShowSeLascouTransition(false);
    setIsRunVictory(false);
    setIsHardcoreFinaleVictory(false);
    setPizzaDeliveredBadge(null);
    setDeliveryProgressPopup(null);
    lastBiteNonceRef.current = 0;
    lastDodgeNonceRef.current = 0;
    lastPizzaNonceRef.current = 0;
    startTimeRef.current = Date.now();
    streetCashCollectedRef.current = 0;
    streetBillsRef.current = { n10: 0, n50: 0, n100: 0, n200: 0 };
    resetRunCashState();
    resetTransientFxState();
    setFinalSummary(null);
    setShareToast(null);
    setMenuSessionNonce((prev) => prev + 1);
    setRunNonce((prev) => prev + 1);
    setLobbyExiting(true);
    setGameState('PLAYING');
    if (!hasChosenControlScheme()) {
      setShowFirstControlChoiceModal(true);
      setPhase('paused');
    } else {
      setShowFirstControlChoiceModal(false);
      setPhase('playing');
    }
    lobbyExitTimerRef.current = window.setTimeout(() => {
      setLobbyExiting(false);
      lobbyExitTimerRef.current = null;
    }, 260);
  }, [selectedMapId, difficulty, playMode, requireRegisteredToPlay]);

  const beginMapLoadAndStart = useCallback(
    (targetMap: MapId) => {
      if (!requireRegisteredToPlay()) return;
      for (const tid of mapLoadTimersRef.current) {
        window.clearTimeout(tid);
      }
      mapLoadTimersRef.current = [];

      // Desbloqueia WebAudio/HTMLAudio sincronicamente durante o clique do jogador
      sound.warmUpWebAudio();
      sound.stopMenuMusic(true);

      const resolvedDifficulty =
        targetMap === 'inferno'
          ? difficulty === 'infinite'
            ? 'infinite'
            : 'extreme'
          : difficulty === 'extreme'
          ? 'easy'
          : difficulty;
      if (resolvedDifficulty !== difficulty) {
        setDifficulty(resolvedDifficulty);
        try {
          localStorage.setItem('caramelo_difficulty_v2', resolvedDifficulty);
        } catch {}
      }

      const resolvedPlayMode: PlayMode = playMode;
      sound.setPlayerPlayMode(resolvedPlayMode);

      const nextActiveMapId: MapId =
        resolvedDifficulty === 'extreme'
          ? 'inferno'
          : targetMap;
      const willRemountCanvas = nextActiveMapId !== active3DMapId;
      if (willRemountCanvas) {
        isSceneReadyRef.current = false;
        setIsSceneReady(false);
      }

      setSelectedMapId(targetMap);
      try {
        localStorage.setItem('caramelo_selected_map_id', targetMap);
      } catch {}
      // Inicia a trilha da gameplay no momento exato do clique (evita bloqueio de autoplay após timers)
      sound.setInGameplay(true);
      sound.setActiveMap(nextActiveMapId);
      sound.playUiClick('confirm');
      sound.startMusic(true);
      setShowMapSelectModal(false);
      setShowSkinsModal(false);

      setMapLoadingState({
        active: true,
        progress: 6,
        stepLabel: 'BOT ESCANEANDO CENÁRIO 3D...',
        targetMapId: targetMap,
        fadingOut: false,
      });

      const finishLoadAndEnter = () => {
        for (const tid of mapLoadTimersRef.current) {
          window.clearTimeout(tid);
        }
        mapLoadTimersRef.current = [];
        pendingPrewarmRef.current = null;
        isSceneReadyRef.current = true;
        setIsSceneReady(true);
        setShowInitialLoader(false);
        setMapLoadingState((prev) =>
          prev
            ? {
                ...prev,
                progress: 100,
                stepLabel: 'PRONTO!',
              }
            : null
        );
        startGame(targetMap);
        const tfade = window.setTimeout(() => {
          setMapLoadingState((prev) => (prev ? { ...prev, fadingOut: true } : null));
        }, 120);
        const tdone = window.setTimeout(() => {
          setMapLoadingState(null);
        }, 620);
        mapLoadTimersRef.current.push(tfade, tdone);
      };

      pendingPrewarmRef.current = {
        targetMap,
        finish: finishLoadAndEnter,
        completed: false,
      };
      setPrewarmRequestNonce((n) => n + 1);

      // Timeout de segurança caso o contexto WebGL fique em segundo plano / lento
      const safetyTimer = window.setTimeout(() => {
        if (pendingPrewarmRef.current && !pendingPrewarmRef.current.completed) {
          pendingPrewarmRef.current.completed = true;
          pendingPrewarmRef.current.finish();
        }
      }, 3800);

      mapLoadTimersRef.current = [safetyTimer];
    },
    [active3DMapId, difficulty, playMode, startGame, requireRegisteredToPlay]
  );

  const exitPostGameAudioWithFade = useCallback(() => {
    sound.playClick();
    if (sound.isHardcoreCutsceneTrackPlaying()) {
      sound.fadeOutHardcoreCutsceneAndStartMenu(1400, true);
    } else {
      sound.stopMusic();
      sound.startMenuMusic();
    }
  }, []);

  const restartRun = useCallback(() => {
    sound.setPlayerPlayMode(playMode);
    sound.warmUpWebAudio();
    sound.setInGameplay(true);
    sound.playClick();
    // Se estiver saindo da trilha da cutscene final hardcore para jogar outra, faz fade-out antes da próxima música
    if (sound.isHardcoreCutsceneTrackPlaying()) {
      sound.setHardcoreFinaleMusicStage('fadeout');
      if (restartMusicTimerRef.current !== null) {
        window.clearTimeout(restartMusicTimerRef.current);
      }
      restartMusicTimerRef.current = window.setTimeout(() => {
        restartMusicTimerRef.current = null;
        if (phaseRef.current === 'playing') {
          sound.startMusic(true);
        }
      }, 900);
    } else {
      sound.startMusic(false);
    }
    if (seLascouTimerRef.current !== null) {
      window.clearTimeout(seLascouTimerRef.current);
      seLascouTimerRef.current = null;
    }
    setShowSeLascouTransition(false);
    setIsRunVictory(false);
    setIsHardcoreFinaleVictory(false);
    setPizzaDeliveredBadge(null);
    setDeliveryProgressPopup(null);
    lastBiteNonceRef.current = 0;
    lastDodgeNonceRef.current = 0;
    lastPizzaNonceRef.current = 0;
    startTimeRef.current = Date.now();
    streetCashCollectedRef.current = 0;
    streetBillsRef.current = { n10: 0, n50: 0, n100: 0, n200: 0 };
    resetRunCashState();
    resetTransientFxState();
    setFinalSummary(null);
    setShareToast(null);
    setRunNonce((prev) => prev + 1);
    setGameState('PLAYING');
    if (!hasChosenControlScheme()) {
      setShowFirstControlChoiceModal(true);
      setPhase('paused');
    } else {
      setShowFirstControlChoiceModal(false);
      setPhase('playing');
    }
  }, [playMode]);

  const cashPopTimerRef = useRef<number | null>(null);
  const recordStreetCashGain = useCallback((effAmount: number, denom: CashDenomination, popDurationMs: number) => {
    streetCashCollectedRef.current += effAmount;
    if (denom === 10) streetBillsRef.current.n10 += 1;
    else if (denom === 50) streetBillsRef.current.n50 += 1;
    else if (denom === 100) streetBillsRef.current.n100 += 1;
    else if (denom === 200) streetBillsRef.current.n200 += 1;

    setRunCashState({
      amount: streetCashCollectedRef.current,
      cashPopActive: true,
      lastCashDenom: denom,
      runBills: { ...streetBillsRef.current },
    });
    if (cashPopTimerRef.current !== null) {
      window.clearTimeout(cashPopTimerRef.current);
    }
    cashPopTimerRef.current = window.setTimeout(() => {
      cashPopTimerRef.current = null;
      setRunCashState((prev) => (prev.cashPopActive ? { ...prev, cashPopActive: false } : prev));
    }, popDurationMs);
  }, []);

  const handleCashCollected = useCallback((amount: number, denomination: CashDenomination) => {
    const isInf = difficultyStateRef.current === 'infinite';
    const effDenom: CashDenomination = isInf ? (denomination >= 50 ? 50 : 10) : denomination;
    const effAmount = isInf ? effDenom : amount;
    recordStreetCashGain(effAmount, effDenom, 360);
  }, [recordStreetCashGain]);

  const handleBoneCollected = useCallback(
    (rewardCoins: number, _kind: 'bone' | 'meat' | 'bite') => {
      const isInf = difficultyStateRef.current === 'infinite';
      const effReward = isInf ? (rewardCoins >= 50 ? 50 : 10) : rewardCoins;
      if (isInf) {
        recordStreetCashGain(effReward, effReward >= 50 ? 50 : 10, 320);
      } else if (effReward >= 200) {
        recordStreetCashGain(effReward, 200, 320);
      } else if (effReward >= 100) {
        recordStreetCashGain(effReward, 100, 320);
      } else if (effReward >= 50) {
        recordStreetCashGain(effReward, 50, 320);
      } else {
        streetCashCollectedRef.current += effReward;
        streetBillsRef.current.n10 += Math.max(1, Math.round(effReward / 10));
        setRunCashState({
          amount: streetCashCollectedRef.current,
          cashPopActive: true,
          lastCashDenom: 10,
          runBills: { ...streetBillsRef.current },
        });
        if (cashPopTimerRef.current !== null) {
          window.clearTimeout(cashPopTimerRef.current);
        }
        cashPopTimerRef.current = window.setTimeout(() => {
          cashPopTimerRef.current = null;
          setRunCashState((prev) => (prev.cashPopActive ? { ...prev, cashPopActive: false } : prev));
        }, 320);
      }
    },
    [recordStreetCashGain],
  );

  const vehiclePassBlurTimerRef = useRef<number | null>(null);

  const handleWaterJetSplash = useCallback((intensity: number) => {
    const clamped = Math.min(1, Math.max(0.45, intensity));
    if (lensSplashTimerRef.current !== null) {
      window.clearTimeout(lensSplashTimerRef.current);
    }
    setTransientFxState((prev) => ({
      ...prev,
      lensSplash: { id: Date.now(), intensity: clamped },
    }));
    lensSplashTimerRef.current = window.setTimeout(() => {
      lensSplashTimerRef.current = null;
      setTransientFxState((prev) => (prev.lensSplash ? { ...prev, lensSplash: null } : prev));
    }, 1850);
  }, []);

  const handleVehiclePassBlur = useCallback((side: 'left' | 'right', intensity: number) => {
    if (vehiclePassBlurTimerRef.current !== null) {
      window.clearTimeout(vehiclePassBlurTimerRef.current);
    }
    setTransientFxState((prev) => ({
      ...prev,
      vehiclePassBlur: {
        id: Date.now() + Math.random(),
        side,
        intensity: Math.min(1, Math.max(0.45, intensity)),
      },
    }));
    vehiclePassBlurTimerRef.current = window.setTimeout(() => {
      vehiclePassBlurTimerRef.current = null;
      setTransientFxState((prev) =>
        prev.vehiclePassBlur ? { ...prev, vehiclePassBlur: null } : prev
      );
    }, 390);
  }, []);

  const handleConfirmAbandon = useCallback(() => {
    sound.stopMusic();
    sound.startMenuMusic();
    if (streetCashCollectedRef.current > 0) {
      try {
        const cu = storage.getCurrentUser();
        if (cu) {
          storage.adjustUserCoins(cu.id, streetCashCollectedRef.current);
          const updated = storage.getCurrentUser();
          if (updated?.ossoCoins !== undefined) setUserCoins(updated.ossoCoins);
        } else {
          setUserCoins((c) => c + streetCashCollectedRef.current);
        }
      } catch {}
    }
    streetCashCollectedRef.current = 0;
    streetBillsRef.current = { n10: 0, n50: 0, n100: 0, n200: 0 };
    resetRunCashState();
    resetTransientFxState();
    setShowFirstControlChoiceModal(false);
    setShowQuitConfirm(false);
    setGameState('IDLE');
    setPhase('title');
    forceMenuCarameloDefault();
  }, [forceMenuCarameloDefault]);

  const togglePause = useCallback(() => {
    if (gameState !== 'PLAYING' || showFirstControlChoiceModal) return;
    sound.playClick();
    setPhase((prev) => (prev === 'playing' ? 'paused' : 'playing'));
  }, [gameState, showFirstControlChoiceModal]);

  const backNavSnapshot = useMemo<BackNavigationSnapshot>(
    () => ({
      gameState,
      phase,
      isLoadingOverlayActive: Boolean(
        mapLoadingState?.active || (showInitialLoader && gameState === 'IDLE' && !isSceneReady)
      ),
      fullscreenImageModalOpen: Boolean(fullscreenImageModal),
      showExtremeConfirmModal,
      lockedModeModalOpen: lockedModeModal !== null,
      showQuitConfirm,
      isSettingsAuthOpen,
      isPhotoSelectorOpen,
      showFirstControlChoiceModal,
      isSettingsOpen,
      showPowersModal,
      showSkinsModal,
      showMapSelectModal,
      showRankingModal,
      showTrophiesModal,
      isGalleryOpen,
      showMarketingModal,
      isStageFullscreen3D,
    }),
    [
      gameState,
      phase,
      mapLoadingState?.active,
      showInitialLoader,
      isSceneReady,
      fullscreenImageModal,
      showExtremeConfirmModal,
      lockedModeModal,
      showQuitConfirm,
      isSettingsAuthOpen,
      isPhotoSelectorOpen,
      showFirstControlChoiceModal,
      isSettingsOpen,
      showPowersModal,
      showSkinsModal,
      showMapSelectModal,
      showRankingModal,
      showTrophiesModal,
      isGalleryOpen,
      showMarketingModal,
      isStageFullscreen3D,
    ]
  );

  const backNavSnapshotRef = useRef<BackNavigationSnapshot>(backNavSnapshot);
  backNavSnapshotRef.current = backNavSnapshot;

  const executeBackAction = useCallback(
    (action: BackNavigationAction) => {
      if (action === 'none') return;
      sound.playClick();
      switch (action) {
        case 'close_fullscreen_image':
          setFullscreenImageModal(null);
          return;
        case 'close_extreme_confirm':
          setShowExtremeConfirmModal(false);
          return;
        case 'close_locked_mode':
          setLockedModeModal(null);
          return;
        case 'close_quit_confirm':
          setShowQuitConfirm(false);
          return;
        case 'close_settings_auth':
          setIsSettingsAuthOpen(false);
          return;
        case 'close_photo_selector':
          setIsPhotoSelectorOpen(false);
          return;
        case 'close_first_control_choice':
          setShowFirstControlChoiceModal(false);
          return;
        case 'close_settings':
          setIsSettingsOpen(false);
          return;
        case 'close_powers':
          setShowPowersModal(false);
          return;
        case 'close_skins':
          setShowSkinsModal(false);
          return;
        case 'close_map_select':
          setShowMapSelectModal(false);
          return;
        case 'close_ranking':
          setShowRankingModal(false);
          return;
        case 'close_trophies':
          setShowTrophiesModal(false);
          return;
        case 'close_gallery':
          setIsGalleryOpen(false);
          return;
        case 'close_marketing':
          setShowMarketingModal(false);
          return;
        case 'close_stage_fullscreen':
          setIsStageFullscreen3D(false);
          return;
        case 'open_pause':
          setIsHoldingJump(false);
          setIsHoldingGrau(false);
          controlTriggerRef.current?.setHoldLeft?.(false);
          controlTriggerRef.current?.setHoldRight?.(false);
          controlTriggerRef.current?.setHoldJump?.(false);
          controlTriggerRef.current?.setHoldWheelie?.(false);
          setPhase('paused');
          return;
        case 'resume_game':
          setPhase('playing');
          return;
        case 'exit_gameover':
          handleConfirmAbandon();
          return;
      }
    },
    [handleConfirmAbandon]
  );

  const armBackGuardIfNeeded = useCallback(() => {
    try {
      if (!shouldArmHistoryBackGuard(backNavSnapshotRef.current)) return;
      if (window.history.state?.carameloBackGuard === true) return;
      window.history.pushState(
        { ...(window.history.state || {}), carameloBackGuard: true },
        '',
        window.location.href
      );
    } catch {
      // Ignore environments restricting history API
    }
  }, []);

  // Mantém uma entrada sentinela no histórico do navegador/Android sempre que estiver jogando ou em alguma área aberta
  useEffect(() => {
    armBackGuardIfNeeded();
  }, [backNavSnapshot, armBackGuardIfNeeded]);

  // Botão Voltar físico do celular / navegador (popstate + backbutton Cordova/Capacitor)
  useEffect(() => {
    const handleHardwareBack = (e?: Event) => {
      const snap = backNavSnapshotRef.current;
      const action = resolveBackNavigationAction(snap);
      if (action === 'none') return;
      if (e && typeof e.preventDefault === 'function') {
        e.preventDefault();
      }
      executeBackAction(action);
      if (willRetainBackGuardAfterAction(snap, action)) {
        try {
          if (window.history.state?.carameloBackGuard !== true) {
            window.history.pushState(
              { ...(window.history.state || {}), carameloBackGuard: true },
              '',
              window.location.href
            );
          }
        } catch {}
      }
    };

    const onPointerGestureArm = () => armBackGuardIfNeeded();
    window.addEventListener('popstate', handleHardwareBack);
    document.addEventListener('backbutton', handleHardwareBack);
    window.addEventListener('pointerdown', onPointerGestureArm, { passive: true });
    return () => {
      window.removeEventListener('popstate', handleHardwareBack);
      document.removeEventListener('backbutton', handleHardwareBack);
      window.removeEventListener('pointerdown', onPointerGestureArm);
    };
  }, [armBackGuardIfNeeded, executeBackAction]);

  // Teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        const action = resolveBackNavigationAction(backNavSnapshotRef.current);
        if (action !== 'none') {
          e.preventDefault();
          executeBackAction(action);
          return;
        }
      }
      if (e.code === 'KeyP' && gameState === 'PLAYING') {
        togglePause();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [executeBackAction, gameState, togglePause]);

  const handleSpendCoins = useCallback((amount: number): boolean => {
    const cu = storage.getCurrentUser();
    if (isInfiniteMoneyUser(cu)) {
      return true; // 👑 Dinheiro Infinito no modo ADM (Valdir, Kelvin, Gui)
    }
    if (userCoins < amount) return false;
    if (cu) {
      storage.adjustUserCoins(cu.id, -amount);
    }
    setUserCoins((c) => Math.max(0, c - amount));
    return true;
  }, [userCoins]);

  const showGarageBanner = useCallback((msg: string) => {
    setGarageStepBanner(msg);
    window.setTimeout(() => {
      setGarageStepBanner((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const triggerPurchaseDenied = useCallback((msg: string) => {
    sound.playCrash();
    setDeniedPurchaseFlash(msg);
    window.setTimeout(() => {
      setDeniedPurchaseFlash((cur) => (cur === msg ? null : cur));
    }, 2400);
  }, [sound]);

  // Ação de Equipar ou Comprar Moto -> Avança Automaticamente para Escolher o Personagem Motoboy!
  const handleEquipOrBuyMoto = (spec: MotorcycleSpec) => {
    sound.playClick();
    const isUnlocked = !spec.price || unlockedMotoIds.includes(spec.id);

    const proceedToMotoboyStep = (motoName: string) => {
      setPlayMode('moto');
      savePlayMode('moto');
      setSelectedGarageMotoboyId(equippedMotoboyId);
      setGarageSection('motoboys');
      showGarageBanner(`🏍️ ${motoName} ${tr('equipada! Agora escolha seu Personagem Motoboy!')}`);
    };

    if (isUnlocked) {
      setEquippedMotoId(spec.id);
      saveEquippedMotoId(spec.id);
      proceedToMotoboyStep(spec.name);
    } else {
      if (handleSpendCoins(spec.price)) {
        const next = [...unlockedMotoIds, spec.id];
        setUnlockedMotoIds(next);
        saveUnlockedMotoIds(next);
        setEquippedMotoId(spec.id);
        saveEquippedMotoId(spec.id);
        proceedToMotoboyStep(spec.name);
      } else {
        triggerPurchaseDenied(
          `🚨 ${tr('TÁ LISO! Faltam')} ${Math.max(0, spec.price - userCoins).toLocaleString(intlLocale)} OssoCoins — ${spec.name}!`,
        );
      }
    }
  };

  // Ação de Escolher / Comprar / Confirmar o Personagem Motoboy
  const handleConfirmMotoboy = (mbSpec: MotoboySpec) => {
    sound.playClick();
    const locMb = getLocalizedMotoboy(mbSpec, lang);
    const isUnlocked = !mbSpec.price || unlockedMotoboyIds.includes(mbSpec.id);
    if (isUnlocked) {
      setEquippedMotoboyId(mbSpec.id);
      saveMotoboyId(mbSpec.id);
      setPlayMode('moto');
      savePlayMode('moto');
      showGarageBanner(`🧑‍🚀 ${locMb.name} ${tr('pronto no guidão com caixote! O Caramelo vai correr atrás!')}`);
    } else {
      if (handleSpendCoins(mbSpec.price)) {
        const next = [...unlockedMotoboyIds, mbSpec.id];
        setUnlockedMotoboyIds(next);
        saveUnlockedMotoboyIds(next);
        setEquippedMotoboyId(mbSpec.id);
        saveMotoboyId(mbSpec.id);
        setPlayMode('moto');
        savePlayMode('moto');
        showGarageBanner(`🧑‍🚀 ${locMb.name} ${tr('desbloqueado e equipado na moto!')}`);
      } else {
        triggerPurchaseDenied(
          `🚨 ${tr('COMPRA NEGADA! Faltam')} ${Math.max(0, mbSpec.price - userCoins).toLocaleString(intlLocale)} OssoCoins — ${locMb.name}!`,
        );
      }
    }
  };

  // Ação de Equipar ou Comprar Caramelo na Esteira 3D
  const handleEquipOrBuyCaramelo = (dogSpec: CarameloSpec) => {
    if (difficulty === 'extreme' && !isDiaboCarameloId(dogSpec.id)) {
      sound.playCrash();
      triggerPurchaseDenied(tr('🔥 No Modo Hardcore apenas o Caramelo do Mau pode correr!'));
      return;
    }
    if (
      isDiaboCarameloId(dogSpec.id) &&
      !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared)
    ) {
      sound.playCrash();
      setLockedModeModal('diabo');
      triggerPurchaseDenied(tr('🔥 Zere o Modo Hardcore para usar o Caramelo do Mau nos outros modos!'));
      return;
    }
    const isUnlocked = !dogSpec.price || unlockedCarameloIds.includes(dogSpec.id);
    const locDog = getLocalizedCaramelo(dogSpec, lang);

    if (isUnlocked) {
      sound.playUiClick('confirm');
      setEquippedCarameloId(dogSpec.id);
      saveEquippedCarameloId(dogSpec.id);
      syncStoreSkinFromCaramelo(dogSpec.id);
      showGarageBanner(`🐕 ${locDog.name} ${tr('equipado na pista!')}`);
    } else {
      if (handleSpendCoins(dogSpec.price)) {
        sound.playUiClick('confirm');
        const next = [...unlockedCarameloIds, dogSpec.id];
        setUnlockedCarameloIds(next);
        saveUnlockedCarameloIds(next);
        setEquippedCarameloId(dogSpec.id);
        saveEquippedCarameloId(dogSpec.id);
        syncStoreSkinFromCaramelo(dogSpec.id);
        showGarageBanner(`🐕 ${locDog.name} ${tr('desbloqueado e equipado!')}`);
      } else {
        triggerPurchaseDenied(
          `🚨 ${tr('SALDO INSUFICIENTE! Faltam')} ${Math.max(0, dogSpec.price - userCoins).toLocaleString(intlLocale)} OssoCoins — ${locDog.name}!`,
        );
      }
    }
  };

  const handleSwitchPlayMode = (nextMode: PlayMode) => {
    sound.playUiClick('tab');
    sound.setPlayerPlayMode(nextMode);
    setPlayMode(nextMode);
    savePlayMode(nextMode);
  };

  const handleGarageWheelScroll = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.currentTarget.scrollLeft += e.deltaY;
    }
  };

  const selectedSpec = getMotoSpecById(selectedGarageMotoId);
  const equippedSpec = getMotoSpecById(equippedMotoId);
  const selectedMotoboySpec = getMotoboySpecById(selectedGarageMotoboyId);
  const equippedMotoboySpec = getMotoboySpecById(equippedMotoboyId);
  const selectedCarameloSpec = getCarameloSpecById(selectedGarageCarameloId);
  const equippedCarameloSpec = getCarameloSpecById(effectiveCarameloId);

  // Atributos visuais de Game Design calculados a partir da cilindrada e categoria
  const getMotoVisualStats = (spec: MotorcycleSpec) => {
    const ccNorm = Math.min(1, Math.max(0.28, Math.pow(spec.displacementCc / 1000, 0.42)));
    const isTrailOrStreet =
      spec.category.includes('Trail') ||
      spec.category.includes('Street') ||
      spec.category.includes('Cub') ||
      spec.category.includes('Rally');
    const speedPct = Math.round(48 + ccNorm * 50);
    const accelPct = Math.round(52 + ccNorm * 45);
    const grauPct = Math.min(99, Math.round((isTrailOrStreet ? 88 : 74) + (1 - ccNorm * 0.3) * 10));
    return { speedPct, accelPct, grauPct };
  };

  const selectedStats = getMotoVisualStats(selectedSpec);

  // Lista única com TODAS as 20 motos (sem sub-filtros de categorias)
  const filteredMotos = MOTORCYCLES_CATALOG;

  const handleBuyPower = useCallback(
    (powerId: PowerUpId): boolean => {
      const spec = getPowerSpecById(powerId);
      const locPower = getLocalizedPower(spec, lang);
      const maxStock = getPowerMaxStock(powerId);
      if ((powerInventory[powerId] ?? 0) >= maxStock) {
        showQuickToast(`🎒 ${tr('Estoque máximo atingido')} (${maxStock}) — ${locPower.name}!`);
        return false;
      }
      if (!handleSpendCoins(spec.price)) {
        showQuickToast(
          `🚨 ${tr('Faltam')} ${Math.max(0, spec.price - userCoins).toLocaleString(intlLocale)} OssoCoins — ${locPower.name}!`,
        );
        return false;
      }
      setPowerInventory((prev) => {
        const next: PowerInventoryMap = {
          ...prev,
          [powerId]: Math.min(maxStock, (prev[powerId] ?? 0) + 1),
        };
        savePowerInventory(next, currentUser?.id);
        return next;
      });
      return true;
    },
    [powerInventory, handleSpendCoins, userCoins, currentUser?.id, showQuickToast],
  );

  const handlePowerConsumed = useCallback(
    (powerId: PowerUpId) => {
      const spec = getPowerSpecById(powerId);
      setPowerInventory((prev) => {
        const next: PowerInventoryMap = {
          ...prev,
          [powerId]: Math.max(0, (prev[powerId] ?? 0) - 1),
        };
        savePowerInventory(next, currentUser?.id);
        return next;
      });
      patchTransientFxState({
        powerHudNotice: {
          id: Date.now(),
          text:
            powerId === 'revive'
              ? '💖 SEGUNDA CHANCE! RENASCENDO NA PISTA!'
              : `${spec.name.toUpperCase()} ATIVADO!`,
          tone: 'info',
          powerId,
        },
      });
      if (powerHudNoticeTimerRef.current) {
        window.clearTimeout(powerHudNoticeTimerRef.current);
      }
      powerHudNoticeTimerRef.current = window.setTimeout(() => {
        patchTransientFxState({ powerHudNotice: null });
        powerHudNoticeTimerRef.current = null;
      }, 2600);
    },
    [currentUser?.id],
  );

  const handleTriggerPower = useCallback(
    (powerId: PowerUpId) => {
      const latestHud = getHudSnapshot();
      const isInfernoMode =
        active3DMapId === 'inferno' || selectedMapId === 'inferno' || difficulty === 'extreme';
      const eligibility = getPowerActivationEligibility({
        powerId,
        stock: powerInventory,
        usedInRun: latestHud?.usedPowersInRun ?? createFreshUsedPowersInRun(),
        powersUsedCount: latestHud?.powersUsedInRunCount ?? 0,
        isInfernoMap: isInfernoMode,
        immunityActive: Boolean(latestHud?.immunityActive),
        magnetActive: Boolean(latestHud?.magnetActive),
        helicopterActive: Boolean(latestHud?.helicopterActive),
        playMode,
        isGameplayReady:
          phase === 'playing' &&
          !latestHud?.isIntroCutscene &&
          !latestHud?.brawlFinaleActive &&
          !latestHud?.hardcoreFinaleAct,
      });

      if (!eligibility.canActivate) {
        if (eligibility.status === 'passive_auto') {
          sound.playClick();
        } else {
          sound.playUiClick('back');
        }
        const locEligibilityReason = getLocalizedPowerEligibilityReason(
          eligibility.status,
          eligibility.reason,
          powerInventory[powerId] ?? 0,
          getPowerMaxStock(powerId),
          MAX_POWERS_PER_GAMEPLAY,
          powerId,
          lang,
        );
        patchTransientFxState({
          powerHudNotice: {
            id: Date.now(),
            text: locEligibilityReason,
            tone: eligibility.status === 'passive_auto' ? 'info' : 'warn',
            powerId,
          },
        });
        if (powerHudNoticeTimerRef.current) {
          window.clearTimeout(powerHudNoticeTimerRef.current);
        }
        powerHudNoticeTimerRef.current = window.setTimeout(() => {
          patchTransientFxState({ powerHudNotice: null });
          powerHudNoticeTimerRef.current = null;
        }, 2300);
        return;
      }

      controlTriggerRef.current?.activatePower?.(powerId);
    },
    [powerInventory, phase, active3DMapId, selectedMapId, difficulty, playMode, lang],
  );

  const cycleGarageMoto = (dir: -1 | 1) => {
    if (filteredMotos.length === 0) return;
    sound.playClick();
    const idx = filteredMotos.findIndex((m) => m.id === selectedGarageMotoId);
    const cur = idx >= 0 ? idx : 0;
    const nextIdx = (cur + dir + filteredMotos.length) % filteredMotos.length;
    setSelectedGarageMotoId(filteredMotos[nextIdx].id);
  };

  const cycleGarageMotoboy = (dir: -1 | 1 = 1) => {
    sound.playClick();
    const idx = MOTOBOYS_CATALOG.findIndex((m) => m.id === selectedGarageMotoboyId);
    const cur = idx >= 0 ? idx : 0;
    const nextIdx = (cur + dir + MOTOBOYS_CATALOG.length) % MOTOBOYS_CATALOG.length;
    const nextSpec = MOTOBOYS_CATALOG[nextIdx];
    setSelectedGarageMotoboyId(nextSpec.id);
    if (!nextSpec.price || unlockedMotoboyIds.includes(nextSpec.id)) {
      setEquippedMotoboyId(nextSpec.id);
      saveMotoboyId(nextSpec.id);
      setPlayMode('moto');
      savePlayMode('moto');
    }
  };

  const cycleGarageCaramelo = (dir: -1 | 1) => {
    sound.playClick();
    const idx = CARAMELO_CATALOG.findIndex((c) => c.id === selectedGarageCarameloId);
    const cur = idx >= 0 ? idx : 0;
    const nextIdx = (cur + dir + CARAMELO_CATALOG.length) % CARAMELO_CATALOG.length;
    setSelectedGarageCarameloId(CARAMELO_CATALOG[nextIdx].id);
  };

  return (
    <div className="fixed inset-0 z-50 w-full h-full overflow-hidden select-none bg-gradient-to-b from-[#1e293b] via-[#3b1d0e] to-[#120804] font-sans">
      {/* 3D WebGL Canvas Vila Tropical com Ciclo Dia/Noite + Aurora Boreal, Moto/Motoboy e Caramelos Cartoon */}
      <div
        data-testid="canvas-lens-wrapper"
        className="fixed inset-0 z-0 overflow-hidden"
      >
        <RunnerCanvas
          phase={gameState === 'IDLE' ? 'title' : phase}
          mapId={active3DMapId}
          suspendRender={
            !mapLoadingState?.active &&
            gameState === 'IDLE' &&
            (showSkinsModal ||
              isSettingsOpen ||
              isSettingsAuthOpen ||
              isGalleryOpen ||
              showRankingModal ||
              showTrophiesModal ||
              showMapSelectModal ||
              showMarketingModal ||
              showPowersModal ||
              showExtremeConfirmModal ||
              isPhotoSelectorOpen)
          }
          prewarmRequestNonce={prewarmRequestNonce}
          onPrewarmProgress={handlePrewarmProgress}
          skyPreset={skyPreset}
          inspectedHouseId={null}
          runNonce={runNonce}
          menuSessionNonce={menuSessionNonce}
          equippedMotoId={equippedMotoId}
          equippedMotoboyId={equippedMotoboyId}
          equippedCarameloId={effectiveCarameloId}
          playMode={playMode}
          graphicsPreset={graphicsPreset}
          renderDistance={renderDistance}
          fpsLimit={fpsLimit}
          difficulty={difficulty}
          controlScheme={controlScheme}
          invertTouch={invertTouch}
          devGodMode={effectiveDevGodMode}
          onHudUpdate={handleHudUpdate}
          onCashCollected={handleCashCollected}
          onBoneCollected={handleBoneCollected}
          onWaterJetSplash={handleWaterJetSplash}
          onVehiclePassBlur={handleVehiclePassBlur}
          onGameOver={handleGameOver}
          onSceneReady={handleSceneReady}
          onInitialLoadProgress={setInitialLoadProgress}
          onIntroCutsceneChange={setIsIntroCutsceneActive}
          controlTriggerRef={controlTriggerRef}
          powerInventory={powerInventory}
          onPowerConsumed={handlePowerConsumed}
        />
      </div>

      {/* =========================================================================
          1. MENU INTERATIVO INICIAL (LOBBY / IDLE SCREEN EM MADEIRA ENTALHADA 3D)
          ========================================================================= */}
      <CartoonSpiralTransition active={menuIntroSpiralPhase !== null} phase="in" />

      {(gameState === 'IDLE' || lobbyExiting) && isSceneReady && !mapLoadingState?.active && (
        <div
          style={{
            animation: lobbyExiting
              ? 'cartoonMenuExitGlide 240ms cubic-bezier(0.4, 0, 1, 1) forwards'
              : undefined,
          }}
          className={`absolute inset-0 z-30 overflow-hidden ${
            lobbyExiting ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          {difficulty === 'extreme' ? (
            <div className="absolute inset-0 pointer-events-none overflow-hidden transition-all duration-500 will-change-transform">
              {/* Atmosfera Carmesim Vulcânica Otimizada (CSS Puro sem sobrecarga de GPU) */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 38%, rgba(185, 28, 28, 0.45) 0%, rgba(127, 29, 29, 0.72) 48%, rgba(20, 3, 3, 0.95) 100%)',
                }}
              />
              {/* Ondas Sutis de Calor e Brasa na Base */}
              <div
                className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#dc2626]/42 via-[#b91c1c]/20 to-transparent"
                style={{
                  animation: 'infernoHeatDistort 3.8s ease-in-out infinite',
                }}
              />
              {/* Vinheta Superior Escura para Destacar Textos e HUD */}
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/80 via-black/30 to-transparent" />
            </div>
          ) : (
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/35 pointer-events-none transition-all duration-500" />
          )}

          <div
            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            className="relative z-10 w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain flex flex-col items-center justify-between gap-2 p-2.5 sm:p-4 lg:p-5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center"
          >

          {/* TOP BAR FIEL À IMAGEM DE REFERÊNCIA: ESQUERDA (⚙️ + INÍCIO + ANÚNCIOS + SOM + TELA CHEIA + PATENTE ATUAL) | DIREITA (PERFIL + OSSO COIN COM BOTÃO +) */}
          <div
            style={{
              animation: !lobbyExiting
                ? 'cartoonMenuBandIn 240ms cubic-bezier(0.22, 1, 0.36, 1) both'
                : undefined,
            }}
            className={`relative z-20 w-full max-w-6xl flex items-start justify-between gap-2 pt-0.5 sm:pt-1 px-1 sm:px-2 ${
              lobbyExiting ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            {/* Lado Esquerdo: Botões Rápidos no Topo (⚙️, INÍCIO, ANÚNCIOS, 🔊, ⛶) + Painel PATENTE ATUAL */}
            <div className="flex flex-col items-start gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                {/* Botão Engrenagem (1º à esquerda como na referência) */}
                <button
                  type="button"
                  data-testid="menu-settings-btn"
                  onClick={() => {
                    sound.playClick();
                    setIsSettingsOpen(true);
                  }}
                  title={tr('Configurações')}
                  className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                    difficulty === 'extreme'
                      ? 'bg-[#1a0303] border-[#ef4444]'
                      : 'bg-[#180d07] border-[#fbbf24]/80'
                  }`}
                >
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                      difficulty === 'extreme'
                        ? 'bg-gradient-to-b from-[#7f1d1d] to-[#1a0303] border-red-500/60'
                        : 'bg-gradient-to-b from-[#2e190e] to-[#120804] border-amber-500/40'
                    }`}
                  >
                    <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[2.5]" />
                  </div>
                </button>

                {onBackToMenu && (
                  <button
                    onClick={() => {
                      sound.playUiClick('back');
                      sound.stopProceduralBikeEngine();
                      sound.setMenuExtremeMode(false);
                      sound.stopAllAudio();
                      onBackToMenu();
                    }}
                    className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                      difficulty === 'extreme'
                        ? 'bg-[#2a0404] border-[#ef4444]'
                        : 'bg-[#2e1305] border-[#fbbf24]'
                    }`}
                    title={tr('Início')}
                  >
                    <div
                      className={`px-3 sm:px-4 py-1.5 rounded-lg border shadow-[inset_0_2px_0_rgba(255,255,255,0.7)] flex items-center gap-1.5 ${
                        difficulty === 'extreme'
                          ? 'bg-gradient-to-b from-[#ef4444] via-[#b91c1c] to-[#450a0a] border-[#fca5a5]'
                          : 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-[#fef08a]'
                      }`}
                    >
                      <Home className="w-4 h-4 text-[#1f0901] fill-[#1f0901] stroke-[2.5]" />
                      <span
                        className="font-fun font-black text-xs sm:text-sm text-white tracking-wide uppercase"
                        style={{
                          paintOrder: 'stroke fill',
                          WebkitTextStroke: '2.5px #1f0901',
                          textShadow: '0 2px 0 #1f0901',
                        }}
                      >
                        {tr('INÍCIO')}
                      </span>
                    </div>
                  </button>
                )}

                <button
                  onClick={() => {
                    sound.playClick();
                    setShowMarketingModal(true);
                  }}
                  className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                    difficulty === 'extreme'
                      ? 'bg-[#2a0404] border-[#ef4444]'
                      : 'bg-[#1f0933] border-[#c084fc]'
                  }`}
                  title={tr('Anúncios e Parcerias na Quebrada')}
                >
                  <div
                    className={`px-3 sm:px-4 py-1.5 rounded-lg border shadow-[inset_0_2px_0_rgba(255,255,255,0.55)] flex items-center gap-1.5 ${
                      difficulty === 'extreme'
                        ? 'bg-gradient-to-b from-[#dc2626] via-[#991b1b] to-[#450a0a] border-[#fca5a5]'
                        : 'bg-gradient-to-b from-[#a855f7] via-[#7e22ce] to-[#581c87] border-[#e9d5ff]'
                    }`}
                  >
                    <Megaphone className="w-4 h-4 text-white stroke-[2.5] drop-shadow" />
                    <span
                      className="font-fun font-black text-xs sm:text-sm text-white tracking-wide uppercase"
                      style={{
                        paintOrder: 'stroke fill',
                        WebkitTextStroke: '2.5px #1f0901',
                        textShadow: '0 2px 0 #1f0901',
                      }}
                    >
                      {tr('ANÚNCIOS')}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    const isEnabled = sound.toggleMute(true);
                    setSoundMuted(!isEnabled);
                  }}
                  title={soundMuted ? tr('Ativar Som') : tr('Desligar Som')}
                  className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                    difficulty === 'extreme'
                      ? 'bg-[#1a0303] border-[#ef4444]'
                      : 'bg-[#180d07] border-[#fbbf24]/80'
                  }`}
                >
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                      difficulty === 'extreme'
                        ? 'bg-gradient-to-b from-[#7f1d1d] to-[#1a0303] border-red-500/60'
                        : 'bg-gradient-to-b from-[#2e190e] to-[#120804] border-amber-500/40'
                    }`}
                  >
                    {soundMuted ? (
                      <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-amber-200/60" />
                    ) : (
                      <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-white fill-white drop-shadow" />
                    )}
                  </div>
                </button>

                <button
                  onClick={toggleFullscreen}
                  title={isFullscreen ? tr('Sair da Tela Cheia') : tr('Modo Tela Cheia')}
                  className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                    difficulty === 'extreme'
                      ? 'bg-[#1a0303] border-[#ef4444]'
                      : 'bg-[#180d07] border-[#fbbf24]/80'
                  }`}
                >
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center ${
                      difficulty === 'extreme'
                        ? 'bg-gradient-to-b from-[#7f1d1d] to-[#1a0303] border-red-500/60'
                        : 'bg-gradient-to-b from-[#2e190e] to-[#120804] border-amber-500/40'
                    }`}
                  >
                    {isFullscreen ? (
                      <Minimize className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[2.6]" />
                    ) : (
                      <Maximize className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[2.6]" />
                    )}
                  </div>
                </button>

                {/* Seletor Rápido de Idioma no Topo do Menu */}
                <button
                  type="button"
                  data-testid="menu-lang-toggle"
                  onClick={() => {
                    sound.playClick();
                    const order = LANGUAGE_OPTIONS.map((o) => o.id);
                    const nextIdx = (order.indexOf(lang) + 1) % order.length;
                    setLang(order[nextIdx]);
                  }}
                  title={tr('Idioma')}
                  className={`group relative p-1 rounded-xl border-2 shadow-[0_4px_10px_rgba(0,0,0,0.85)] cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                    difficulty === 'extreme'
                      ? 'bg-[#1a0303] border-[#ef4444]'
                      : 'bg-[#180d07] border-[#fbbf24]/80'
                  }`}
                >
                  <div
                    className={`h-8 sm:h-9 px-2 rounded-lg border flex items-center justify-center gap-1 ${
                      difficulty === 'extreme'
                        ? 'bg-gradient-to-b from-[#7f1d1d] to-[#1a0303] border-red-500/60'
                        : 'bg-gradient-to-b from-[#2e190e] to-[#120804] border-amber-500/40'
                    }`}
                  >
                    <span className="text-sm leading-none">
                      {LANGUAGE_OPTIONS.find((o) => o.id === lang)?.flag}
                    </span>
                    <span className="font-fun font-black text-[10px] sm:text-xs text-[#fde047] uppercase tracking-wider">
                      {LANGUAGE_OPTIONS.find((o) => o.id === lang)?.shortLabel}
                    </span>
                  </div>
                </button>
              </div>

              {/* PAINEL DE PATENTE ATUAL FIEL À IMAGEM */}
              {(() => {
                const curRankRaw = getRankTierByTrophies(rankingState.trophies);
                const curRank = { ...curRankRaw, ...getLocalizedRank(curRankRaw, lang) };
                const rankProg = getRankProgressInfo(rankingState.trophies);
                const claimableCount = rankingState.missions.filter(
                  (m: CompetitiveMission) => m.progress >= m.target && !m.claimed
                ).length;
                const emblemUrl = rankEmblemSprites[curRank.index];
                const isExtremeTheme = difficulty === 'extreme';
                return (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setShowRankingModal(true);
                    }}
                    className={`group relative p-0.5 rounded-2xl border-2 cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform shadow-[0_8px_20px_rgba(0,0,0,0.85)] ${
                      isExtremeTheme
                        ? 'bg-[#2a0707] border-[#ef4444]'
                        : 'bg-[#1a0d06] border-[#d97706]'
                    }`}
                    title={tr('Abrir Ranking Oficial, 20 Patentes, Missões e Top Jogadores')}
                  >
                    <SteelCornerBrackets size="sm" />
                    <div
                      className={`flex items-center gap-2 px-2 py-1 rounded-xl border ${
                        isExtremeTheme
                          ? 'bg-gradient-to-r from-[#1c0404] via-[#360808] to-[#140202] border-[#f87171]/65'
                          : 'bg-gradient-to-r from-[#170b05] via-[#241209] to-[#140904] border-[#fbbf24]/60'
                      }`}
                    >
                      <div
                        onClick={(e) => {
                          if (emblemUrl) {
                            e.stopPropagation();
                            sound.playClick();
                            setFullscreenImageModal({
                              url: emblemUrl,
                              title: `${tr('Patente')} ${curRank.index + 1}/20: ${curRank.name}`,
                              subtitle: `${curRank.subtitle} • 🛡️ ${rankingState.trophies} ${tr('Pts de Patente')}`,
                            });
                          }
                        }}
                        title={tr('Clique na medalha para ampliar em Tela Cheia')}
                        style={{
                          borderColor: curRank.borderColor,
                          boxShadow: `0 0 ${12 + Math.min(18, curRank.index)}px ${curRank.glowColor}`,
                        }}
                        className="relative w-12 h-12 sm:w-[74px] sm:h-[74px] rounded-xl bg-gradient-to-b from-[#3d1e0d] via-[#1c0c04] to-[#0a0401] border-2 flex items-center justify-center overflow-hidden flex-shrink-0"
                      >
                            {emblemUrl ? (
                              <img
                                src={emblemUrl}
                                alt={curRank.name}
                                className="relative z-10 w-full h-full object-contain scale-[1.48] group-hover:scale-[1.56] transition-transform drop-shadow-[0_3px_6px_rgba(0,0,0,0.92)]"
                                draggable={false}
                              />
                            ) : (
                              <Shield className="relative z-10 w-11 h-11 text-[#fde047] drop-shadow" />
                            )}
                          </div>

                      <div className="flex flex-col items-start justify-center min-w-[94px] sm:min-w-[136px] gap-1">
                        <div className="flex items-center justify-between w-full gap-1.5">
                          <div className="flex flex-col items-start leading-none">
                            <span className="text-[7.5px] sm:text-[8.5px] font-black uppercase tracking-wider text-stone-200">
                              {tr('PATENTE ATUAL')}
                            </span>
                            <span
                              className="text-xs sm:text-sm font-fun font-black uppercase tracking-wide leading-tight whitespace-nowrap mt-0.5"
                              style={{
                                color: '#f59e0b',
                                paintOrder: 'stroke fill',
                                WebkitTextStroke: '2px #1f0901',
                                textShadow: '0 2px 0 #1f0901',
                              }}
                            >
                              {curRank.name}
                            </span>
                          </div>
                          <span
                            title={tr('Pontos de Patente')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#241309] border border-[#fbbf24]/80 text-[11px] sm:text-xs font-mono font-black text-white leading-none whitespace-nowrap shadow-inner"
                          >
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 flex-shrink-0 drop-shadow">
                              <path d="M12 2.5 L20 5.8 V11.8 C20 16.4 16.6 19.9 12 21.6 C7.4 19.9 4 16.4 4 11.8 V5.8 Z" fill="#38bdf8" stroke="#140702" strokeWidth="2.2" strokeLinejoin="round" />
                              <path d="M12 6.6 L13.4 9.7 L16.8 10.1 L14.2 12.4 L14.9 15.8 L12 14.1 L9.1 15.8 L9.8 12.4 L7.2 10.1 L10.6 9.7 Z" fill="#fde047" stroke="#140702" strokeWidth="1.2" strokeLinejoin="round" />
                            </svg>
                            <span>{rankingState.trophies}</span>
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-black/90 border border-amber-500/60 overflow-hidden p-[1px]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fde047] transition-all duration-300"
                            style={{ width: `${Math.max(12, rankProg.progressPercent)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between w-full gap-1.5 text-[8px] sm:text-[9px] font-black text-stone-200 uppercase leading-none">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <svg viewBox="0 0 24 20" className="w-3 h-2.5 flex-shrink-0">
                              <path d="M2 17 L4 6 L9 11 L12 3 L15 11 L20 6 L22 17 Z" fill="#facc15" stroke="#140702" strokeWidth="2" strokeLinejoin="round" />
                            </svg>
                            <span>{tr('RANKING')}</span>
                          </span>
                          <span className="text-stone-200 whitespace-nowrap">
                            {rankProg.nextTier
                              ? `${tr('FALTAM')} ${rankProg.trophiesNeededForNext}`
                              : tr('PATENTE MÁXIMA')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {claimableCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 border-2 border-[#1f0901] text-[8px] font-black text-white uppercase shadow animate-bounce whitespace-nowrap">
                        +{claimableCount} {tr('MISSÃO!')}
                      </span>
                    )}
                  </button>
                );
              })()}

              {/* TROFÉU 3D EM POSIÇÃO FIXA EXCLUSIVA NO MENU (NUNCA SOBREPOSTO A BOTÕES OU HUD NO CELULAR) */}
              {(() => {
                const isChamp = hasHardcoreChampionTrophy(trophiesStore);
                const unlockedCount = trophiesStore.unlockedIds.length;
                const menuSuspended =
                  lobbyExiting ||
                  showSkinsModal ||
                  isSettingsOpen ||
                  isSettingsAuthOpen ||
                  isGalleryOpen ||
                  showRankingModal ||
                  showTrophiesModal ||
                  showMapSelectModal ||
                  showMarketingModal ||
                  showPowersModal ||
                  showExtremeConfirmModal ||
                  isPhotoSelectorOpen;
                return (
                  <button
                    type="button"
                    data-testid="menu-trophies-btn"
                    onClick={() => {
                      sound.playClick();
                      setShowTrophiesModal(true);
                    }}
                    aria-label={tr('Abrir Troféus do Jogo')}
                    data-menu-trophy-slot="exclusive"
                    className={`group relative p-0.5 rounded-2xl border-2 cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform shadow-[0_8px_20px_rgba(0,0,0,0.85)] ${
                      isChamp
                        ? 'bg-[#2a0707] border-[#fde047]'
                        : 'bg-[#180d07] border-[#fbbf24]/75'
                    }`}
                    title={
                      isChamp
                        ? tr('Troféu 3D Melhor Jogador do Modo Hardcore • Clique para ver todos os troféus')
                        : tr('Clique para ver todos os 20 troféus 3D')
                    }
                  >
                    <SteelCornerBrackets size="sm" />
                    <div
                      className={`flex items-center gap-2 px-2 py-1 rounded-xl border ${
                        isChamp
                          ? 'bg-gradient-to-r from-[#2e0606] via-[#5c1a04] to-[#1a0502] border-[#fde047]/70'
                          : 'bg-gradient-to-r from-[#140a05] via-[#221209] to-[#140a05] border-amber-500/45'
                      }`}
                    >
                      <div
                        style={{
                          background: isChamp
                            ? 'radial-gradient(circle, rgba(251,191,36,0.44) 0%, rgba(220,38,38,0.22) 55%, transparent 76%)'
                            : 'radial-gradient(circle, rgba(51,65,85,0.48) 0%, rgba(15,23,42,0.28) 58%, transparent 76%)',
                        }}
                        className={`relative rounded-xl border border-amber-400/35 p-0.5 flex-shrink-0 ${
                          isChamp
                            ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.75)]'
                            : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)]'
                        }`}
                      >
                        <Trophy3DMenuCanvas
                          trophyId={isChamp ? 'hardcore_best_player' : 'generic_gray'}
                          unlocked={isChamp}
                          suspended={menuSuspended}
                          className="w-[46px] h-[46px] sm:w-[56px] sm:h-[56px]"
                        />
                      </div>
                      <div className="flex flex-col items-start leading-tight pr-1">
                        <span className="text-[7.5px] sm:text-[8.5px] font-black uppercase tracking-wider text-amber-300/90 whitespace-nowrap">
                          {isChamp ? tr('CAMPEÃO HARDCORE') : tr('SALA 3D DE TROFÉUS')}
                        </span>
                        <span
                          className={`mt-0.5 px-2 py-0.5 rounded-full border text-[9.5px] sm:text-[10.5px] font-fun font-black uppercase tracking-wide whitespace-nowrap shadow ${
                            isChamp
                              ? 'bg-gradient-to-r from-[#dc2626] via-[#f59e0b] to-[#b45309] border-[#fef08a] text-white'
                              : 'bg-zinc-900/90 border-amber-300/50 text-amber-100'
                          }`}
                          style={{
                            paintOrder: 'stroke fill',
                            WebkitTextStroke: '1.6px #140702',
                          }}
                        >
                          {isChamp
                            ? `${tr('MELHOR HARDCORE')} • ${unlockedCount}/${TROPHIES_CATALOG.length}`
                            : `${tr('TROFÉUS')} • ${unlockedCount}/${TROPHIES_CATALOG.length}`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })()}
            </div>

            {/* Lado Direito: CARTÃO DE PERFIL COM BOLINHA ONLINE + CARTÃO OSSO COIN COM BOTÃO + */}
            <div className="flex flex-col items-end gap-2">
              {/* 1. CARTÃO DE PERFIL FIEL À IMAGEM */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  if (!currentUser || currentUser.isGuest) {
                    setAuthRequireAccount(false);
                    setIsSettingsAuthOpen(true);
                  } else {
                    setIsPhotoSelectorOpen(true);
                  }
                }}
                className={`group relative p-1 rounded-2xl border-2 shadow-[0_6px_18px_rgba(0,0,0,0.8)] cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform ${
                  difficulty === 'extreme'
                    ? 'bg-[#2a0404] border-[#ef4444]'
                    : 'bg-[#1a0d06] border-[#d97706]'
                }`}
                title={currentUser && !currentUser.isGuest ? tr('Clique para trocar sua Foto de Perfil') : tr('Entrar como Convidado ou Criar Conta')}
              >
                <SteelCornerBrackets size="sm" />
                <div
                  className={`flex items-center gap-2.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl border ${
                    difficulty === 'extreme'
                      ? 'bg-gradient-to-r from-[#1c0303] via-[#3b0707] to-[#1c0303] border-[#ef4444]'
                      : 'bg-gradient-to-r from-[#170b05] via-[#241209] to-[#170b05] border-[#ef4444]/60'
                  }`}
                >
                  <div className="relative w-9 h-9 sm:w-12 sm:h-12 flex-shrink-0">
                    <div
                      className={`w-full h-full rounded-xl overflow-hidden border-2 bg-[#2a1208] shadow-md ${
                        difficulty === 'extreme' ? 'border-[#ef4444]' : 'border-[#fbbf24]'
                      }`}
                    >
                      {(() => {
                        const rawPhoto = currentUser
                          ? storage.getResolvedProfilePhoto(currentUser)
                          : selectedProfilePhoto ||
                            caramelo3DThumbs[effectiveCarameloId] ||
                            getDefaultProfilePhotoForSeed('Caramelo');
                        const safePhotoSrc = rawPhoto.startsWith('data:')
                          ? rawPhoto
                          : encodeURI(rawPhoto);
                        return (
                          <img
                            src={safePhotoSrc}
                            alt={currentUser?.nickname || 'Jogador'}
                            className="w-full h-full object-cover"
                            draggable={false}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src =
                                getDefaultProfilePhotoForSeed(currentUser?.nickname || 'Caramelo');
                            }}
                          />
                        );
                      })()}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#120804] shadow ${
                        currentUser && !currentUser.isGuest
                          ? 'bg-emerald-400'
                          : currentUser?.isGuest
                          ? 'bg-amber-400'
                          : 'bg-stone-500'
                      }`}
                    />
                  </div>
                  <div className="flex flex-col items-start text-left pr-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[11px] sm:text-sm text-white uppercase font-fun font-black leading-none tracking-wide truncate max-w-[92px] sm:max-w-[145px]"
                        style={{
                          paintOrder: 'stroke fill',
                          WebkitTextStroke: '2.2px #1f0901',
                          textShadow: '0 1.5px 0 #1f0901',
                        }}
                      >
                        {currentUser?.nickname || tr('JOGAR SEM CADASTRO')}
                      </span>
                      {currentUser?.isGuest && (
                        <span className="px-1.5 py-0.5 bg-amber-500/90 border border-[#1f0901] text-[#1f0901] rounded text-[8px] font-black uppercase tracking-wider leading-none shadow-sm">
                          {tr('CONVIDADO')}
                        </span>
                      )}
                      {isAdmUser && (
                        <span className="px-1.5 py-0.5 bg-amber-400 border border-[#1f0901] text-[#1f0901] rounded text-[8px] font-black uppercase tracking-wider leading-none shadow-sm">
                          ADM
                        </span>
                      )}
                    </div>
                    <span className="text-[8.5px] font-fun font-black uppercase text-stone-200 tracking-wider mt-1 flex items-center gap-1">
                      <svg viewBox="0 0 20 20" className="w-3 h-3 flex-shrink-0">
                        <path d="M13.5 3.5 L16.5 6.5 L6.5 16.5 L3 17 L3.5 13.5 Z" fill="#facc15" stroke="#140702" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                      <span>
                        {currentUser && !currentUser.isGuest
                          ? tr('TROCAR FOTO')
                          : currentUser?.isGuest
                          ? tr('CONTA / REGISTRAR')
                          : tr('ENTRAR / CONVIDADO')}
                      </span>
                    </span>
                  </div>
                </div>
              </button>

              {!currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playBark();
                    const guest = storage.loginAsGuest();
                    setCurrentUser(guest);
                    setSelectedProfilePhoto(storage.getResolvedProfilePhoto(guest));
                    setUserCoins(guest.ossoCoins ?? 0);
                    showQuickToast(`🐕 ${tr('Entrou como Convidado')}: @${guest.nickname}!`);
                  }}
                  className="px-3 py-1 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 hover:brightness-110 active:scale-95 border-2 border-[#1f0901] text-[#1f0901] text-[10px] sm:text-[11px] font-fun font-black uppercase tracking-wide shadow-[0_4px_12px_rgba(0,0,0,0.75)] flex items-center gap-1.5 cursor-pointer transition-transform"
                >
                  <span>🐕</span>
                  <span>{tr('ENTRAR CONVIDADO')}</span>
                </button>
              )}

              {/* 2. CARTÃO OSSO COIN FIEL À IMAGEM (MOEDA COM OSSO À ESQUERDA + OSSO COIN + VALOR + BOTÃO VERDE +) */}
              <div
                className={`relative p-1 rounded-2xl border-2 shadow-[0_8px_20px_rgba(0,0,0,0.85)] ${
                  difficulty === 'extreme'
                    ? 'bg-[#2a0404] border-[#ef4444]'
                    : 'bg-[#1a0d06] border-[#fbbf24]'
                }`}
              >
                <SteelCornerBrackets size="sm" />
                <div
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border shadow-inner ${
                    difficulty === 'extreme'
                      ? 'bg-gradient-to-r from-[#190202] via-[#340606] to-[#190202] border-[#ef4444]/80'
                      : 'bg-gradient-to-r from-[#140a04] via-[#211007] to-[#140a04] border-[#f59e0b]/75'
                  }`}
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] border-2 border-[#451a03] flex items-center justify-center shadow-md flex-shrink-0 p-0.5">
                    <img
                      src="/images/coins/coin_50.png"
                      alt="OssoCoin"
                      className="w-full h-full object-contain drop-shadow"
                      draggable={false}
                    />
                  </div>
                  <div className="flex flex-col items-start leading-none pr-1">
                    <span className="text-[8.5px] sm:text-[9.5px] font-fun font-black uppercase text-white tracking-wider">
                      OSSO COIN
                    </span>
                    <span
                      className="text-lg sm:text-2xl font-fun font-black text-[#fde047] tracking-wide mt-0.5"
                      style={{
                        paintOrder: 'stroke fill',
                        WebkitTextStroke: '3px #1f0901',
                        textShadow: '0 2px 0 #1f0901',
                      }}
                    >
                      {isInfiniteMoneyUser(currentUser)
                        ? '∞'
                        : userCoins.toLocaleString(intlLocale)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      if (onOpenShop) {
                        onOpenShop();
                      } else {
                        setGarageModalScope('caramelos');
                        setSelectedGarageCarameloId(effectiveCarameloId);
                        setGarageSection('caramelos');
                        setShowSkinsModal(true);
                      }
                    }}
                    title={tr('Ir para a Loja de OssoCoins')}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#15803d] border-2 border-[#1f0901] shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] flex items-center justify-center text-white font-black text-lg leading-none cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* CENTRO HERO FIEL À IMAGEM: LOGO CARAMELO RUN FLUTUANTE (COM COROA, CACHORRO DE ÓCULOS ESCUROS PIXELADOS E CORRENTE DE OURO) + BOTÃO COMEÇAR + MODOS + DIFICULDADES */}
          <div
            style={{
              animation: !lobbyExiting
                ? 'cartoonMenuBandIn 280ms cubic-bezier(0.22, 1, 0.36, 1) 40ms both'
                : undefined,
            }}
            className={`relative z-20 my-auto flex flex-col items-center gap-2.5 sm:gap-3 max-w-2xl w-full px-2 ${
              lobbyExiting ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            {/* EMBLEMA OFICIAL CARAMELO RUN INTEGRADO AO MENU PRINCIPAL */}
            <div className="cartoon-hero-float relative flex flex-col items-center justify-center px-2 py-0.5 select-none">
              <div
                className="absolute inset-x-4 inset-y-1 rounded-full pointer-events-none opacity-80"
                style={{
                  background:
                    difficulty === 'extreme'
                      ? 'radial-gradient(ellipse at 50% 52%, rgba(220,38,38,0.85) 0%, rgba(127,29,29,0.45) 50%, transparent 74%)'
                      : difficulty === 'infinite'
                      ? 'radial-gradient(ellipse at 50% 52%, rgba(14,165,233,0.75) 0%, rgba(30,58,138,0.38) 50%, transparent 74%)'
                      : 'radial-gradient(ellipse at 50% 52%, rgba(220,38,38,0.72) 0%, rgba(180,83,9,0.35) 50%, transparent 74%)',
                }}
              />
              <img
                src="/images/caramelo_run_hero_logo.png"
                alt="Caramelo Run"
                className="relative z-10 w-[265px] sm:w-[395px] md:w-[445px] h-auto object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.92)]"
                draggable={false}
              />
            </div>

            {/* BOTÃO COMEÇAR VERDE CHANFRADO LARGO */}
            <button
              onClick={() => {
                sound.playClick();
                if (!requireRegisteredToPlay()) return;
                if (difficulty === 'extreme') {
                  setShowExtremeConfirmModal(true);
                } else {
                  setShowMapSelectModal(true);
                }
              }}
              className={`group relative w-full max-w-[520px] p-1.5 sm:p-2 rounded-[22px] bg-gradient-to-b from-[#fde047] via-[#b45309] to-[#451a03] border-[3px] border-[#140702] shadow-[0_10px_26px_rgba(0,0,0,0.9)] cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform`}
            >
              <div
                className={`relative overflow-hidden px-6 sm:px-10 py-2.5 sm:py-3.5 rounded-[16px] border-[2.5px] flex items-center justify-center gap-3 sm:gap-4 ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#ef4444] via-[#b91c1c] to-[#450a0a] border-[#fca5a5] shadow-[inset_0_3px_0_rgba(255,255,255,0.65),inset_0_-4px_0_rgba(24,4,4,0.9)]'
                    : difficulty === 'infinite'
                    ? 'bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#1e3a8a] border-[#bae6fd] shadow-[inset_0_3px_0_rgba(255,255,255,0.75),inset_0_-4px_0_rgba(12,74,110,0.85)]'
                    : 'bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#15803d] border-[#bbf7d0] shadow-[inset_0_3px_0_rgba(255,255,255,0.75),inset_0_-4px_0_rgba(5,46,22,0.85)]'
                }`}
              >
                <div className="cartoon-shine-bar" />

                {/* Play Triangle Dourado à Esquerda */}
                <div className="relative w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 drop-shadow-[0_4px_4px_rgba(0,0,0,0.7)] group-hover:scale-110 transition-transform">
                  <svg viewBox="0 0 56 56" className="w-full h-full">
                    <polygon
                      points="10,6 48,28 10,50"
                      fill="#fbbf24"
                      stroke="#140702"
                      strokeWidth="4.5"
                      strokeLinejoin="round"
                    />
                    <polygon points="14,12 41,28 14,28" fill="#fef08a" opacity="0.75" />
                  </svg>
                </div>

                <div className="flex flex-col items-center text-center">
                  <span
                    className="font-fun font-black text-3xl sm:text-5xl tracking-wider text-white uppercase leading-none"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '5px #140702',
                      textShadow: '0 4px 0 #140702, 0 6px 10px rgba(0,0,0,0.8)',
                    }}
                  >
                    {difficulty === 'extreme' ? tr('ENTRAR NO INFERNO') : tr('COMEÇAR')}
                  </span>
                  <span
                    className="text-[10px] sm:text-xs font-fun font-black uppercase tracking-wider text-[#fde047] mt-1 flex items-center gap-1.5"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '2.2px #140702',
                    }}
                  >
                    {/* Ícone Cartoon Personalizado (Tênis / Chama / Infinito) */}
                    {difficulty === 'extreme' ? (
                      <Flame className="w-4 h-4 fill-[#fde047] text-[#ef4444] shrink-0" />
                    ) : difficulty === 'infinite' ? (
                      <svg viewBox="0 0 32 18" className="w-5 h-3.5 shrink-0">
                        <path
                          d="M8 4 C4 4, 2 9, 4 12 C6 15, 11 14, 16 9 C21 4, 26 3, 28 6 C30 9, 28 14, 24 14 C20 14, 18 11, 16 9 C14 7, 11 4, 8 4 Z"
                          fill="none"
                          stroke="#38bdf8"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 32 22" className="w-5 h-4 shrink-0 drop-shadow">
                        <path
                          d="M4 16 L6 6 L13 6 L17 11 L27 12 C29 12 30 14 30 16 L30 18 L4 18 Z"
                          fill="#ef4444"
                          stroke="#140702"
                          strokeWidth="2.6"
                          strokeLinejoin="round"
                        />
                        <rect x="4" y="16" width="26" height="3.5" rx="1.5" fill="#ffffff" stroke="#140702" strokeWidth="2" />
                        <path d="M10 11 L16 14" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
                      </svg>
                    )}
                    <span>
                      {difficulty === 'extreme'
                        ? playMode === 'caramelo'
                          ? tr('INFERNO HARDCORE • CONTROLANDO CARAMELO DO MAU!')
                          : tr('INFERNO HARDCORE • FUGA CONTRA CARAMELO DO MAU!')
                        : difficulty === 'infinite'
                        ? tr('MODO INFINITO: VELOCIDADE SEMPRE AUMENTA • QUALQUER MAPA!')
                        : playMode === 'caramelo'
                        ? `${tr('CORRIDA CARAMELO')}: ${getLocalizedCaramelo(equippedCarameloSpec, lang).name.toUpperCase()}!`
                        : `${tr('CORRIDA DE MOTO')}: ${equippedSpec.name.toUpperCase()}!`}
                    </span>
                  </span>
                </div>
              </div>
            </button>

            {/* CAPA RÁPIDA DO MAPA ATUAL DA GAMEPLAY NO INÍCIO DO MENU */}
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setShowMapSelectModal(true);
              }}
              title={tr('Visualizar e trocar o mapa da corrida')}
              className="group inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl bg-black/65 hover:bg-black/80 border-2 border-[#fbbf24]/55 hover:border-[#fde047] shadow-[0_6px_16px_rgba(0,0,0,0.65)] transition-all cursor-pointer max-w-[92vw]"
            >
              <div className="w-14 h-8 rounded-lg overflow-hidden border border-amber-300/60 bg-[#1a0f08] shrink-0">
                {(() => {
                  const brCfg = getBrasilMap(active3DMapId);
                  const quickCover = brCfg ? brCfg.cover : map3DCaptures[active3DMapId];
                  return quickCover ? (
                    <img
                      src={quickCover}
                      alt={tr('Mapa da gameplay')}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      draggable={false}
                    />
                  ) : (
                    <div className="w-full h-full bg-amber-950/60 flex items-center justify-center text-[10px]">
                      🗺️
                    </div>
                  );
                })()}
              </div>
              <div className="flex flex-col items-start text-left leading-tight pr-1">
                <span className="text-[8.5px] font-black uppercase tracking-widest text-amber-300/85">
                  {tr('MAPA DA GAMEPLAY')}
                </span>
                <span className="text-[11px] sm:text-xs font-black uppercase text-white">
                  {(() => {
                    const brCfg = getBrasilMap(active3DMapId);
                    if (brCfg) return `🗺️ ${tr(brCfg.title)}`;
                    if (active3DMapId === 'inferno') return `🔥 ${tr('Estrada do Inferno')}`;
                    if (active3DMapId === 'praia') return `🏖️ ${tr('Orla de Copacabana')}`;
                    return `🏘️ ${tr('Vila & Quebrada')}`;
                  })()}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[9px] font-black uppercase text-amber-200">
                {tr('Trocar')}
              </span>
            </button>

            {/* LINHA DE SELEÇÃO DE MODO: MODO MOTO | MODO CARAMELO (COM ÍCONES SVG CARTOON 3D DESENHADOS IGUAL À IMAGEM DE REFERÊNCIA) */}
            <div className="grid grid-cols-2 gap-2.5 w-full max-w-[500px]">
              <button
                type="button"
                onClick={() => handleSwitchPlayMode('moto')}
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                className={`p-1 border-2 border-[#140702] shadow-[0_6px_14px_rgba(0,0,0,0.85)] cursor-pointer transition-transform hover:scale-[1.02] active:scale-95 ${
                  difficulty === 'extreme'
                    ? playMode === 'moto'
                      ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                      : 'bg-gradient-to-b from-[#7f1d1d] to-[#1c0404]'
                    : playMode === 'moto'
                    ? 'bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#78350f]'
                    : 'bg-gradient-to-b from-[#92400e] to-[#2e1005]'
                }`}
              >
                <div
                  style={{
                    clipPath:
                      'polygon(6px 0%, calc(100% - 6px) 0%, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0% calc(100% - 6px), 0% 6px)',
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2.5px #140702',
                  }}
                  className={`py-2 px-3 border flex items-center justify-center gap-2.5 font-fun font-black text-xs sm:text-sm uppercase text-white ${
                    difficulty === 'extreme'
                      ? playMode === 'moto'
                        ? 'bg-gradient-to-b from-[#b91c1c] via-[#7f1d1d] to-[#2a0404] border-[#fca5a5] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                        : 'bg-gradient-to-b from-[#450a0a] via-[#260404] to-[#0f0101] border-[#991b1b]/60 opacity-90'
                      : playMode === 'moto'
                      ? 'bg-gradient-to-b from-[#b45309] via-[#78350f] to-[#451a03] border-[#fde047] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                      : 'bg-gradient-to-b from-[#5c280b] via-[#3b1705] to-[#1f0a02] border-[#92400e]/60 opacity-90'
                  }`}
                >
                  {/* Ícone SVG Cartoon 3D de Moto Entregador com Baú de Pizza (Zero Emoji) */}
                  <svg viewBox="0 0 60 38" className="w-9 h-6 sm:w-10 sm:h-6 flex-shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
                    {/* Farol luminoso */}
                    <polygon points="48,14 60,9 60,21" fill="#fef08a" opacity="0.55" />
                    {/* Pneus & Aros */}
                    <circle cx="15" cy="27" r="7.5" fill="#18181b" stroke="#09090b" strokeWidth="2.8" />
                    <circle cx="15" cy="27" r="3.6" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                    <circle cx="45" cy="27" r="7.5" fill="#18181b" stroke="#09090b" strokeWidth="2.8" />
                    <circle cx="45" cy="27" r="3.6" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                    {/* Escapamento cromado */}
                    <path d="M12 24 L25 24 L27 27 L12 27 Z" fill="#cbd5e1" stroke="#09090b" strokeWidth="2" />
                    {/* Baú de Pizza Traseiro (Vermelho/Laranja com etiqueta) */}
                    <rect x="4" y="9" width="13" height="11" rx="2.5" fill="#dc2626" stroke="#09090b" strokeWidth="2.6" />
                    <rect x="6.5" y="11.5" width="8" height="3.5" rx="1" fill="#fde047" />
                    {/* Quadro & Tanque da Moto */}
                    <path
                      d="M17 20 L25 14 L38 14 L46 21 L44 26 L22 26 Z"
                      fill="#f97316"
                      stroke="#09090b"
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                    />
                    <path d="M27 14 L36 14 L34 19 L25 19 Z" fill="#fbbf24" stroke="#09090b" strokeWidth="1.8" />
                    {/* Assento & Guidão + Para-lama */}
                    <path d="M18 17 L27 17" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
                    <path d="M36 14 L39 7 L44 7" fill="none" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="47.5" cy="14.5" r="3" fill="#fef08a" stroke="#09090b" strokeWidth="2" />
                  </svg>
                  <span>{tr('MODO MOTO')}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchPlayMode('caramelo')}
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                title={tr('Jogar no Modo Caramelo')}
                className={`relative p-1 border-2 border-[#140702] shadow-[0_6px_14px_rgba(0,0,0,0.85)] cursor-pointer transition-transform hover:scale-[1.02] active:scale-95 ${
                  difficulty === 'extreme'
                    ? playMode === 'caramelo'
                      ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                      : 'bg-gradient-to-b from-[#7f1d1d] to-[#1c0404]'
                    : playMode === 'caramelo'
                    ? 'bg-gradient-to-b from-[#86efac] via-[#22c55e] to-[#14532d]'
                    : 'bg-gradient-to-b from-[#166534] to-[#052e16]'
                }`}
              >
                <div
                  style={{
                    clipPath:
                      'polygon(6px 0%, calc(100% - 6px) 0%, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0% calc(100% - 6px), 0% 6px)',
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2.5px #140702',
                  }}
                  className={`py-2 px-3 border flex items-center justify-center gap-2 font-fun font-black text-xs sm:text-sm uppercase text-white ${
                    difficulty === 'extreme'
                      ? playMode === 'caramelo'
                        ? 'bg-gradient-to-b from-[#b91c1c] via-[#7f1d1d] to-[#2a0404] border-[#fca5a5] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                        : 'bg-gradient-to-b from-[#450a0a] via-[#260404] to-[#0f0101] border-[#991b1b]/60 opacity-90'
                      : playMode === 'caramelo'
                      ? 'bg-gradient-to-b from-[#22c55e] via-[#16a34a] to-[#14532d] border-[#bbf7d0] shadow-[inset_0_2px_0_rgba(255,255,255,0.55)]'
                      : 'bg-gradient-to-b from-[#14532d] via-[#064e3b] to-[#022c22] border-[#22c55e]/50 opacity-90'
                  }`}
                >
                  {/* Ícone SVG Cartoon 3D do Cachorro Caramelo com Coleira Vermelha (Zero Emoji) */}
                  <svg viewBox="0 0 56 38" className="w-8 h-6 sm:w-9 sm:h-6 flex-shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]">
                    {/* Orelhas caídas */}
                    <path d="M14 14 Q9 22 14 25 Q18 22 18 15 Z" fill="#92400e" stroke="#09090b" strokeWidth="2.4" strokeLinejoin="round" />
                    <path d="M42 14 Q47 22 42 25 Q38 22 38 15 Z" fill="#92400e" stroke="#09090b" strokeWidth="2.4" strokeLinejoin="round" />
                    {/* Coleira Vermelha + Pingente Dourado */}
                    <rect x="19" y="27" width="18" height="5" rx="2.5" fill="#dc2626" stroke="#09090b" strokeWidth="2.2" />
                    <circle cx="28" cy="33" r="3" fill="#facc15" stroke="#09090b" strokeWidth="1.8" />
                    {/* Cabeça Caramelo */}
                    <ellipse cx="28" cy="17" rx="12.5" ry="11.5" fill="#f59e0b" stroke="#09090b" strokeWidth="2.6" />
                    {/* Testinha iluminada & Focinho bege */}
                    <ellipse cx="28" cy="21.5" rx="8.5" ry="6.2" fill="#fef3c7" stroke="#09090b" strokeWidth="2" />
                    {/* Olhos expressivos */}
                    <circle cx="23" cy="14" r="2.5" fill="#09090b" />
                    <circle cx="22.3" cy="13.2" r="0.9" fill="#ffffff" />
                    <circle cx="33" cy="14" r="2.5" fill="#09090b" />
                    <circle cx="32.3" cy="13.2" r="0.9" fill="#ffffff" />
                    {/* Nariz & Língua */}
                    <ellipse cx="28" cy="19.5" rx="3.4" ry="2.2" fill="#09090b" />
                    <ellipse cx="27.2" cy="18.9" rx="1" ry="0.6" fill="#ffffff" opacity="0.6" />
                    <path d="M25.5 24 Q28 28.5 30.5 24 Z" fill="#f43f5e" stroke="#09090b" strokeWidth="1.5" />
                  </svg>
                  <span>{tr('MODO CARAMELO')}</span>
                </div>
              </button>
            </div>

            {/* BARRA UNIFICADA DE DIFICULDADES FIEL À IMAGEM: ESTRELAS CARTOON SVG 3D + CAVEIRA VERMELHA SVG + CADEADO DOURADO SVG + MODAL EXPLICATIVO DE DESBLOQUEIO */}
            <div
              className={`w-full max-w-[580px] p-1.5 rounded-2xl border-2 shadow-[0_8px_22px_rgba(0,0,0,0.9)] grid grid-cols-5 gap-1 sm:gap-1.5 ${
                difficulty === 'extreme'
                  ? 'bg-[#1c0303] border-[#ef4444]'
                  : 'bg-[#1a0d06] border-[#d97706]'
              }`}
            >
              {(
                [
                  { id: 'easy', label: 'FÁCIL' },
                  { id: 'medium', label: 'MÉDIO' },
                  { id: 'hard', label: 'DIFÍCIL' },
                ] as const
              ).map((mode) => {
                const isSelected = difficulty === mode.id;
                const earnedStars = difficultyStars[mode.id] || 0;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      const wasExtreme = difficulty === 'extreme';
                      React.startTransition(() => {
                        setDifficulty(mode.id);
                        if (selectedMapId === 'inferno') {
                          const fallback = lastNormalMapIdRef.current || 'favela';
                          setSelectedMapId(fallback);
                          try {
                            localStorage.setItem('caramelo_selected_map_id', fallback);
                          } catch {}
                        }
                      });
                      if (wasExtreme) {
                        sound.setMenuExtremeMode(false);
                      }
                      try {
                        localStorage.setItem('caramelo_difficulty_v2', mode.id);
                      } catch {}
                    }}
                    className={`py-1.5 px-1.5 rounded-xl font-fun font-black uppercase transition-all cursor-pointer flex flex-col items-center justify-center leading-none border-2 ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-[#fef08a] text-[#1f0901] shadow-[0_0_14px_rgba(251,191,36,0.65)] scale-[1.03]'
                        : 'bg-[#120804] border-[#3b1c0c] text-white/90 hover:border-[#fbbf24]/60'
                    }`}
                  >
                    <span
                      className="text-[10px] sm:text-xs tracking-wide text-white"
                      style={{
                        paintOrder: 'stroke fill',
                        WebkitTextStroke: '2.2px #140702',
                      }}
                    >
                      {tr(mode.label)}
                    </span>
                    <DifficultyTenStarsBadge earnedStars={earnedStars} />
                  </button>
                );
              })}

              {/* BOTÃO EXTREMO (HARDCORE): BLOQUEADO INICIALMENTE ATÉ VENCER O DIFÍCIL -> ABRE MODAL EXPLICATIVO AO CLICAR! */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  if (!unlockedHardcore) {
                    setLockedModeModal('extreme');
                    return;
                  }
                  if (difficulty === 'extreme') {
                    const fallback = lastNormalMapIdRef.current || 'favela';
                    React.startTransition(() => {
                      setDifficulty('easy');
                      setSelectedMapId(fallback);
                    });
                    sound.setMenuExtremeMode(false);
                    try {
                      localStorage.setItem('caramelo_difficulty_v2', 'easy');
                      localStorage.setItem('caramelo_selected_map_id', fallback);
                    } catch {}
                  } else {
                    React.startTransition(() => {
                      setDifficulty('extreme');
                    });
                    sound.setMenuExtremeMode(true);
                    try {
                      localStorage.setItem('caramelo_difficulty_v2', 'extreme');
                    } catch {}
                  }
                }}
                className={`relative py-1.5 px-1.5 rounded-xl font-fun font-black uppercase transition-all cursor-pointer flex flex-col items-center justify-center leading-none border-2 ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#dc2626] via-[#7f1d1d] to-[#1f0404] border-[#fde047] ring-2 ring-red-500 scale-[1.03] shadow-[0_0_18px_rgba(239,68,68,0.85)] text-white'
                    : unlockedHardcore
                    ? 'bg-gradient-to-b from-[#3b0707] to-[#140202] border-[#dc2626]/80 text-white hover:border-[#ef4444]'
                    : 'bg-[#1a0606]/95 border-[#991b1b]/70 text-stone-200 hover:border-red-400'
                }`}
                title={
                  unlockedHardcore
                    ? tr('Modo Hardcore (Inferno)')
                    : tr('Clique para ver como desbloquear o Modo Hardcore!')
                }
              >
                {!unlockedHardcore && (
                  <span className="absolute -top-2 -right-1.5 w-5 h-5 rounded-full bg-[#1a0808] border border-amber-400 flex items-center justify-center shadow-md">
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5">
                      <path d="M7 11 V8 C7 5.2 9.2 3 12 3 C14.8 3 17 5.2 17 8 V11" fill="none" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
                      <rect x="5" y="10" width="14" height="11" rx="2.5" fill="#f59e0b" stroke="#140702" strokeWidth="2.2" />
                      <circle cx="12" cy="15.5" r="1.6" fill="#140702" />
                    </svg>
                  </span>
                )}
                <div className="flex items-center gap-1">
                  {/* Caveira Vermelha Cartoon SVG 3D */}
                  <svg viewBox="0 0 24 24" className="w-4 h-4 flex-shrink-0 drop-shadow">
                    <path
                      d="M12 2 C6.5 2 3 6 3 11 C3 14.2 4.8 16.8 7 18 L7 21 L17 21 L17 18 C19.2 16.8 21 14.2 21 11 C21 6 17.5 2 12 2 Z"
                      fill="#ef4444"
                      stroke="#140702"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    <circle cx="8.5" cy="11" r="2.2" fill="#140702" />
                    <circle cx="15.5" cy="11" r="2.2" fill="#140702" />
                    <path d="M10 18 V21 M14 18 V21" stroke="#140702" strokeWidth="2" />
                  </svg>
                  <span
                    className="text-[9.5px] sm:text-[11px] tracking-tight text-white"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '2px #140702',
                    }}
                  >
                    {tr('EXTREMO')}
                  </span>
                </div>
                <DifficultyTenStarsBadge earnedStars={difficultyStars.extreme || 0} />
              </button>

              {/* MODO INFINITO: GRATUITO E LIBERADO PARA TODOS (SEM PIZZAS, MOEDAS 10 E 50)! */}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  const wasExtreme = difficulty === 'extreme';
                  setDifficulty('infinite');
                  if (wasExtreme) {
                    sound.setMenuExtremeMode(false);
                  }
                  try {
                    localStorage.setItem('caramelo_difficulty_v2', 'infinite');
                  } catch {}
                }}
                className={`relative py-1.5 px-1.5 rounded-xl font-fun font-black uppercase transition-all cursor-pointer flex flex-col items-center justify-center leading-none border-2 ${
                  difficulty === 'infinite'
                    ? 'bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#1e3a8a] border-[#fde047] ring-2 ring-cyan-300 scale-[1.03] shadow-[0_0_18px_rgba(56,189,248,0.85)] text-white'
                    : 'bg-gradient-to-b from-[#082f49] to-[#041320] border-[#38bdf8]/80 text-cyan-100 hover:border-[#7dd3fc]'
                }`}
                title={tr('Modo Infinito Grátis: Sem entrega de pizzas, moedas de 10 e 50! Bateu acabou — e no Caramelo, morder todos os corações do Motoboy vence a corrida!')}
              >
                <div className="flex items-center gap-1">
                  {/* Símbolo Infinito SVG 3D */}
                  <svg viewBox="0 0 28 16" className="w-4 h-3 flex-shrink-0">
                    <path
                      d="M7 3 C3.5 3, 2 7, 3.5 10 C5 13, 9.5 12, 14 8 C18.5 4, 23 3, 24.5 6 C26 9, 24.5 13, 21 13 C17.5 13, 15.5 10, 14 8 C12.5 6, 9.5 3, 7 3 Z"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span
                    className="text-[9.5px] sm:text-[11px] tracking-tight text-white"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '2px #140702',
                    }}
                  >
                    {tr('INFINITO')}
                  </span>
                </div>
                <span className="text-[7.5px] sm:text-[8px] font-extrabold text-cyan-300 mt-0.5 whitespace-nowrap leading-none">
                  {(currentUser?.stats?.maiorPontuacao ?? 0) > 0
                    ? `REC: ${currentUser?.stats?.maiorPontuacao}`
                    : tr('GRÁTIS • VEL. ∞')}
                </span>
                <DifficultyTenStarsBadge earnedStars={difficultyStars.infinite || 0} />
              </button>
            </div>
          </div>

          {/* INFERIOR 100% FIEL À IMAGEM DE REFERÊNCIA: 4 CARTÕES CHANFRADOS COM MOLDURA DOURADA/BRONZE, SILHUETA DA FAVELA AO FUNDO E SEM TRUNCAMENTO */}
          <div
            style={{
              animation: !lobbyExiting
                ? 'cartoonMenuBandIn 300ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both'
                : undefined,
            }}
            className={`relative z-20 w-full max-w-5xl grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3 mt-auto mb-1.5 ${
              lobbyExiting ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            {/* CARTÃO 1: GARAGEM (AZUL VIBRANTE OU RUBI SOMBRIO NO EXTREMO) */}
            <button
              onClick={() => {
                sound.playClick();
                setGarageModalScope('garage');
                setSelectedGarageMotoId(equippedMotoId);
                setGarageSection('motos');
                setShowSkinsModal(true);
              }}
              style={{
                clipPath:
                  'polygon(11px 0%, calc(100% - 11px) 0%, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0% calc(100% - 11px), 0% 11px)',
              }}
              className={`group menu-interactive-card relative p-[5px] border-2 border-[#140702] shadow-[0_10px_22px_rgba(0,0,0,0.9)] cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform ${
                difficulty === 'extreme'
                  ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                  : 'bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#78350f]'
              }`}
            >
              <div
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                className={`relative h-full px-1.5 sm:px-3 py-2.5 sm:py-3.5 border-2 border-[#140702] flex flex-col items-center justify-center text-center overflow-hidden ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#991b1b] via-[#450a0a] to-[#140202] shadow-[inset_0_2px_0_rgba(255,160,160,0.5),inset_0_-4px_0_rgba(15,2,2,0.95)]'
                    : 'bg-gradient-to-b from-[#00b4ff] via-[#0284c7] to-[#082f68] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),inset_0_-4px_0_rgba(6,28,74,0.9)]'
                }`}
              >
                {/* Silhueta da Quebrada / Favela ao fundo (idêntico à imagem de referência!) */}
                <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none">
                  <path d="M0 100 L0 48 L22 48 L22 30 L42 30 L42 62 L68 42 L100 32 L134 45 L158 58 L158 26 L182 26 L182 48 L200 48 L200 100 Z" fill={difficulty === 'extreme' ? '#1c0202' : '#031b42'} />
                  <path d="M25 100 Q100 42 175 100 Z" fill={difficulty === 'extreme' ? '#2e0404' : '#042454'} />
                </svg>

                <div className="relative z-10 w-11 h-11 sm:w-14 sm:h-14 flex-shrink-0 drop-shadow-[0_5px_4px_rgba(0,0,0,0.75)] group-hover:scale-110 transition-transform">
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <rect x="10" y="26" width="44" height="32" rx="4" fill="#facc15" stroke="#140702" strokeWidth="4" />
                    <rect x="16" y="36" width="14" height="22" fill="#0284c7" stroke="#140702" strokeWidth="3.2" />
                    <rect x="34" y="36" width="14" height="14" fill="#7dd3fc" stroke="#140702" strokeWidth="3.2" />
                    <path d="M6 28 L12 10 L52 10 L58 28 Z" fill="#dc2626" stroke="#140702" strokeWidth="4" strokeLinejoin="round" />
                    <path d="M18 28 L21 10 L30 10 L28 28 Z" fill="#ffffff" />
                    <path d="M36 28 L37 10 L46 10 L47 28 Z" fill="#ffffff" />
                    <rect x="6" y="25" width="52" height="6" rx="3" fill="#ef4444" stroke="#140702" strokeWidth="3.2" />
                  </svg>
                </div>
                <span
                  className="relative z-10 font-fun font-black text-xs sm:text-lg text-white uppercase leading-none tracking-wide mt-1"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3.2px #140702',
                    textShadow: '0 2px 0 #140702',
                  }}
                >
                  {tr('GARAGEM')}
                </span>
                <span className="relative z-10 text-[8.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.9)] leading-tight whitespace-nowrap mt-0.5">
                  {tr('20 Motos • Motoboys')}
                </span>
              </div>
            </button>

            {/* CARTÃO 2: CARAMELOS (VERDE VIBRANTE OU RUBI SOMBRIO NO EXTREMO) */}
            <button
              onClick={() => {
                sound.playClick();
                setGarageModalScope('caramelos');
                setSelectedGarageCarameloId(effectiveCarameloId);
                setGarageSection('caramelos');
                setShowSkinsModal(true);
              }}
              style={{
                clipPath:
                  'polygon(11px 0%, calc(100% - 11px) 0%, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0% calc(100% - 11px), 0% 11px)',
              }}
              className={`group menu-interactive-card relative p-[5px] border-2 border-[#140702] shadow-[0_10px_22px_rgba(0,0,0,0.9)] cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform ${
                difficulty === 'extreme'
                  ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                  : 'bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#78350f]'
              }`}
            >
              <div
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                className={`relative h-full px-1.5 sm:px-3 py-2.5 sm:py-3.5 border-2 border-[#140702] flex flex-col items-center justify-center text-center overflow-hidden ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#b91c1c] via-[#580808] to-[#180202] shadow-[inset_0_2px_0_rgba(255,160,160,0.5),inset_0_-4px_0_rgba(15,2,2,0.95)]'
                    : 'bg-gradient-to-b from-[#22c55e] via-[#16a34a] to-[#064e2c] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),inset_0_-4px_0_rgba(4,42,22,0.9)]'
                }`}
              >
                <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none">
                  <path d="M0 100 L0 48 L22 48 L22 30 L42 30 L42 62 L68 42 L100 32 L134 45 L158 58 L158 26 L182 26 L182 48 L200 48 L200 100 Z" fill={difficulty === 'extreme' ? '#1c0202' : '#032b15'} />
                  <path d="M25 100 Q100 42 175 100 Z" fill={difficulty === 'extreme' ? '#2e0404' : '#05381c'} />
                </svg>

                <div className="relative z-10 w-11 h-11 sm:w-14 sm:h-14 flex-shrink-0 drop-shadow-[0_5px_4px_rgba(0,0,0,0.75)] group-hover:scale-110 transition-transform">
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <ellipse cx="32" cy="41" rx="15" ry="12" fill="#f59e0b" stroke="#140702" strokeWidth="4" />
                    <ellipse cx="32" cy="39" rx="11" ry="8" fill="#fde047" />
                    <ellipse cx="15" cy="25" rx="6" ry="8" transform="rotate(-18 15 25)" fill="#fbbf24" stroke="#140702" strokeWidth="3.8" />
                    <ellipse cx="26" cy="17" rx="6" ry="8.5" transform="rotate(-6 26 17)" fill="#fbbf24" stroke="#140702" strokeWidth="3.8" />
                    <ellipse cx="38" cy="17" rx="6" ry="8.5" transform="rotate(6 38 17)" fill="#fbbf24" stroke="#140702" strokeWidth="3.8" />
                    <ellipse cx="49" cy="25" rx="6" ry="8" transform="rotate(18 49 25)" fill="#fbbf24" stroke="#140702" strokeWidth="3.8" />
                  </svg>
                </div>
                <span
                  className="relative z-10 font-fun font-black text-xs sm:text-lg text-white uppercase leading-none tracking-wide mt-1"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3.2px #140702',
                    textShadow: '0 2px 0 #140702',
                  }}
                >
                  {tr('CARAMELOS')}
                </span>
                <span className="relative z-10 text-[8.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.9)] leading-tight whitespace-nowrap mt-0.5">
                  {CARAMELO_CATALOG.length} {tr('Skins 3D')}
                </span>
              </div>
            </button>

            {/* CARTÃO 3: GALERIA (ROXO VIBRANTE OU RUBI SOMBRIO NO EXTREMO) */}
            <button
              onClick={() => {
                sound.playClick();
                setIsGalleryOpen(true);
              }}
              style={{
                clipPath:
                  'polygon(11px 0%, calc(100% - 11px) 0%, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0% calc(100% - 11px), 0% 11px)',
              }}
              className={`group menu-interactive-card relative p-[5px] border-2 border-[#140702] shadow-[0_10px_22px_rgba(0,0,0,0.9)] cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform ${
                difficulty === 'extreme'
                  ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                  : 'bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#78350f]'
              }`}
            >
              <div
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                className={`relative h-full px-1.5 sm:px-3 py-2.5 sm:py-3.5 border-2 border-[#140702] flex flex-col items-center justify-center text-center overflow-hidden ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#7f1d1d] via-[#3b0606] to-[#110101] shadow-[inset_0_2px_0_rgba(255,160,160,0.5),inset_0_-4px_0_rgba(15,2,2,0.95)]'
                    : 'bg-gradient-to-b from-[#b855f7] via-[#7e22ce] to-[#3b0764] shadow-[inset_0_2px_0_rgba(255,255,255,0.6),inset_0_-4px_0_rgba(36,4,66,0.9)]'
                }`}
              >
                <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none">
                  <path d="M0 100 L0 48 L22 48 L22 30 L42 30 L42 62 L68 42 L100 32 L134 45 L158 58 L158 26 L182 26 L182 48 L200 48 L200 100 Z" fill={difficulty === 'extreme' ? '#1c0202' : '#23043d'} />
                  <path d="M25 100 Q100 42 175 100 Z" fill={difficulty === 'extreme' ? '#2e0404' : '#2e0752'} />
                </svg>

                <div className="relative z-10 w-11 h-11 sm:w-14 sm:h-14 flex-shrink-0 drop-shadow-[0_5px_4px_rgba(0,0,0,0.75)] group-hover:scale-110 transition-transform">
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <rect x="10" y="10" width="44" height="44" rx="7" fill="#facc15" stroke="#140702" strokeWidth="4" />
                    <rect x="16" y="16" width="32" height="30" rx="3" fill="#2e1065" stroke="#140702" strokeWidth="3" />
                    <circle cx="24" cy="25" r="4.5" fill="#fde047" />
                    <path d="M17 44 L28 30 L36 38 L41 33 L47 44 Z" fill="#f59e0b" />
                  </svg>
                </div>
                <span
                  className="relative z-10 font-fun font-black text-xs sm:text-lg text-white uppercase leading-none tracking-wide mt-1"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3.2px #140702',
                    textShadow: '0 2px 0 #140702',
                  }}
                >
                  {tr('GALERIA')}
                </span>
                <span className="relative z-10 text-[8.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.9)] leading-tight whitespace-nowrap mt-0.5">
                  {tr('De artes e coleções')}
                </span>
              </div>
            </button>

            {/* CARTÃO 4: CONFIGURAÇÕES (LARANJA VIBRANTE OU RUBI SOMBRIO NO EXTREMO) */}
            <button
              onClick={() => {
                sound.playClick();
                setIsSettingsOpen(true);
              }}
              style={{
                clipPath:
                  'polygon(11px 0%, calc(100% - 11px) 0%, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0% calc(100% - 11px), 0% 11px)',
              }}
              className={`group menu-interactive-card relative p-[5px] border-2 border-[#140702] shadow-[0_10px_22px_rgba(0,0,0,0.9)] cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform ${
                difficulty === 'extreme'
                  ? 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#450a0a]'
                  : 'bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#78350f]'
              }`}
            >
              <div
                style={{
                  clipPath:
                    'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
                }}
                className={`relative h-full px-1 sm:px-2.5 py-2.5 sm:py-3.5 border-2 border-[#140702] flex flex-col items-center justify-center text-center overflow-hidden ${
                  difficulty === 'extreme'
                    ? 'bg-gradient-to-b from-[#991b1b] via-[#450a0a] to-[#140202] shadow-[inset_0_2px_0_rgba(255,160,160,0.5),inset_0_-4px_0_rgba(15,2,2,0.95)]'
                    : 'bg-gradient-to-b from-[#ff7b1c] via-[#ea580c] to-[#7c2d12] shadow-[inset_0_2px_0_rgba(255,255,255,0.65),inset_0_-4px_0_rgba(67,20,7,0.9)]'
                }`}
              >
                <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none">
                  <path d="M0 100 L0 48 L22 48 L22 30 L42 30 L42 62 L68 42 L100 32 L134 45 L158 58 L158 26 L182 26 L182 48 L200 48 L200 100 Z" fill={difficulty === 'extreme' ? '#1c0202' : '#431407'} />
                  <path d="M25 100 Q100 42 175 100 Z" fill={difficulty === 'extreme' ? '#2e0404' : '#541a08'} />
                </svg>

                <div className="relative z-10 w-11 h-11 sm:w-14 sm:h-14 flex-shrink-0 drop-shadow-[0_5px_4px_rgba(0,0,0,0.75)] group-hover:rotate-45 transition-transform duration-300">
                  <svg viewBox="0 0 64 64" className="w-full h-full">
                    <path
                      d="M27 8 L37 8 L39 15 L45 18 L52 14 L58 21 L54 28 L56 34 L62 38 L59 47 L52 46 L47 51 L49 58 L39 60 L35 54 L29 54 L25 60 L15 58 L17 51 L12 46 L5 47 L2 38 L8 34 L10 28 L6 21 L12 14 L19 18 L25 15 Z"
                      fill="#f1f5f9"
                      stroke="#140702"
                      strokeWidth="4"
                      strokeLinejoin="round"
                    />
                    <circle cx="32" cy="34" r="10.5" fill="#475569" stroke="#140702" strokeWidth="3.5" />
                  </svg>
                </div>
                <span
                  className="relative z-10 font-fun font-black text-[10.5px] sm:text-base md:text-lg text-white uppercase leading-none tracking-tight mt-1 whitespace-nowrap"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3px #140702',
                    textShadow: '0 2px 0 #140702',
                  }}
                >
                  {tr('CONFIGURAÇÕES')}
                </span>
                <span className="relative z-10 text-[8.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.9)] leading-tight whitespace-nowrap mt-0.5">
                  {tr('Ajustes do jogo')}
                </span>
              </div>
            </button>

            {/* Botão PODERES (Loja de Poderes Especiais) */}
            <button
              type="button"
              onClick={() => {
                sound.playUiClick('confirm');
                setShowPowersModal(true);
              }}
              aria-label={tr('Abrir Loja de Poderes Especiais')}
              className="col-span-2 sm:col-span-1 group relative rounded-xl sm:rounded-2xl p-[3px] bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] border-[2.5px] sm:border-[3px] border-[#140702] shadow-[0_4px_0_#140702] sm:shadow-[0_6px_0_#140702] hover:brightness-110 active:translate-y-0.5 transition-all"
            >
              <div className="relative overflow-hidden rounded-[9px] sm:rounded-[11px] bg-gradient-to-b from-[#38bdf8] via-[#16a34a] to-[#065f46] border-[1.5px] border-white/50 px-2 py-2 sm:py-3 flex flex-col items-center justify-center min-h-[70px] sm:min-h-[112px]">
                <div className="absolute -right-2 -top-2 w-10 h-10 rounded-full bg-[#fde047]/35 pointer-events-none" />
                {(() => {
                  const totalStock =
                    (powerInventory.immunity ?? 0) +
                    (powerInventory.magnet ?? 0) +
                    (powerInventory.helicopter ?? 0);
                  return totalStock > 0 ? (
                    <span className="absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 rounded-full bg-[#fde047] border-[2px] border-[#140702] text-[#140702] font-fun font-black text-[9px] sm:text-[10px] leading-none shadow">
                      ×{totalStock}
                    </span>
                  ) : (
                    <span className="absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 rounded-full bg-[#f97316] border-[2px] border-[#140702] text-white font-fun font-black text-[8px] sm:text-[9px] leading-none animate-pulse">
                      {tr('NOVO!')}
                    </span>
                  );
                })()}
                <div className="relative z-10 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform">
                  <img
                    src="/images/powers/shop_icon.jpg"
                    alt={tr('Loja de Poderes')}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover border-[2.5px] border-[#1f0901] shadow-[0_3px_0_#140702]"
                    draggable={false}
                  />
                </div>
                <span
                  className="relative z-10 font-fun font-black text-[10.5px] sm:text-base md:text-lg text-[#fef08a] uppercase leading-none tracking-tight mt-1 whitespace-nowrap"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3px #140702',
                    textShadow: '0 2px 0 #140702',
                  }}
                >
                  {tr('PODERES')}
                </span>
                <span className="relative z-10 text-[8.5px] sm:text-xs font-extrabold text-white drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.9)] leading-tight whitespace-nowrap mt-0.5">
                  {tr('Escudo • Ímã • Aéreo')}
                </span>
              </div>
            </button>
          </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          JANELA EXPLICATIVA DE DESBLOQUEIO DE MODO (HARDCORE / INFINITO — ITEM 2)
          ========================================================================= */}
      {lockedModeModal && (
        <div className="fixed inset-0 z-[94] flex items-center justify-center p-4 bg-black/88 animate-fade-in select-none">
          <div className="relative max-w-md w-full rounded-3xl p-1.5 bg-gradient-to-b from-[#fde047] via-[#d97706] to-[#451a03] border-[3px] border-[#140702] shadow-[0_18px_45px_rgba(0,0,0,0.95)]">
            <div className="rounded-[20px] bg-gradient-to-b from-[#1c0d06] via-[#120804] to-[#080301] border-2 border-amber-500/50 p-5 sm:p-6 flex flex-col items-center text-center">
              {/* Ícone de Cadeado Dourado 3D Grande */}
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-b from-[#3b1c0c] to-[#140702] border-2 border-[#fbbf24] shadow-[0_0_25px_rgba(251,191,36,0.45)] flex items-center justify-center mb-3">
                <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow">
                  <path d="M18 28 V20 C18 12.3 24.3 6 32 6 C39.7 6 46 12.3 46 20 V28" fill="none" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
                  <rect x="13" y="26" width="38" height="30" rx="6" fill="#f59e0b" stroke="#140702" strokeWidth="4" />
                  <rect x="17" y="30" width="30" height="8" rx="3" fill="#fde047" opacity="0.6" />
                  <circle cx="32" cy="40" r="4" fill="#140702" />
                  <path d="M32 43 V49" stroke="#140702" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </div>

              <span className="px-3 py-0.5 rounded-full bg-red-950/90 border border-red-400 text-[10px] font-black uppercase tracking-wider text-red-200 mb-1">
                {tr('MODO BLOQUEADO • PROGRESSÃO OFICIAL')}
              </span>

              <h3
                className="font-fun font-black text-2xl sm:text-3xl text-[#fde047] uppercase tracking-wide"
                style={{
                  paintOrder: 'stroke fill',
                  WebkitTextStroke: '3px #140702',
                }}
              >
                {lockedModeModal === 'extreme'
                  ? tr('Modo Hardcore (Extremo)')
                  : lockedModeModal === 'diabo'
                  ? tr('Caramelo do Mau (Outros Modos)')
                  : tr('Modo Infinito ∞')}
              </h3>

              <p className="text-xs sm:text-sm text-amber-100/90 font-semibold mt-2 leading-relaxed">
                {lockedModeModal === 'extreme'
                  ? tr('Para desbloquear o temido Modo Hardcore e enfrentar o Caramelo do Mau na Estrada do Inferno, você precisa provar sua habilidade vencendo uma partida no Modo Difícil!')
                  : lockedModeModal === 'diabo'
                  ? tr('No Modo Hardcore você já pode jogar com o Caramelo do Mau! Para liberar o Caramelo do Mau nos modos Fácil, Médio, Difícil e Infinito, zere o Modo Hardcore ao menos uma vez.')
                  : tr('Modo Infinito gratuito com moedas de 10 e 50 e velocidade crescente! Se o Motoboy ou Caramelo bater nos veículos a corrida acaba na hora; no modo Caramelo, morder todos os corações do Motoboy vence a partida!')}
              </p>

              {/* Caixa de Requisitos e Progresso Atual */}
              <div className="w-full mt-4 p-3.5 rounded-2xl bg-black/70 border border-amber-500/40 text-left space-y-2.5">
                <div className="flex items-center justify-between text-xs font-black text-amber-300 uppercase">
                  <span>{tr('Progresso de Desbloqueio')}</span>
                  <span>
                    {lockedModeModal === 'extreme'
                      ? unlockedHardcore
                        ? `1 / 1 (${tr('Concluído')})`
                        : `0 / 1 ${tr('Vitória')}`
                      : lockedModeModal === 'diabo'
                      ? hardcoreCleared
                        ? `1 / 1 (${tr('Concluído')})`
                        : `0 / 1 ${tr('Vitória')}`
                      : unlockedInfinite
                      ? `2 / 2 (${tr('Concluído')})`
                      : unlockedHardcore
                      ? `1 / 2 ${tr('Etapas')}`
                      : `0 / 2 ${tr('Etapas')}`}
                  </span>
                </div>

                <div className="w-full h-3 rounded-full bg-[#1a0d06] border border-amber-500/50 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#f59e0b] to-[#4ade80] transition-all"
                    style={{
                      width:
                        lockedModeModal === 'extreme'
                          ? unlockedHardcore
                            ? '100%'
                            : '15%'
                          : lockedModeModal === 'diabo'
                          ? hardcoreCleared
                            ? '100%'
                            : '15%'
                          : unlockedInfinite
                          ? '100%'
                          : unlockedHardcore
                          ? '50%'
                          : '12%',
                    }}
                  />
                </div>

                <div className="space-y-1.5 pt-1 text-xs font-bold">
                  {lockedModeModal === 'diabo' ? (
                    <div className="flex items-center gap-2 text-stone-200">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                          hardcoreCleared
                            ? 'bg-emerald-500 text-black'
                            : 'bg-red-500/30 border border-red-400 text-red-200'
                        }`}
                      >
                        {hardcoreCleared ? '✓' : '1'}
                      </span>
                      <span>
                        {tr('Vencer uma partida no Modo Hardcore (Extremo)')}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 text-stone-200">
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${unlockedHardcore ? 'bg-emerald-500 text-black' : 'bg-amber-500/30 border border-amber-400 text-amber-200'}`}>
                          {unlockedHardcore ? '✓' : '1'}
                        </span>
                        <span>{tr('Vencer 1 corrida completa no Modo Difícil')}</span>
                      </div>
                      {lockedModeModal === 'infinite' && (
                        <div className="flex items-center gap-2 text-stone-200">
                          <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${unlockedInfinite ? 'bg-emerald-500 text-black' : 'bg-red-500/30 border border-red-400 text-red-200'}`}>
                            {unlockedInfinite ? '✓' : '2'}
                          </span>
                          <span>{tr('Vencer o desafio do Modo Hardcore (Extremo)')}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full mt-5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    const isDiaboModal = lockedModeModal === 'diabo';
                    const targetDiff = isDiaboModal
                      ? 'extreme'
                      : lockedModeModal === 'infinite' && unlockedHardcore
                      ? 'extreme'
                      : 'hard';
                    setDifficulty(targetDiff);
                    if (isDiaboModal) {
                      setShowSkinsModal(false);
                      setIsStageFullscreen3D(false);
                    }
                    if (targetDiff === 'extreme') {
                      sound.setMenuExtremeMode(true);
                    } else {
                      sound.setMenuExtremeMode(false);
                    }
                    try {
                      localStorage.setItem('caramelo_difficulty_v2', targetDiff);
                    } catch {}
                    setLockedModeModal(null);
                  }}
                  className="py-3 px-4 rounded-xl bg-gradient-to-b from-[#4ade80] via-[#16a34a] to-[#15803d] border-2 border-[#bbf7d0] font-fun font-black text-xs sm:text-sm text-white uppercase tracking-wider shadow-lg cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2px #140702',
                  }}
                >
                  {lockedModeModal === 'diabo' ||
                  (lockedModeModal === 'infinite' && unlockedHardcore)
                    ? tr('SELECIONAR HARDCORE')
                    : tr('IR PARA MODO DIFÍCIL')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setLockedModeModal(null);
                  }}
                  className="py-3 px-4 rounded-xl bg-gradient-to-b from-[#3f3f46] to-[#18181b] border-2 border-zinc-400 font-fun font-black text-xs sm:text-sm text-white uppercase tracking-wider shadow-md cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform"
                >
                  ENTENDI, VOLTAR
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TRANSIÇÃO CINEMATOGRÁFICA DE CORTE NA TELA (TELA RACHANDO E SE ABRINDO DIRETO NA CUTSCENE!)
          ========================================================================= */}
      {extremeSlashTransition && (
        <div
          className="fixed inset-0 z-[99] pointer-events-none overflow-hidden select-none"
          style={{ contain: 'layout style paint' }}
        >
          {/* Pulso Incandescente GPU-composited */}
          <div
            className="absolute inset-0 bg-[#b91c1c] will-change-[opacity]"
            style={{ animation: 'infernoPortalFlash 680ms ease-out forwards' }}
          />

          {/* Onda de Choque Circular Carmesim */}
          <div
            className="absolute left-1/2 top-1/2 w-[50vmin] h-[50vmin] rounded-full border-[5px] border-[#fde047] will-change-transform"
            style={{ animation: 'infernoShockwaveRing 800ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />

          {/* Metade Superior Esquerda Quebrando */}
          <div
            className="absolute inset-0 will-change-transform bg-gradient-to-br from-[#7f1d1d] via-[#1c0303] to-black"
            style={{
              clipPath: 'polygon(0% 0%, 100% 0%, 100% 12%, 0% 88%)',
              animation: 'slashTopHalfSplit 840ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          />

          {/* Metade Inferior Direita Quebrando */}
          <div
            className="absolute inset-0 will-change-transform bg-gradient-to-tl from-[#7f1d1d] via-[#1c0303] to-black"
            style={{
              clipPath: 'polygon(0% 88%, 100% 12%, 100% 100%, 0% 100%)',
              animation: 'slashBottomHalfSplit 840ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          />

          {/* Rasgo Diagonal Incandescente */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="relative z-10 w-full h-full will-change-transform"
            style={{ animation: 'slashLaserFlash 800ms ease-out forwards' }}
          >
            <line x1="0" y1="880" x2="1000" y2="120" stroke="#ef4444" strokeWidth="52" opacity="0.65" />
            <line x1="0" y1="880" x2="1000" y2="120" stroke="#f97316" strokeWidth="24" />
            <line x1="0" y1="880" x2="1000" y2="120" stroke="#fef08a" strokeWidth="9" />
            <polyline points="260,682 215,590 245,515" fill="none" stroke="#fde047" strokeWidth="4.5" opacity="0.9" />
            <polyline points="520,485 570,565 545,640" fill="none" stroke="#fde047" strokeWidth="4.5" opacity="0.9" />
            <polyline points="720,332 685,245 730,185" fill="none" stroke="#fde047" strokeWidth="4.5" opacity="0.9" />
          </svg>
        </div>
      )}

      {/* =========================================================================
          ITEM 5: TELA DE CONFIRMAÇÃO AO INICIAR O MODO EXTREMO (CARAMELO DIABO)
          Layout Esculpido Dark & Imponente (Fundo Preto + Detalhes Vermelhos + Voz de Monstro + Digitação Animada)
          ========================================================================= */}
      {showExtremeConfirmModal && (
        <div className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-5 bg-black/95 animate-fade-in overflow-hidden select-none">
          {/* Atmosfera Abissal Preta e Vermelha Profunda */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(153,27,27,0.42) 0%, rgba(30,4,4,0.92) 52%, rgba(2,0,0,0.99) 100%)',
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#991b1b]/50 via-[#dc2626]/15 to-transparent pointer-events-none" />

          {/* Brasas e Cristais Vermelhos Flutuando */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {[
              { l: '8%', s: 10, d: '0s', dur: '2.1s', c: '#ef4444' },
              { l: '19%', s: 14, d: '0.3s', dur: '2.5s', c: '#dc2626' },
              { l: '32%', s: 9, d: '0.7s', dur: '1.8s', c: '#f97316' },
              { l: '47%', s: 15, d: '0.15s', dur: '2.3s', c: '#ef4444' },
              { l: '63%', s: 12, d: '0.55s', dur: '2.0s', c: '#dc2626' },
              { l: '77%', s: 14, d: '0.1s', dur: '2.4s', c: '#f97316' },
              { l: '90%', s: 10, d: '0.45s', dur: '1.9s', c: '#ef4444' },
            ].map((emb, idx) => (
              <div
                key={idx}
                className="absolute bottom-4 rotate-45 border border-black"
                style={{
                  left: emb.l,
                  width: `${emb.s}px`,
                  height: `${emb.s}px`,
                  backgroundColor: emb.c,
                  boxShadow: `0 0 16px ${emb.c}`,
                  animation: `infernoEmberRise ${emb.dur} ease-in ${emb.d} infinite`,
                }}
              />
            ))}
          </div>

          {/* Estrutura Esculpida Estilo Boss Arcade (Sem caixa externa quadrada — silhueta imponente da referência!) */}
          <div className="relative z-10 max-w-lg w-full flex flex-col items-center text-center">
            {/* 1. Topo Esculpido com Ombreiras Rubi/Obsidiana, Chamas Laterais e Retrato Central */}
            <div className="relative w-full flex flex-col items-center">
              {/* Badge Superior Cravada no Topo do Brasão */}
              <div className="relative z-30 -mb-3.5 px-6 py-1.5 rounded-full bg-gradient-to-r from-[#450a0a] via-[#dc2626] to-[#450a0a] border-[2.5px] border-[#f59e0b] outline outline-[3px] outline-black shadow-[0_6px_0_#000,0_0_28px_rgba(220,38,38,0.9)] flex items-center gap-2">
                <Flame className="w-4 h-4 sm:w-5 sm:h-5 fill-[#fde047] text-[#ef4444] animate-pulse" />
                <span
                  className="font-fun font-black text-xs sm:text-base uppercase tracking-widest text-white"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2px #090202',
                  }}
                >
                  MODO EXTREMO • INFERNO
                </span>
                <Flame className="w-4 h-4 sm:w-5 sm:h-5 fill-[#fde047] text-[#ef4444] animate-pulse" />
              </div>

              {/* Brasão Alado Superior (Ombreiras Rubi/Preto + Chamas Laterais Animadas + Moldura do Diabo) */}
              <div className="relative w-[92%] sm:w-[88%] pt-6 pb-3 px-4 flex items-center justify-center">
                {/* Asas/Ombreiras Esculpidas em Obsidiana e Rubi */}
                <div
                  className="absolute inset-0 bg-gradient-to-b from-[#7f1d1d] via-[#280404] to-[#070101] border-x-[3px] border-t-[3px] border-[#ef4444] shadow-[0_0_45px_rgba(220,38,38,0.65)]"
                  style={{
                    clipPath:
                      'polygon(0% 14%, 14% 0%, 86% 0%, 100% 14%, 92% 100%, 8% 100%)',
                  }}
                />
                <div
                  className="absolute inset-[5px] bg-gradient-to-b from-[#1a0303] via-[#090101] to-[#030000] pointer-events-none"
                  style={{
                    clipPath:
                      'polygon(1% 15%, 14% 2%, 86% 2%, 99% 15%, 91% 100%, 9% 100%)',
                  }}
                />

                {/* Chamas Cartoon Animadas Subindo nas Laterais do Retrato */}
                <svg
                  viewBox="0 0 100 130"
                  className="absolute left-3 sm:left-6 bottom-1 w-16 h-28 sm:w-20 sm:h-32 pointer-events-none z-10"
                  style={{ animation: 'flameTongueFlicker 0.9s ease-in-out infinite' }}
                >
                  <path
                    d="M55,125 C20,115 5,82 18,46 C24,62 34,58 30,24 C45,42 54,18 46,4 C68,26 82,62 72,125 Z"
                    fill="#dc2626"
                    stroke="#090202"
                    strokeWidth="4"
                  />
                  <path
                    d="M55,125 C30,112 20,84 28,56 C34,68 42,60 40,36 C54,52 64,76 62,125 Z"
                    fill="#f97316"
                  />
                  <path
                    d="M54,125 C38,112 32,90 38,68 C46,80 54,94 54,125 Z"
                    fill="#fde047"
                  />
                </svg>

                <svg
                  viewBox="0 0 100 130"
                  className="absolute right-3 sm:right-6 bottom-1 w-16 h-28 sm:w-20 sm:h-32 pointer-events-none z-10 -scale-x-100"
                  style={{ animation: 'flameTongueFlicker 0.95s ease-in-out 0.2s infinite' }}
                >
                  <path
                    d="M55,125 C20,115 5,82 18,46 C24,62 34,58 30,24 C45,42 54,18 46,4 C68,26 82,62 72,125 Z"
                    fill="#dc2626"
                    stroke="#090202"
                    strokeWidth="4"
                  />
                  <path
                    d="M55,125 C30,112 20,84 28,56 C34,68 42,60 40,36 C54,52 64,76 62,125 Z"
                    fill="#f97316"
                  />
                  <path
                    d="M54,125 C38,112 32,90 38,68 C46,80 54,94 54,125 Z"
                    fill="#fde047"
                  />
                </svg>

                {/* Retrato Central do Caramelo Diabo Sorrindo (Mascote Oficial com Expressão Malandra e Chifres) */}
                <div
                  onClick={() => {
                    sound.playMonsterIntroGrowl();
                    setExtremeTypedChars(EXTREME_DEVIL_SPEECH.length);
                  }}
                  style={{
                    animation:
                      extremeTypedChars < EXTREME_DEVIL_SPEECH.length
                        ? 'monsterTalkBounce 0.22s ease-in-out infinite'
                        : 'sinisterDevilSway 2.4s ease-in-out infinite',
                  }}
                  className="relative z-20 w-44 h-44 sm:w-48 sm:h-48 rounded-2xl overflow-hidden border-[3.5px] border-[#f59e0b] outline outline-[4px] outline-black bg-gradient-to-b from-[#450a0a] via-[#180202] to-black shadow-[0_0_36px_rgba(239,68,68,0.9)] cursor-pointer"
                >
                  <img
                    src="/images/inferno_mascote_diabo.png"
                    alt="Caramelo do Mau Sorrindo"
                    className="w-full h-full object-cover scale-105"
                    draggable={false}
                  />
                  {/* Brilho Rubro Pulsante enquanto fala */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-t from-[#dc2626]/70 via-transparent to-transparent pointer-events-none transition-opacity duration-150 ${
                      extremeTypedChars < EXTREME_DEVIL_SPEECH.length ? 'opacity-95' : 'opacity-55'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* 2. Painel de Fala Dark & Imponente (Fundo Preto + Detalhes Vermelhos + Sem Aspas + Letras Animadas!) */}
            <div
              onClick={() => {
                if (extremeTypedChars < EXTREME_DEVIL_SPEECH.length) {
                  setExtremeTypedChars(EXTREME_DEVIL_SPEECH.length);
                }
              }}
              className="relative z-20 w-full rounded-2xl p-[3px] bg-gradient-to-b from-[#ef4444] via-[#991b1b] to-[#450a0a] outline outline-[4px] outline-black shadow-[0_14px_40px_rgba(0,0,0,0.95),0_0_30px_rgba(220,38,38,0.45)] cursor-pointer"
            >
              {/* Seta Triangular Apontando para o Caramelo Diabo */}
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-6 h-6 bg-[#070202] border-l-[3px] border-t-[3px] border-[#ef4444] rotate-45 z-10" />

              <div className="relative rounded-[13px] bg-gradient-to-b from-[#090203] via-[#050101] to-[#110204] px-4 py-4 sm:px-6 sm:py-5 overflow-hidden">
                {/* Detalhes Vermelhos nos Cantos Internos */}
                <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-[#ef4444]/80 pointer-events-none" />
                <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-[#ef4444]/80 pointer-events-none" />
                <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-[#ef4444]/80 pointer-events-none" />
                <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-[#ef4444]/80 pointer-events-none" />

                {/* Fala Animada Letra por Letra Agrupada por Palavra (Sem Quebrar Palavras no Meio e Sem Aspas!) */}
                <p
                  className={`relative z-10 min-h-[3.4rem] sm:min-h-[3.8rem] font-fun font-black text-base sm:text-xl uppercase leading-snug tracking-wide flex flex-wrap items-center justify-center content-center ${
                    lang === 'ja' ? 'gap-x-0' : 'gap-x-2'
                  } gap-y-1 text-center`}
                  style={{
                    animation:
                      extremeTypedChars >= EXTREME_DEVIL_SPEECH.length
                        ? 'monsterWordTremor 0.28s ease-in-out infinite'
                        : undefined,
                  }}
                >
                  {(() => {
                    const tokens =
                      lang === 'ja'
                        ? EXTREME_DEVIL_SPEECH.split('')
                        : EXTREME_DEVIL_SPEECH.split(' ');
                    let globalIdx = 0;
                    return tokens.map((word, wIdx) => {
                      const wordStart = globalIdx;
                      const chars = word.split('');
                      globalIdx += word.length + (lang === 'ja' ? 0 : 1);
                      if (wordStart >= extremeTypedChars) return null;
                      const visibleCount = Math.min(chars.length, extremeTypedChars - wordStart);
                      return (
                        <span key={wIdx} className="inline-flex whitespace-nowrap">
                          {chars.slice(0, visibleCount).map((ch, cIdx) => (
                            <span
                              key={wordStart + cIdx}
                              className="inline-block text-[#ff2e2e]"
                              style={{
                                paintOrder: 'stroke fill',
                                WebkitTextStroke: '2.2px #000000',
                                textShadow: '0 3px 0 #450a0a, 0 0 12px rgba(239,68,68,0.65)',
                                animation: 'monsterCharPop 0.22s cubic-bezier(0.34,1.56,0.64,1) forwards',
                              }}
                            >
                              {ch}
                            </span>
                          ))}
                        </span>
                      );
                    });
                  })()}
                  {extremeTypedChars < EXTREME_DEVIL_SPEECH.length && (
                    <span className="inline-block w-2.5 h-5 sm:h-6 ml-0.5 bg-[#ef4444] animate-pulse shadow-[0_0_10px_#ef4444]" />
                  )}
                </p>

                {/* Divisor Vermelho Rubi Estilizado */}
                <div className="my-3 flex items-center justify-center gap-2">
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#dc2626] to-[#ef4444]" />
                  <Flame className="w-4 h-4 fill-[#ef4444] text-[#fde047]" />
                  <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#dc2626] to-[#ef4444]" />
                </div>

                {/* Detalhes do Modo Inferno em Fundo Preto com Destaque Vermelho e Ícones SVG Personalizados */}
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-fun font-black uppercase tracking-wider">
                  <span className="px-2.5 py-1 rounded-lg bg-[#1c0406] border border-[#dc2626]/80 text-[#fca5a5] shadow-[inset_0_0_10px_rgba(220,38,38,0.25)] inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-400 fill-red-500" />
                    <span>{tr('ATAQUES DE LAVA (-50% VIDA)')}</span>
                  </span>
                  <span className="text-[#ef4444] hidden sm:inline">•</span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#1c0406] border border-[#dc2626]/80 text-[#fca5a5] shadow-[inset_0_0_10px_rgba(220,38,38,0.25)] inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-cyan-300" />
                    <span>{tr('80 ALMAS PARA LIBERTAR')}</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#450a0a] to-[#7f1d1d] border border-[#ef4444] text-[#fde047] shadow-[0_0_12px_rgba(239,68,68,0.45)] inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 fill-yellow-300 text-red-400" />
                    <span>{tr('BAFORADA DE FOGO!')}</span>
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        handleSwitchPlayMode('moto');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black uppercase inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        playMode === 'moto'
                          ? 'bg-gradient-to-b from-amber-400 to-amber-600 border-[#fef08a] text-stone-950 shadow-[0_0_16px_rgba(251,191,36,0.65)] scale-[1.03]'
                          : 'bg-[#1c0406]/90 border-[#f59e0b]/45 text-amber-200 hover:border-amber-300'
                      }`}
                    >
                      <span>🛵 {tr('FUGA DE MOTO')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        handleSwitchPlayMode('caramelo');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black uppercase inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        playMode === 'caramelo'
                          ? 'bg-gradient-to-b from-red-500 to-red-800 border-amber-300 text-white shadow-[0_0_18px_rgba(239,68,68,0.85)] scale-[1.03]'
                          : 'bg-[#1c0406]/90 border-red-500/45 text-red-200 hover:border-red-400'
                      }`}
                    >
                      <span>🔥 {tr('CONTROLAR CARAMELO DO MAU')}</span>
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-[10px] sm:text-[11px] font-bold text-amber-200/90">
                  {playMode === 'caramelo'
                    ? tr('🔥 Você vai controlar o CARAMELO DO MAU com bafo de fogo no Inferno! Outros caramelos ficam bloqueados neste modo.')
                    : tr('🔥 Somente o CARAMELO DO MAU corre neste modo! Você também pode alternar para controlá-lo acima.')}
                </p>
              </div>
            </div>

            {/* 3. Base Esculpida Inferior com os 2 Botões Arcade (SIM, PROSSEGUIR COM CORTE CINEMATOGRÁFICO | NÃO, ARREGAR) */}
            <div className="relative z-10 w-[96%] -mt-1 pt-3 pb-3 px-3 sm:px-4 rounded-b-3xl bg-gradient-to-b from-[#2b0505] via-[#120202] to-[#050000] border-x-[3px] border-b-[3px] border-[#dc2626] outline outline-[4px] outline-black shadow-[0_18px_45px_rgba(0,0,0,0.95)] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  sound.warmUpWebAudio();
                  sound.setPlayerPlayMode(playMode);
                  sound.playHardcoreTransitionSfx();
                  setShowExtremeConfirmModal(false);
                  if (extremeSlashTimerRef.current !== null) {
                    window.clearTimeout(extremeSlashTimerRef.current);
                  }
                  setExtremeSlashTransition(true);
                  // Inicia o corte em 60fps antes de disparar o bot pré-renderizador + cena 3D
                  window.requestAnimationFrame(() => {
                    window.requestAnimationFrame(() => {
                      beginMapLoadAndStart('inferno');
                    });
                  });
                  extremeSlashTimerRef.current = window.setTimeout(() => {
                    setExtremeSlashTransition(false);
                    extremeSlashTimerRef.current = null;
                  }, 880);
                }}
                className="relative overflow-hidden py-3.5 px-4 rounded-2xl bg-gradient-to-b from-[#ff3b3b] via-[#dc2626] to-[#650909] border-[3px] border-[#f59e0b] outline outline-[3px] outline-black font-fun font-black text-sm sm:text-base text-white uppercase tracking-wider shadow-[0_5px_0_#090202,0_0_25px_rgba(239,68,68,0.85)] hover:scale-[1.03] hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <div className="cartoon-shine-bar" />
                <Flame className="w-5 h-5 fill-[#fde047] text-[#fde047] shrink-0" />
                <span
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2px #2b0404',
                  }}
                >
                  {tr('SIM, PROSSEGUIR')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowExtremeConfirmModal(false);
                }}
                className="py-3.5 px-4 rounded-2xl bg-gradient-to-b from-[#27272a] via-[#18181b] to-[#09090b] border-[3px] border-[#71717a] outline outline-[3px] outline-black font-fun font-black text-sm sm:text-base text-zinc-200 uppercase tracking-wider shadow-[0_5px_0_#000000] hover:text-white hover:border-[#ef4444] hover:scale-[1.02] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
                  <path d="M12 2 L4 5 V11 C4 16.5 7.4 21.6 12 23 C16.6 21.6 20 16.5 20 11 V5 Z" fill="#52525b" stroke="#e4e4e7" strokeWidth="2" strokeLinejoin="round" />
                </svg>
                <span
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2px #000000',
                  }}
                >
                  {tr('NÃO, ARREGAR')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          BOT RENDERIZADOR 3D AUTOMÁTICO + PROGRESSO DE PRÉ-CARREGAMENTO DO MAPA
          ========================================================================= */}
      {/* TELA DE CARREGAMENTO INICIAL CLEAN COM FUNDO BRASILEIRO */}
      {showInitialLoader && gameState === 'IDLE' && !mapLoadingState?.active && (
        <div
          data-testid="initial-scene-loading-overlay"
          data-progress={Math.round(initialLoadProgress)}
          className={`fixed inset-0 z-[94] flex flex-col items-center justify-between px-5 py-8 sm:px-8 sm:py-12 overflow-hidden transition-opacity duration-350 ease-out bg-[#120803] ${
            isSceneReady ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <img
            src="/images/ui/loading_bg_brazil.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none scale-[1.02]"
          />
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/45 via-black/15 to-black/85" />

          <div className="relative z-10 flex flex-col items-center text-center pt-4 sm:pt-8 select-none">
            <h1 className="cartoon-title-gold-3d text-3xl sm:text-5xl tracking-wide uppercase drop-shadow-[0_6px_20px_rgba(0,0,0,0.92)]">
              CARAMELO RUN
            </h1>
            <span className="mt-1.5 text-xs sm:text-sm font-fun font-bold tracking-widest uppercase text-amber-100/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              {getBrasilMap(active3DMapId)
                ? tr(getBrasilMap(active3DMapId)!.title)
                : active3DMapId === 'inferno'
                ? tr('Estrada do Inferno')
                : active3DMapId === 'praia'
                ? tr('Orla de Copacabana')
                : tr('Vila & Quebrada')}
            </span>
          </div>

          <div className="relative z-10 w-full max-w-sm flex flex-col gap-2 pb-2 sm:pb-4">
            <div className="flex items-center justify-between px-1 text-xs font-fun font-black uppercase tracking-wider text-amber-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <span>{tr('Carregando...')}</span>
              <span className="text-[#fde047] font-mono tabular-nums">
                {Math.round(initialLoadProgress)}%
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-black/75 border-2 border-[#fde047]/80 p-0.5 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-sm">
              <div
                className="h-full rounded-full transition-all duration-150 bg-gradient-to-r from-[#16a34a] via-[#fde047] to-[#4ade80] relative"
                style={{ width: `${Math.min(100, Math.max(6, initialLoadProgress))}%` }}
              >
                <div className="absolute inset-x-0 top-0 h-[42%] bg-white/40 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TELA DE CARREGAMENTO CLEAN AO INICIAR PARTIDA / TROCAR MAPA */}
      {mapLoadingState?.active && (
        <div
          data-testid="prewarm-bot-overlay"
          data-progress={Math.round(mapLoadingState.progress)}
          className={`fixed inset-0 z-[95] flex flex-col items-center justify-between px-5 py-8 sm:px-8 sm:py-12 overflow-hidden transition-opacity duration-500 ease-out bg-[#120803] ${
            mapLoadingState.fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
        >
          <img
            src="/images/ui/loading_bg_brazil.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none scale-[1.02]"
          />
          <div
            className={`absolute inset-0 pointer-events-none ${
              mapLoadingState.targetMapId === 'inferno'
                ? 'bg-gradient-to-b from-[#450a0a]/55 via-[#450a0a]/25 to-black/85'
                : mapLoadingState.targetMapId === 'praia'
                ? 'bg-gradient-to-b from-[#082f49]/45 via-black/15 to-black/85'
                : 'bg-gradient-to-b from-black/40 via-black/15 to-black/85'
            }`}
          />

          <div className="relative z-10 flex flex-col items-center text-center pt-4 sm:pt-8 select-none">
            <h2 className="cartoon-title-gold-3d text-2xl sm:text-4xl tracking-wide uppercase drop-shadow-[0_6px_20px_rgba(0,0,0,0.92)]">
              {getBrasilMap(mapLoadingState.targetMapId)
                ? tr(getBrasilMap(mapLoadingState.targetMapId)!.title)
                : mapLoadingState.targetMapId === 'inferno'
                ? tr('Estrada do Inferno')
                : mapLoadingState.targetMapId === 'praia'
                ? tr('Orla de Copacabana')
                : tr('Vila & Quebrada')}
            </h2>
            <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-fun font-bold tracking-widest uppercase text-amber-100/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              {playMode === 'caramelo' ? `🐾 ${tr('Caramelo')}` : `🏍️ ${tr('Motoboy')}`}
            </span>
          </div>

          <div className="relative z-10 w-full max-w-sm flex flex-col gap-2 pb-2 sm:pb-4">
            <div className="flex items-center justify-between px-1 text-xs font-fun font-black uppercase tracking-wider text-amber-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <span>
                {mapLoadingState.progress >= 100
                  ? `✓ ${tr('Pronto!')}`
                  : tr('Preparando pista...')}
              </span>
              <span className="text-[#fde047] font-mono tabular-nums">
                {Math.round(mapLoadingState.progress)}%
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-black/75 border-2 border-[#fde047]/80 p-0.5 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-sm">
              <div
                className={`h-full rounded-full transition-all duration-150 relative ${
                  mapLoadingState.targetMapId === 'inferno'
                    ? 'bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#fde047]'
                    : 'bg-gradient-to-r from-[#16a34a] via-[#fde047] to-[#4ade80]'
                }`}
                style={{ width: `${Math.min(100, Math.max(8, mapLoadingState.progress))}%` }}
              >
                <div className="absolute inset-x-0 top-0 h-[42%] bg-white/40 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          2. GAMEPLAY HUD (APENAS PAUSE E ENGRENAGEM NO CANTO SUPERIOR DIREITO)
          ========================================================================= */}
      {gameState === 'PLAYING' && (
        <>
          {/* FAIXAS CINEMATOGRÁFICAS DA CUTSCENE DE ENTRADA (MOTOBOY + CARAMELO / CARAMELO DIABO) */}
          {isIntroCutsceneActive && !hud.hardcoreFinaleAct && !hud.brawlFinaleActive && (
            <>
              {/* Efeito Óptico Cinematográfico Leve (GPU Transform/Opacity sem blur full-screen para manter 60fps nas cutscenes) */}
              {(active3DMapId === 'inferno' || selectedMapId === 'inferno' || difficulty === 'extreme') && (
                <div
                  className="fixed inset-0 pointer-events-none z-[23] overflow-hidden"
                  aria-hidden="true"
                  style={{ contain: 'layout style paint' }}
                >
                  <div
                    className="absolute inset-0 will-change-transform"
                    style={{
                      animation: 'hardcoreRackFocus 3.45s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                      background:
                        'radial-gradient(ellipse at 50% 55%, transparent 42%, rgba(0, 0, 0, 0.38) 76%, rgba(28, 0, 0, 0.72) 100%)',
                    }}
                  />
                </div>
              )}

              <div className="fixed inset-0 pointer-events-none z-[24] flex flex-col justify-between overflow-hidden">
                <div className="w-full h-10 sm:h-12 bg-gradient-to-b from-black/85 to-transparent flex items-center justify-center pt-1">
                  <span
                    className={`px-3.5 py-1 rounded-full bg-black/75 border text-[10px] sm:text-xs font-black uppercase tracking-widest shadow-lg ${
                      active3DMapId === 'inferno'
                        ? 'border-[#ef4444] text-[#fca5a5]'
                        : 'border-[#fbbf24]/60 text-[#fde047]'
                    }`}
                  >
                    {getBrasilMap(active3DMapId)
                      ? `🎬 ${tr(getBrasilMap(active3DMapId)!.title).toUpperCase()} • ${tr(getBrasilMap(active3DMapId)!.tag)}`
                      : active3DMapId === 'inferno'
                      ? tr('🔥 BEM-VINDO AO INFERNO • CARAMELO DO MAU NA SUA COLA!')
                      : active3DMapId === 'praia'
                      ? tr('🎬 CHEGADA NA ORLA DE COPACABANA • CARAMELO NA COLA!')
                      : tr('🎬 CHEGADA NA VILA CARAMELO • FUGA EM ALTA VELOCIDADE!')}
                  </span>
                </div>
                <div className="w-full h-8 sm:h-10 bg-gradient-to-t from-black/75 to-transparent" />
              </div>
            </>
          )}

          {/* EFEITO CONTÍNUO DE DISTORÇÃO DE VELOCIDADE / TURBO AÉREO DO HELICÓPTERO (sem backdropFilter para 60+ FPS) */}
          {phase === 'playing' && <HeliTurboOverlay />}

          {/* EFEITOS VISUAIS TRANSITÓRIOS (FLASHES, LENTE E PASSAGEM) ISOLADOS NO gameplayFxStore */}
          <TransientGameplayOverlays
            active3DMapId={active3DMapId}
            difficulty={difficulty}
            isMobile={devicePerfProfile.isMobile}
          />

          {/* =====================================================================
              ITEM 4: TRANSIÇÃO DE INÍCIO — CÂMERA GIRA E O JOGO ENTRA EM CÂMERA LENTA
              PARA DESVIAR DO CARRO + MENSAGEM DIVERTIDA "Agora se vire hahaha..."
              ===================================================================== */}
          {hud.tutorialPhase === 'slowmo' && phase === 'playing' && (
            <div className="fixed inset-x-0 top-20 sm:top-24 z-30 flex flex-col items-center pointer-events-auto px-3">
              <div className="cartoon-wood-board px-5 sm:px-7 py-3 rounded-3xl border-[3px] border-[#38bdf8] shadow-[0_10px_30px_rgba(0,0,0,0.85),0_0_26px_rgba(56,189,248,0.65)] flex flex-col items-center gap-2 text-center max-w-md animate-bounce">
                <SteelCornerBrackets size="sm" />
                <span className="px-3 py-0.5 rounded-full bg-sky-500 border border-white text-[10px] font-fun font-black text-white uppercase tracking-widest">
                  {tr('🎬 CÂMERA LENTA ATIVADA!')}
                </span>
                <p
                  className="font-fun font-black text-base sm:text-xl text-[#fde047] uppercase leading-tight"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3px #1f0901',
                  }}
                >
                  {tr('CARRO NA CONTRAMÃO! DESVIE PRO LADO AGORA!')}
                </p>
                <div className="flex items-center gap-3 mt-0.5">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      controlTriggerRef.current?.left();
                    }}
                    className="px-4 py-1.5 rounded-xl cartoon-btn-gold font-fun font-black text-xs uppercase cursor-pointer active:scale-95"
                  >
                    {tr('◀ DESVIAR ESQUERDA')}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      controlTriggerRef.current?.right();
                    }}
                    className="px-4 py-1.5 rounded-xl cartoon-btn-green font-fun font-black text-xs uppercase cursor-pointer active:scale-95"
                  >
                    {tr('DESVIAR DIREITA ▶')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {phase === 'playing' && <DaylightAndGlareOverlays active3DMapId={active3DMapId} />}

          {phase === 'playing' && <GroundComboOverlay playMode={playMode} />}
          {phase === 'playing' && <LowHpWarningOverlay hp={hud.hp} maxHp={hud.maxHp} />}

          <div
            className={`absolute top-0 left-0 right-0 p-2 sm:p-3 md:px-4 lg:px-5 md:pt-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-3 lg:gap-4 pointer-events-none z-10 transition-opacity duration-500 ${
              hud.hardcoreFinaleAct ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {/* Esquerda: Item 2 & 3 — Barra de Vida Estilo HQ Compacta + Pizzas + Badges Ativos */}
            <TopLeftLivesAndPizzas
              phase={phase}
              difficulty={difficulty}
              playMode={playMode}
              effectiveCarameloId={effectiveCarameloId}
              equippedMotoboyId={equippedMotoboyId}
              caramelo3DThumbs={caramelo3DThumbs}
              motoboy3DThumbs={motoboy3DThumbs}
              effectiveDevGodMode={effectiveDevGodMode}
            />

            {/* Centro (PC/Paisagem Col 2 / Retrato Linha 2): Barra de Rota + Região Própria Separada de Mensagens e Ícone Cartoon */}
            <div className="col-span-2 md:col-span-1 order-3 md:order-2 justify-self-center w-full max-w-[330px] sm:max-w-[360px] md:w-[240px] lg:w-[335px] xl:w-[395px] mt-1 md:mt-0.5 pointer-events-none select-none flex flex-col items-center">
            {phase === 'playing' && (
              <TopCenterRouteBar
                difficulty={difficulty}
                playMode={playMode}
                effectiveCarameloId={effectiveCarameloId}
              />
            )}
            </div>

            {/* Direita (PC Col 3 / Mobile Linha 1 Direita): OssoCoins + Distância/Score + Botões em Layout Limpo */}
            {/* Direita (PC Col 3 / Mobile Linha 1 Direita): Painel Limpo de Moedas, Score/Distância & Controles */}
            <div className="justify-self-end order-2 md:order-3 flex flex-col items-end gap-1.5 pointer-events-auto">
              <div className="flex items-center justify-end gap-2.5 sm:gap-3.5">
                {/* Painel Limpo de Moedas (somente ícone + contagem crescente na frente, sem fundo) */}
                <ConnectedCoinCounterHud
                  showBillBreakdown={playMode === 'moto' || difficulty === 'infinite'}
                  isInfiniteDifficulty={difficulty === 'infinite'}
                />

                {/* Botões Pause e Configurações organizados com visual cartoon leve */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={togglePause}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#b45309] border-[2.5px] border-[#78350f] shadow-[0_3.5px_0_#78350f,inset_0_2px_0_rgba(255,255,255,0.75)] flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-all"
                    title={tr('Pausar Corrida (P ou Esc)')}
                    aria-label={tr('Pausa')}
                  >
                    {phase === 'playing' ? (
                      <Pause className="w-4.5 h-4.5 text-[#451a03] fill-[#451a03] stroke-[2.5]" />
                    ) : (
                      <Play className="w-4.5 h-4.5 text-[#14532d] fill-[#22c55e] stroke-[2.5]" />
                    )}
                  </button>

                  <button
                    onClick={() => {
                      sound.playClick();
                      setPhase('paused');
                      setIsSettingsOpen(true);
                    }}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#b45309] border-[2.5px] border-[#78350f] shadow-[0_3.5px_0_#78350f,inset_0_2px_0_rgba(255,255,255,0.75)] flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-all"
                    title={tr('Configurações do Jogo')}
                    aria-label={tr('Configurações')}
                  >
                    <Settings className="w-4.5 h-4.5 text-[#451a03] stroke-[2.6]" />
                  </button>
                </div>
              </div>

              <TopRightScoreTelemetry playMode={playMode} />
            </div>
          </div>

          {/* REGIÃO PRÓPRIA DE MENSAGENS, NOTIFICAÇÕES E ÍCONE CARTOON POSICIONADA MAIS ABAIXO NA VISÃO DO JOGADOR */}
          {phase === 'playing' && !hud.hardcoreFinaleAct && (
            <div className="fixed left-1/2 -translate-x-1/2 bottom-[136px] min-[460px]:bottom-24 sm:bottom-28 z-30 flex flex-col items-center gap-1.5 w-full max-w-md px-3 pointer-events-none">
              {deliveryProgressPopup && (
                <div
                  key={deliveryProgressPopup.id}
                  style={{
                    animation: 'deliveryPopSatisfying 1.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  }}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="relative flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-3.5 py-1 rounded-full bg-gradient-to-b from-[#fffbeb] via-[#fef08a] to-[#fdba74] border-[3px] border-[#1f0901] shadow-[0_5px_0_#1f0901,0_10px_22px_rgba(249,115,22,0.45)]">
                    {/* Emblema Circular Cartoon com Sombra e Volume */}
                    <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#1e3a8a] border-[2.5px] border-[#1f0901] flex items-center justify-center flex-shrink-0 shadow-[inset_0_2px_0_rgba(255,255,255,0.6)] animate-bounce">
                      <svg viewBox="0 0 36 36" className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]">
                        <path
                          d="M6 10 Q18 3 30 10 L18 32 Z"
                          fill="#f97316"
                          stroke="#1f0901"
                          strokeWidth="2.8"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M9 12 Q18 7 27 12 L18 29 Z"
                          fill="#fde047"
                          stroke="#9a3412"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                        <circle cx="15" cy="15.5" r="2.1" fill="#dc2626" stroke="#1f0901" strokeWidth="1.1" />
                        <circle cx="21" cy="16.5" r="2.0" fill="#dc2626" stroke="#1f0901" strokeWidth="1.1" />
                        <circle cx="18" cy="22" r="2.0" fill="#dc2626" stroke="#1f0901" strokeWidth="1.1" />
                      </svg>
                      <span className="absolute -top-1 -right-1 text-[10px] animate-ping">✨</span>
                    </div>

                    <div className="flex flex-col items-start leading-none">
                      <span
                        className="font-fun font-black text-[11px] sm:text-xs text-[#f97316] uppercase tracking-wider whitespace-nowrap"
                        style={{
                          paintOrder: 'stroke fill',
                          WebkitTextStroke: '2.5px #1f0901',
                        }}
                      >
                        +150 OSSOCOINS!
                      </span>
                      <span
                        className="font-fun font-black text-base sm:text-xl text-white tracking-wider mt-0.5 tabular-nums leading-none"
                        style={{
                          paintOrder: 'stroke fill',
                          WebkitTextStroke: '3.2px #1f0901',
                          textShadow: '0 2px 0 #1f0901',
                        }}
                      >
                        {difficulty === 'infinite'
                          ? `${deliveryProgressPopup.delivered} / ∞`
                          : `${deliveryProgressPopup.delivered} / ${deliveryProgressPopup.goal}`}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {playMode === 'moto' && <CarameloAttackWarningBadge />}

              <TransientFeedbackBadges playMode={playMode} />
            </div>
          )}

          {/* BANNER CÔMICO DO GRAND FINALE DE POEIRA CARTOON (0 VIDAS DO MOTOBOY — ITEM 6) */}
          {playMode === 'caramelo' && hud.brawlFinaleActive && phase === 'playing' && (
            <div className="absolute top-20 sm:top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
              <div className="cartoon-wood-board px-5 py-2 rounded-2xl border-[3px] border-[#fde047] shadow-[0_8px_24px_rgba(0,0,0,0.85)] animate-bounce">
                <span
                  className="font-fun font-black text-base sm:text-2xl text-[#fde047] uppercase tracking-wider leading-none"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '4px #1f0901',
                    textShadow: '0 3px 0 #7f1d1d',
                  }}
                >
                  {tr('💥 BRIGA NA POEIRA! MOTOBOY CAPTURADO!')}
                </span>
              </div>
            </div>
          )}

          {/* ITEM 9: BANNER DE FIM DAS PIZZAS & FUGA CINEMATOGRÁFICA / CUTSCENE FINAL HARDCORE */}
          {hud.missionVictorySequenceActive && phase === 'playing' && (
            <>
              {hud.hardcoreFinaleAct ? (
                <>
                  {/* Barras widescreen cinematográficas limpas */}
                  <div className="fixed top-0 left-0 right-0 h-7 sm:h-10 bg-black/95 z-20 pointer-events-none border-b border-amber-500/20 transition-all duration-700" />
                  <div className="fixed bottom-0 left-0 right-0 h-7 sm:h-10 bg-black/95 z-20 pointer-events-none border-t border-amber-500/20 transition-all duration-700" />

                  <HardcoreDialogueAndFadeOverlays
                    motoboy3DThumbs={motoboy3DThumbs}
                    equippedMotoboyId={equippedMotoboyId}
                    typedEvilSpeech={typedEvilSpeech}
                    activeSpeechFullLen={activeSpeechFullLen}
                  />
                </>
              ) : (
                <div className="absolute top-20 sm:top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
                  <div
                    className={`cartoon-wood-board px-5 sm:px-6 py-2.5 sm:py-3 rounded-2xl border-[3px] shadow-[0_10px_28px_rgba(0,0,0,0.85)] animate-bounce text-center ${
                      playMode === 'moto' ? 'border-[#4ade80]' : 'border-[#ef4444]'
                    }`}
                  >
                    <span
                      className={`font-fun font-black text-sm sm:text-xl uppercase tracking-wider leading-none block ${
                        playMode === 'moto' ? 'text-[#86efac]' : 'text-[#fca5a5]'
                      }`}
                      style={{
                        paintOrder: 'stroke fill',
                        WebkitTextStroke: playMode === 'moto' ? '4px #052e16' : '4px #450a0a',
                        textShadow: playMode === 'moto' ? '0 3px 0 #052e16' : '0 3px 0 #450a0a',
                      }}
                    >
                      {playMode === 'moto'
                        ? tr('🍕 FIM DAS PIZZAS! ACELERANDO E FUGINDO DO CARAMELO!')
                        : tr('🏁 O MOTOBOY CRUZOU A BANDEIRA FINAL E ESCAPOU!')}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {playMode === 'caramelo' && phase === 'playing' && (
            <>
              <BitePrecisionBarOverlay controlTriggerRef={controlTriggerRef} />
              <MotoboyFloatingHeartsOverlay />
            </>
          )}

          {phase === 'playing' && (
            <GameplayPowerDockOverlay
              playMode={playMode}
              active3DMapId={active3DMapId}
              selectedMapId={selectedMapId}
              difficulty={difficulty}
              powerInventory={powerInventory}
              onTriggerPower={handleTriggerPower}
            />
          )}

          {/* Estamina em barra removida no modo Caramelo: exibida de forma dinâmica e natural no mostrador circular esquerdo */}

          {/* TUTORIAL VISUAL ANIMADO DE DIGITAL NA PRIMEIRA UTILIZAÇÃO DO MODO ARRASTAR DEDO */}
          {controlScheme === 'drag' &&
            !dragTutorialCompleted &&
            phase === 'playing' &&
            !showFirstControlChoiceModal &&
            !isSettingsOpen &&
            !hud.isIntroCutscene &&
            !hud.brawlFinaleActive &&
            !hud.hardcoreFinaleAct && (
              <DragTutorialOverlay onComplete={handleCompleteDragTutorial} />
            )}

          {/* CONTROLES MOBILE & VELOCÍMETRO CIRCULAR KM/H ESTILO MADEIRA CARTOON */}
          {(controlScheme === 'drag' || showOnScreenControls || playMode === 'caramelo' || playMode === 'moto') &&
            phase === 'playing' &&
            !hud.brawlFinaleActive &&
            !hud.hardcoreFinaleAct && (
            <div
              data-testid="hud-controls-bar"
              data-hud-scale={responsiveHudMetrics.effectiveScale.toFixed(2)}
              style={{ opacity: touchControlsOpacity }}
              className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] sm:bottom-5 sm:left-5 sm:right-5 flex items-end justify-between pointer-events-none z-20 select-none transition-opacity duration-200"
            >
              {/* LADO ESQUERDO: VELOCÍMETRO CIRCULAR KM/H EM CIMA + BOTÕES CIRCULARES (<) E (>) EMBAIXO (SOMENTE MODO BOTÕES) */}
              <div
                data-testid="hud-controls-left"
                style={{
                  transform: `scale(${responsiveHudMetrics.effectiveScale})`,
                  transformOrigin: responsiveHudMetrics.leftOrigin,
                  gap: `${responsiveHudMetrics.buttonGapPx}px`,
                }}
                className={`flex flex-col items-start transition-transform duration-150 ${
                  controlScheme === 'drag' ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                {/* MODO CARAMELO: ESTAMINA CIRCULAR DINÂMICA NO LUGAR DO VELOCÍMETRO | MODO MOTO: VELOCÍMETRO CIRCULAR KM/H */}
                {playMode === 'caramelo' ? <CarameloStaminaDial /> : <MotoSpeedometerDial />}

                {/* Par de Botões Circulares de Direção: (<) Virar Esquerda e (>) Virar Direita (oculto no modo Arrastar Dedo) */}
                {controlScheme === 'buttons' && showOnScreenControls && (
                <div
                  className="flex items-center"
                  style={{ gap: `${responsiveHudMetrics.buttonGapPx}px` }}
                  data-no-drag-steer="true"
                >
                  <button
                    type="button"
                    data-no-drag-steer="true"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      leftSteerPointerIdRef.current = e.pointerId;
                      try {
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                      } catch {}
                      const dir: 'left' | 'right' = invertTouch ? 'right' : 'left';
                      leftSteerHeldDirRef.current = dir;
                      if (dir === 'right') {
                        controlTriggerRef.current?.setHoldRight?.(true);
                      } else {
                        controlTriggerRef.current?.setHoldLeft?.(true);
                      }
                    }}
                    onPointerUp={(e) => releaseSteerSide('left', e)}
                    onPointerLeave={(e) => {
                      try {
                        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
                      } catch {}
                      releaseSteerSide('left', e);
                    }}
                    onPointerCancel={(e) => releaseSteerSide('left', e)}
                    onLostPointerCapture={(e) => releaseSteerSide('left', e)}
                    className="relative before:content-[''] before:absolute before:-inset-2.5 group w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-full bg-gradient-to-b from-[#9a3412] via-[#7c2d12] to-[#451a03] border-[3.5px] border-[#fbbf24] shadow-[0_6px_0_#1f0901,0_10px_18px_rgba(0,0,0,0.8),inset_0_2px_0_rgba(255,255,255,0.45)] active:translate-y-1 active:shadow-[0_2px_0_#1f0901] flex items-center justify-center transition-transform duration-75 touch-none cursor-pointer"
                    aria-label={tr('Virar para Esquerda')}
                  >
                    <div className="w-[82%] h-[82%] rounded-full bg-gradient-to-b from-[#451a03]/85 to-[#271004]/95 border border-amber-400/45 flex items-center justify-center group-active:bg-amber-500/30">
                      <svg viewBox="0 0 48 48" className="w-10 h-10 sm:w-11 sm:h-11 drop-shadow">
                        <path
                          d="M29 10 L15 24 L29 38"
                          fill="none"
                          stroke="#1f0901"
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M29 10 L15 24 L29 38"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-no-drag-steer="true"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      rightSteerPointerIdRef.current = e.pointerId;
                      try {
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                      } catch {}
                      const dir: 'left' | 'right' = invertTouch ? 'left' : 'right';
                      rightSteerHeldDirRef.current = dir;
                      if (dir === 'left') {
                        controlTriggerRef.current?.setHoldLeft?.(true);
                      } else {
                        controlTriggerRef.current?.setHoldRight?.(true);
                      }
                    }}
                    onPointerUp={(e) => releaseSteerSide('right', e)}
                    onPointerLeave={(e) => {
                      try {
                        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
                      } catch {}
                      releaseSteerSide('right', e);
                    }}
                    onPointerCancel={(e) => releaseSteerSide('right', e)}
                    onLostPointerCapture={(e) => releaseSteerSide('right', e)}
                    className="relative before:content-[''] before:absolute before:-inset-2.5 group w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] rounded-full bg-gradient-to-b from-[#9a3412] via-[#7c2d12] to-[#451a03] border-[3.5px] border-[#fbbf24] shadow-[0_6px_0_#1f0901,0_10px_18px_rgba(0,0,0,0.8),inset_0_2px_0_rgba(255,255,255,0.45)] active:translate-y-1 active:shadow-[0_2px_0_#1f0901] flex items-center justify-center transition-transform duration-75 touch-none cursor-pointer"
                    aria-label={tr('Virar para Direita')}
                  >
                    <div className="w-[82%] h-[82%] rounded-full bg-gradient-to-b from-[#451a03]/85 to-[#271004]/95 border border-amber-400/45 flex items-center justify-center group-active:bg-amber-500/30">
                      <svg viewBox="0 0 48 48" className="w-10 h-10 sm:w-11 sm:h-11 drop-shadow">
                        <path
                          d="M19 10 L33 24 L19 38"
                          fill="none"
                          stroke="#1f0901"
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M19 10 L33 24 L19 38"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </button>
                </div>
                )}
              </div>

              {/* LADO DIREITO: MODO MOTO (PIZZA + PILHA GRAU EM CIMA / PULAR EM BAIXO) vs MODO CARAMELO (PULAR + MORDER!) */}
              <div
                data-testid="hud-controls-right"
                style={{
                  transform: `scale(${responsiveHudMetrics.effectiveScale})`,
                  transformOrigin: responsiveHudMetrics.rightOrigin,
                  gap: `${responsiveHudMetrics.buttonGapPx}px`,
                }}
                className={`flex items-end transition-transform duration-150 ${
                  controlScheme === 'drag' || showOnScreenControls
                    ? 'pointer-events-auto'
                    : 'hidden pointer-events-none'
                }`}
                data-no-drag-steer="true"
              >
                {playMode === 'caramelo' ? (
                  <>
                    {controlScheme === 'buttons' &&
                      renderHoldJumpButton('w-[72px] h-[72px] sm:w-[80px] sm:h-[80px]')}

                    {/* BOTÃO DE MORDIDA ("MORDER" / "TRAVAR!") NO MODO CARAMELO */}
                    <CarameloBiteButton controlTriggerRef={controlTriggerRef} />
                  </>
                ) : (
                  <>
                    {/* Botão Circular Cartoon de JOGAR PIZZA / ENTREGAR (oculto no Modo Infinito) */}
                    {difficulty !== 'infinite' && (
                      <MotoThrowPizzaButton controlTriggerRef={controlTriggerRef} />
                    )}

                    {/* COLUNA VERTICAL DIREITA: GRAU (EM CIMA — TEM QUE SEGURAR!) + PULAR (EM BAIXO) */}
                    {controlScheme === 'buttons' && (
                    <div className="flex flex-col items-center gap-3 sm:gap-3.5" data-no-drag-steer="true">
                      {/* TOPO: Botão Circular de GRAU — Só empinar enquanto mantiver pressionado! */}
                      <button
                        type="button"
                        data-testid="btn-grau"
                        data-holding-grau={isHoldingGrau ? 'true' : 'false'}
                        data-no-drag-steer="true"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          try {
                            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                          } catch {}
                          setIsHoldingGrau(true);
                          controlTriggerRef.current?.setHoldWheelie?.(true);
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          setIsHoldingGrau(false);
                          controlTriggerRef.current?.setHoldWheelie?.(false);
                        }}
                        onPointerCancel={() => {
                          setIsHoldingGrau(false);
                          controlTriggerRef.current?.setHoldWheelie?.(false);
                        }}
                        onLostPointerCapture={() => {
                          setIsHoldingGrau(false);
                          controlTriggerRef.current?.setHoldWheelie?.(false);
                        }}
                        onPointerLeave={(e) => {
                          try {
                            if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
                              return;
                            }
                          } catch {}
                          setIsHoldingGrau(false);
                          controlTriggerRef.current?.setHoldWheelie?.(false);
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        className={`relative before:content-[''] before:absolute before:-inset-1.5 group w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-full border-[3.5px] flex items-center justify-center transition-all duration-75 touch-none cursor-pointer ${
                          isHoldingGrau
                            ? 'bg-gradient-to-b from-[#fde047] via-[#f97316] to-[#c2410c] border-white shadow-[0_3px_0_#2e1005,0_0_24px_rgba(251,191,36,0.95)] translate-y-1 scale-95 ring-4 ring-amber-300/75'
                            : 'bg-gradient-to-b from-[#fbbf24] via-[#d97706] to-[#7c2d12] border-[#fef08a] shadow-[0_6px_0_#2e1005,0_10px_20px_rgba(0,0,0,0.85),inset_0_3px_0_rgba(255,255,255,0.65)]'
                        }`}
                        aria-label={tr('Segure para Dar Grau (W ou E)')}
                        title={tr('SEGURE pressionado para empinar no Grau (W ou E)')}
                      >
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-[#1f0901] border border-amber-300/80 text-[7px] sm:text-[7.5px] font-fun font-black uppercase tracking-wider text-[#fde047] whitespace-nowrap shadow pointer-events-none">
                          {isHoldingGrau ? 'EMPINA!' : 'SEGURE'}
                        </div>
                        <div
                          className={`w-[83%] h-[83%] rounded-full border-2 flex flex-col items-center justify-center ${
                            isHoldingGrau
                              ? 'bg-gradient-to-b from-[#ea580c] via-[#9a3412] to-[#451a03] border-[#fef08a]'
                              : 'bg-gradient-to-b from-[#7c2d12] via-[#451a03] to-[#271004] border-[#fbbf24]/70'
                          }`}
                        >
                          {/* Ícone Cartoon de Moto Empinando no Grau */}
                          <svg viewBox="0 0 64 52" className="w-10 h-8 sm:w-11 sm:h-9 drop-shadow">
                            {/* Riscos de velocidade / asfalto */}
                            <path
                              d="M6 42 L22 42"
                              stroke="#fde047"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />
                            {/* Roda traseira apoiada */}
                            <circle cx="19" cy="36" r="7.5" fill="#18181b" stroke="#fef08a" strokeWidth="2.6" />
                            <circle cx="19" cy="36" r="2.8" fill="#fbbf24" />
                            {/* Roda dianteira empinada no ar */}
                            <circle cx="48" cy="18" r="6.8" fill="#18181b" stroke="#fef08a" strokeWidth="2.6" />
                            <circle cx="48" cy="18" r="2.4" fill="#fbbf24" />
                            {/* Chassi + Tanque + Garfo inclinado */}
                            <path
                              d="M19 36 L34 25 L48 18 M25 32 L32 20 L40 20"
                              fill="none"
                              stroke="#f97316"
                              strokeWidth="4.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {/* Capacete e tronco do Motoboy empinando */}
                            <circle cx="29" cy="13" r="4.6" fill="#22c55e" stroke="#1f0901" strokeWidth="2" />
                            <path
                              d="M28 17 L24 27 L34 24"
                              fill="none"
                              stroke="#fef08a"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <span className="font-fun font-black text-[9px] sm:text-[10px] text-[#fef08a] tracking-widest uppercase -mt-1 cartoon-text-outline">
                            {tr('GRAU')}
                          </span>
                        </div>
                      </button>

                      {/* EMBAIXO: Botão Circular de PULAR */}
                      {renderHoldJumpButton('w-[74px] h-[74px] sm:w-[82px] sm:h-[82px]')}
                    </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* =========================================================================
          2B. ESCOLHA DE CONTROLE NA PRIMEIRA VEZ QUE ENTRA NA GAMEPLAY
          ========================================================================= */}
      {showFirstControlChoiceModal &&
        gameState === 'PLAYING' &&
        !mapLoadingState?.active &&
        !isSettingsOpen && (
          <ControlSchemeModal
            playMode={playMode}
            onSelect={(scheme) => handleSelectControlScheme(scheme, true)}
          />
        )}

      {/* =========================================================================
          3. MODAL DE PAUSA DO JOGO ("JOGO PAUSADO")
          ========================================================================= */}
      {phase === 'paused' &&
        gameState === 'PLAYING' &&
        !isSettingsOpen &&
        !showQuitConfirm &&
        !showFirstControlChoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain">
          <div className="cartoon-wood-board max-w-sm w-full max-h-[92dvh] overflow-y-auto overscroll-contain my-auto p-4 sm:p-6 text-center flex flex-col items-center gap-3 sm:gap-4 relative shadow-2xl">
            <SteelCornerBrackets size="md" />

            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-inner">
              <Pause className="w-8 h-8 stroke-[3]" />
            </div>

            <div>
              <h2 className="cartoon-title-3d text-2xl sm:text-3xl tracking-wider">{tr('JOGO PAUSADO')}</h2>
              <p className="text-xs text-amber-200 font-bold cartoon-text-outline mt-1">
                {tr('Respire fundo ou altere suas preferências')}
              </p>
            </div>

            <div className="w-full flex flex-col gap-2.5 mt-2">
              <button
                onClick={() => setPhase('playing')}
                className="cartoon-btn-gold w-full py-3.5 px-4 rounded-xl font-black text-sm uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95 transition-all"
              >
                <Play className="w-5 h-5 fill-stone-950" />
                <span>{tr('Continuar Corrida')}</span>
              </button>

              <button
                onClick={() => setIsSettingsOpen(true)}
                className="cartoon-btn-steel w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Settings className="w-4 h-4 text-amber-300" />
                <span>{tr('Configurações & Gráficos')}</span>
              </button>

              {isAdmUser && (
                <button
                  type="button"
                  onClick={handleToggleAdmGodMode}
                  className={`w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all ${
                    effectiveDevGodMode
                      ? 'cartoon-btn-green ring-2 ring-emerald-300'
                      : 'cartoon-btn-steel border border-amber-400/50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <span>{effectiveDevGodMode ? tr('MODO DEUS: ATIVO') : tr('MODO DEUS')}</span>
                  <span
                    className="px-2 py-0.5 rounded-md bg-amber-400 text-[#2e1005] border border-[#78350f] text-[10px] font-black tracking-wider leading-none shadow-sm"
                    style={{ textShadow: 'none' }}
                  >
                    ADM
                  </span>
                </button>
              )}

              {isAdmUser && playMode === 'moto' && difficulty !== 'infinite' && (getHudSnapshot()?.pizzasLeft ?? hud.pizzasLeft ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={handleDeliverFortyPizzas}
                  className="cartoon-btn-steel border border-orange-400/70 w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md hover:scale-[1.01] active:scale-95 transition-all"
                >
                  <span className="text-sm leading-none" style={{ textShadow: 'none' }}>🍕</span>
                  <span>{tr('ENTREGAR +40 PIZZAS DE UMA VEZ')}</span>
                  <span
                    className="px-2 py-0.5 rounded-md bg-orange-400 text-[#2e1005] border border-[#78350f] text-[10px] font-black tracking-wider leading-none shadow-sm"
                    style={{ textShadow: 'none' }}
                  >
                    ×{getHudSnapshot()?.pizzasLeft ?? hud.pizzasLeft ?? 0}
                  </span>
                </button>
              )}

              <button
                onClick={restartRun}
                className="cartoon-btn-steel w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <RotateCcw className="w-4 h-4 text-amber-300" />
                <span>{tr('Reiniciar Corrida')}</span>
              </button>

              <button
                onClick={() => setShowQuitConfirm(true)}
                className="cartoon-btn-red w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Home className="w-4 h-4" />
                <span>{tr('Sair para o Menu')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          4. MODAL DE CONFIRMAÇÃO DE SAÍDA ("ABANDONAR PARTIDA?")
          ========================================================================= */}
      {showQuitConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in p-4">
          <div className="cartoon-wood-board max-w-sm w-full p-6 text-center flex flex-col items-center gap-4 relative shadow-2xl border-4 border-red-500/80">
            <SteelCornerBrackets size="md" />

            <div className="w-14 h-14 rounded-2xl bg-red-600/30 border-2 border-red-400 flex items-center justify-center text-red-300 shadow-inner">
              <Home className="w-7 h-7 stroke-[3]" />
            </div>

            <div>
              <h3 className="cartoon-title-3d text-xl sm:text-2xl text-red-200 tracking-wider">
                {tr('ABANDONAR PARTIDA?')}
              </h3>
              <p className="text-xs text-amber-100 font-bold cartoon-text-outline mt-2 leading-relaxed">
                {tr('Ao sair para o menu agora, a corrida atual será encerrada.')}
              </p>
            </div>

            <div className="w-full flex items-center gap-3 mt-2">
              <button
                onClick={() => setShowQuitConfirm(false)}
                className="cartoon-btn-steel flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                {tr('Voltar')}
              </button>
              <button
                onClick={handleConfirmAbandon}
                className="cartoon-btn-red flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer shadow-lg"
              >
                {tr('Confirmar Saída')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          5. MODAL DE CONFIGURAÇÕES COMPLETO COM 4 ABAS
          ========================================================================= */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/85 z-[70] flex items-center justify-center px-2 sm:p-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] animate-fade-in overflow-hidden overscroll-contain">
          <div className="cartoon-wood-board max-w-lg w-full p-3.5 sm:p-5 relative text-left text-white max-h-[92dvh] overflow-hidden flex flex-col gap-3 my-auto shadow-2xl">
            <SteelCornerBrackets size="lg" />

            <div className="shrink-0 flex flex-col gap-1.5 pb-2 border-b-2 border-[#3d1e0d]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 border-2 border-yellow-200 flex items-center justify-center text-stone-950 shadow-md">
                    <Settings className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <h3 className="cartoon-title-gold-3d text-2xl sm:text-3xl tracking-tight leading-tight">
                    {tr('CONFIGURAÇÕES')}
                  </h3>
                </div>
                <OctagonCloseButton onClick={() => setIsSettingsOpen(false)} />
              </div>

              <div className="cartoon-wood-plank py-1 px-3 rounded-lg text-center text-xs font-black text-amber-200 cartoon-text-outline">
                {tr('Personalize jogabilidade, gráficos, som, clima e área do desenvolvedor')}
              </div>
            </div>

            <div className="shrink-0 grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1 bg-stone-950/70 rounded-2xl border-2 border-[#5f7d9c] shadow-inner">
              <button
                onClick={() => setSettingsTab('gameplay')}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'gameplay' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">🎮</span>
                <span className="text-[9.5px] sm:text-xs">{tr('CONTROLES')}</span>
              </button>

              <button
                onClick={() => setSettingsTab('graphics')}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'graphics' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">🖥️</span>
                <span className="text-[9.5px] sm:text-xs">{tr('GRÁFICOS')}</span>
              </button>

              <button
                onClick={() => setSettingsTab('audio')}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'audio' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">🔊</span>
                <span className="text-[9.5px] sm:text-xs">{tr('ÁUDIO')}</span>
              </button>

              <button
                onClick={() => setSettingsTab('weather')}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'weather' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">🌤️</span>
                <span className="text-[9.5px] sm:text-xs">{tr('CLIMA')}</span>
              </button>

              <button
                onClick={() => setSettingsTab('dev')}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'dev' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">🛠️</span>
                <span className="text-[9.5px] sm:text-xs">DEV</span>
              </button>

              <button
                onClick={() => {
                  sound.playUiClick('tab');
                  setSettingsTab('account');
                }}
                className={`py-2 px-1 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 relative ${
                  settingsTab === 'account' ? 'cartoon-btn-gold shadow-lg' : 'cartoon-btn-steel'
                }`}
              >
                <SteelRivet className="top-1 left-1 w-1 h-1" />
                <SteelRivet className="top-1 right-1 w-1 h-1" />
                <span className="text-sm">👤</span>
                <span className="text-[9.5px] sm:text-xs">{tr('CONTA')}</span>
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain flex-1 min-h-0 pr-1 scrollbar-thin">
              {settingsTab === 'gameplay' && (
                <>
                  {/* 0. SELETOR DE IDIOMA GLOBAL (PT / EN / ES / JA) */}
                  <div
                    data-testid="settings-language-section"
                    className="cartoon-wood-plank p-3.5 rounded-2xl relative shadow-md space-y-2.5"
                  >
                    <SteelCornerBrackets size="sm" />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="cartoon-gold-ribbon px-2.5 py-0.5 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                        <span>🌐</span>
                        <span>{tr('IDIOMA DO JOGO')}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-950/90 border border-amber-400/50 text-[10px] font-black text-[#fde047] uppercase">
                        {LANGUAGE_OPTIONS.find((opt) => opt.id === lang)?.flag}{' '}
                        {LANGUAGE_OPTIONS.find((opt) => opt.id === lang)?.nativeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-100/90 font-medium cartoon-text-outline leading-snug">
                      {tr('Altera menus, HUD, diálogos do Diabo, troféus e missões instantaneamente.')}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = lang === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`lang-btn-${opt.id}`}
                            onClick={() => {
                              sound.playUiClick('confirm');
                              setLang(opt.id);
                            }}
                            className={`py-2 px-2 rounded-xl border-2 font-fun font-black text-xs transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              active
                                ? 'cartoon-btn-gold text-[#180c05] border-[#fef08a] ring-2 ring-[#fde047]/60 shadow-lg'
                                : 'cartoon-btn-steel text-amber-100/90 border-amber-700/50 hover:border-amber-400/80'
                            }`}
                          >
                            <span className="text-base leading-none">{opt.flag}</span>
                            <span className="text-[11px] leading-tight">{opt.nativeLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 1. SELETOR ORGANIZADO DE INTERAÇÃO NA GAMEPLAY (ARRASTAR DEDO VS BOTÕES) */}
                  <div className="cartoon-wood-plank p-3.5 rounded-2xl relative shadow-md space-y-2.5">
                    <SteelCornerBrackets size="sm" />
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="cartoon-gold-ribbon px-2.5 py-0.5 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>{tr('MODO DE CONTROLE NA GAMEPLAY')}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-950/90 border border-amber-400/50 text-[10px] font-black text-[#fde047] uppercase">
                        {controlScheme === 'drag' ? `👆 ${tr('Arrastar Dedo')}` : `🕹️ ${tr('Botões')}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-100/90 font-medium cartoon-text-outline leading-snug">
                      {tr('Escolha como controlar seu personagem durante as corridas. A mudança vale imediatamente!')}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        data-testid="settings-control-drag"
                        onClick={() => handleSelectControlScheme('drag')}
                        className={`p-3 rounded-xl text-left border-2 transition-all cursor-pointer relative flex flex-col justify-between gap-1.5 ${
                          controlScheme === 'drag'
                            ? 'bg-gradient-to-b from-amber-500/30 to-orange-950/80 border-[#fde047] ring-2 ring-[#fde047]/60 shadow-lg'
                            : 'bg-black/35 border-amber-800/60 hover:border-amber-400/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-[#fef08a] flex items-center gap-1.5">
                            <span>👆</span>
                            <span>{tr('ARRASTAR O DEDO')}</span>
                          </span>
                          {controlScheme === 'drag' && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-stone-950 text-[9px] font-black uppercase">
                              {tr('ATIVO')}
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-amber-100/90 font-medium leading-snug">
                          {tr('Segure e arraste continuamente para esquerda/direita na tela (cima pula, baixo abaixa). Sem setas ou grau — só o botão Morder / Pizza.')}
                        </p>
                      </button>

                      <button
                        type="button"
                        data-testid="settings-control-buttons"
                        onClick={() => handleSelectControlScheme('buttons')}
                        className={`p-3 rounded-xl text-left border-2 transition-all cursor-pointer relative flex flex-col justify-between gap-1.5 ${
                          controlScheme === 'buttons'
                            ? 'bg-gradient-to-b from-sky-500/30 to-slate-950/85 border-sky-300 ring-2 ring-sky-300/60 shadow-lg'
                            : 'bg-black/35 border-amber-800/60 hover:border-sky-300/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-sky-200 flex items-center gap-1.5">
                            <span>🕹️</span>
                            <span>{tr('BOTÕES NA TELA')}</span>
                          </span>
                          {controlScheme === 'buttons' && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-stone-950 text-[9px] font-black uppercase">
                              {tr('ATIVO')}
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-amber-100/90 font-medium leading-snug">
                          {tr('Controles clássicos com setas esquerda/direita, empinar grau, morder e arremessar pizza nos cantos.')}
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* 2. BOTÕES VIRTUAIS COMPLETOS (MODO CLÁSSICO) */}
                  <div className="cartoon-wood-plank p-3 rounded-2xl flex items-center justify-between gap-3 relative shadow-md">
                    <SteelRivet className="top-1 left-1 w-1.5 h-1.5" />
                    <SteelRivet className="bottom-1 left-1 w-1.5 h-1.5" />
                    <div>
                      <div className="cartoon-gold-ribbon px-2.5 py-0.5 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider mb-1">
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>{tr('EXIBIR SETAS E GRAU (MODO BOTÕES)')}</span>
                      </div>
                      <p className="text-[11px] text-amber-100/90 font-medium cartoon-text-outline">
                        {controlScheme === 'drag'
                          ? tr('No Modo Arrastar Dedo apenas o botão de Morder / Arremessar Pizza fica na tela.')
                          : tr('Ativa ou oculta todos os botões virtuais touch no modo clássico.')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOnScreenControls((prev) => {
                          const next = !prev;
                          try {
                            localStorage.setItem('caramelo_touch_controls', next ? 'true' : 'false');
                          } catch {}
                          return next;
                        });
                      }}
                      className={`py-2 px-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md flex items-center gap-1.5 flex-shrink-0 ${
                        controlScheme === 'drag'
                          ? 'cartoon-btn-steel opacity-70'
                          : showOnScreenControls
                          ? 'cartoon-btn-green'
                          : 'cartoon-btn-steel'
                      }`}
                    >
                      {controlScheme === 'drag'
                        ? tr('SÓ AÇÃO')
                        : showOnScreenControls
                        ? `✓ ${tr('ATIVADO')}`
                        : tr('OCULTO')}
                    </button>
                  </div>

                  {/* 3. INVERTER DIREÇÃO */}
                  <div className="cartoon-wood-plank p-3 rounded-2xl flex items-center justify-between gap-3 relative shadow-md">
                    <SteelRivet className="top-1 left-1 w-1.5 h-1.5" />
                    <SteelRivet className="bottom-1 left-1 w-1.5 h-1.5" />
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl cartoon-btn-blue flex items-center justify-center flex-shrink-0">
                        <MoveHorizontal className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <span className="text-xs sm:text-sm font-black text-white uppercase cartoon-text-outline">
                          {tr('Inverter Direção do Toque')}
                        </span>
                        <p className="text-[11px] text-amber-100/80 font-medium cartoon-text-outline">
                          {tr('Inverte esquerda e direita tanto ao arrastar o dedo quanto nos botões')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInvertTouch((prev) => {
                          const next = !prev;
                          try {
                            localStorage.setItem('caramelo_invert_touch', next ? 'true' : 'false');
                          } catch {}
                          return next;
                        });
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-black uppercase transition-all cursor-pointer flex-shrink-0 ${
                        invertTouch ? 'cartoon-btn-green' : 'cartoon-btn-steel'
                      }`}
                    >
                      {invertTouch ? tr('INVERTIDO') : tr('NORMAL')}
                    </button>
                  </div>

                  {/* 4. OPACIDADE DOS BOTÕES NA TELA */}
                  <div className="cartoon-wood-plank p-3 rounded-2xl relative shadow-md">
                    <SteelRivet className="top-1 left-1 w-1.5 h-1.5" />
                    <SteelRivet className="bottom-1 left-1 w-1.5 h-1.5" />
                    <div className="flex items-center justify-between mb-2">
                      <div className="cartoon-gold-ribbon px-2.5 py-0.5 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                        <span>👁️</span>
                        <span>{tr('OPACIDADE DOS BOTÕES NA TELA')}</span>
                      </div>
                      <span className="font-fun font-black text-sm text-[#fef08a] cartoon-text-outline">
                        {Math.round(touchControlsOpacity * 100)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-100/90 font-medium cartoon-text-outline mb-2">
                      {tr('Ajuste a transparência do botão Morder / Pizza e dos controles touch na pista.')}
                    </p>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="15"
                        max="100"
                        step="5"
                        value={Math.round(touchControlsOpacity * 100)}
                        onChange={(e) => {
                          const val = Number(e.target.value) / 100;
                          setTouchControlsOpacity(val);
                          try {
                            localStorage.setItem('caramelo_touch_opacity', String(val));
                          } catch {}
                        }}
                        className="flex-1 accent-amber-400 h-2 bg-stone-900 rounded-lg cursor-pointer"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                      {[0.3, 0.5, 0.75, 1.0].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setTouchControlsOpacity(preset);
                            try {
                              localStorage.setItem('caramelo_touch_opacity', String(preset));
                            } catch {}
                          }}
                          className={`py-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                            Math.abs(touchControlsOpacity - preset) < 0.05
                              ? 'cartoon-btn-gold text-[#180c05] font-black'
                              : 'cartoon-btn-steel text-amber-100/80'
                          }`}
                        >
                          {Math.round(preset * 100)}%
                        </button>
                      ))}
                    </div>
                    {/* 4B. TAMANHO ORGANIZADO DOS BOTÕES NA TELA */}
                    <div
                      data-testid="settings-hud-scale-section"
                      className="mt-3 pt-3 border-t border-amber-500/30 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="cartoon-gold-ribbon px-2.5 py-0.5 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider">
                          <span>📐</span>
                          <span>{tr('TAMANHO DOS BOTÕES NA TELA')}</span>
                        </div>
                        <span
                          data-testid="hud-scale-percent"
                          className="font-fun font-black text-sm text-[#fef08a] cartoon-text-outline"
                        >
                          {Math.round(hudControlScale * 100)}%
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-100/90 font-medium cartoon-text-outline leading-snug">
                        {tr('Ajuste o tamanho dos botões touch mantendo os cantos alinhados e sem sobrepor o HUD.')}
                      </p>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          data-testid="hud-scale-slider"
                          min={Math.round(MIN_HUD_CONTROL_SCALE * 100)}
                          max={Math.round(MAX_HUD_CONTROL_SCALE * 100)}
                          step="2"
                          value={Math.round(hudControlScale * 100)}
                          onChange={(e) => handleUpdateHudControlScale(Number(e.target.value) / 100)}
                          className="flex-1 accent-amber-400 h-2 bg-stone-900 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {HUD_SCALE_PRESETS.map((preset) => {
                          const isSelected = Math.abs(hudControlScale - preset.scale) < 0.04;
                          const labelPt =
                            preset.id === 'compact'
                              ? 'Compacto'
                              : preset.id === 'normal'
                              ? 'Padrão'
                              : preset.id === 'large'
                              ? 'Grande'
                              : 'Extra';
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`hud-scale-preset-${preset.id}`}
                              onClick={() => {
                                sound.playClick();
                                handleUpdateHudControlScale(preset.scale);
                              }}
                              className={`py-1.5 px-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer flex flex-col items-center leading-tight ${
                                isSelected
                                  ? 'cartoon-btn-gold text-[#180c05] font-black'
                                  : 'cartoon-btn-steel text-amber-100/85'
                              }`}
                            >
                              <span>{tr(labelPt)}</span>
                              <span className="text-[9px] opacity-85">
                                {Math.round(preset.scale * 100)}%
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Toggle de Notificações de Missão Diária (24h) */}
                  <div className="cartoon-wood-plank p-3 rounded-2xl relative shadow-md flex items-center justify-between gap-3 flex-wrap">
                    <SteelCornerBrackets size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {dailyNotifEnabled ? (
                          <Bell className="w-5 h-5 text-amber-300" />
                        ) : (
                          <BellOff className="w-5 h-5 text-red-400" />
                        )}
                        <span className="text-sm font-black uppercase text-white cartoon-text-outline">
                          {tr('NOTIFICAÇÕES DIÁRIAS (24H)')}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-200/90 mt-0.5 cartoon-text-outline">
                        {tr('Barra mobile com foto do Caramelo e latido suave todo dia')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestDailyNotification}
                        className="py-2 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider cartoon-btn-gold text-[#180c05] cursor-pointer"
                      >
                        {tr('TESTAR ALERTA')}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleDailyNotifications}
                        className={`py-2 px-3.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                          dailyNotifEnabled ? 'cartoon-btn-green' : 'cartoon-btn-red'
                        }`}
                      >
                        {dailyNotifEnabled ? tr('ATIVADA') : tr('DESATIVADA')}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {settingsTab === 'graphics' && (
                <>
                  <div className="cartoon-wood-plank p-3 rounded-2xl relative shadow-md">
                    <SteelCornerBrackets size="sm" />
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <div className="cartoon-gold-ribbon px-2.5 py-0.5 text-xs font-black uppercase">
                        {tr('QUALIDADE GRÁFICA GERAL')}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-[9.5px] font-bold text-emerald-300">
                          {devicePerfProfile.tierLabel}
                        </span>
                        <span className="cartoon-steel-pill text-[10px] font-mono font-black px-2 py-0.5">
                          {graphicsPreset.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-2">
                      {(['low', 'medium', 'high', 'ultra'] as const).map((p) => (
                        <button
                          key={p}
                          onClick={() => {
                            sound.playClick();
                            setGraphicsPreset(p);
                            try {
                              localStorage.setItem('caramelo_graphics_preset', p);
                            } catch {}
                          }}
                          className={`py-2 px-1 rounded-xl text-[11px] font-black uppercase transition-all cursor-pointer ${
                            graphicsPreset === p ? 'cartoon-btn-gold shadow-md' : 'cartoon-btn-steel'
                          }`}
                        >
                          {p === 'low' ? tr('Baixa') : p === 'medium' ? tr('Média') : p === 'high' ? tr('Alta') : 'Ultra'}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 cartoon-wood-inset px-2.5 py-1.5 rounded-xl text-[10.5px] font-bold text-amber-100/95 leading-snug">
                      {graphicsPreset === 'low' &&
                        tr('⚡ Baixa Otimizada: Cores vivas, Contornos Cartoon nítidos, Sol Cinematográfico leve e 60 FPS estáveis em qualquer aparelho.')}
                      {graphicsPreset === 'medium' &&
                        tr('⚖️ Média Equilibrada: Relevo no asfalto, Sombras de Contato nos veículos, Feixes Solares suaves e ótimo desempenho.')}
                      {graphicsPreset === 'high' &&
                        tr('✨ Alta Cinematográfica: Alta definição, God-Rays solares completos, Linhas de Velocidade e iluminação tropical viva.')}
                      {graphicsPreset === 'ultra' &&
                        tr('🔥 Ultra Máxima (2x DPR): Nitidez cristalina, Sol Cinematográfico máximo, tráfego denso e efeitos atmosféricos completos.')}
                    </div>
                  </div>

                  <div className="cartoon-wood-plank p-3 rounded-2xl relative shadow-md">
                    <SteelCornerBrackets size="sm" />
                    <div className="text-xs font-black uppercase text-amber-200 cartoon-text-outline mb-1.5">
                      {tr('DISTÂNCIA DE RENDERIZAÇÃO')}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['low', 'medium', 'high'] as const).map((rd) => (
                        <button
                          key={rd}
                          onClick={() => {
                            setRenderDistance(rd);
                            try {
                              localStorage.setItem('caramelo_render_distance', rd);
                            } catch {}
                          }}
                          className={`py-2 rounded-xl text-xs font-black uppercase transition-all cursor-pointer ${
                            renderDistance === rd ? 'cartoon-btn-green' : 'cartoon-btn-steel'
                          }`}
                        >
                          {rd === 'low' ? '⚡ 75m' : rd === 'medium' ? '⚖️ 130m' : '🔭 220m'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="cartoon-wood-plank p-3 rounded-2xl relative shadow-md">
                    <SteelCornerBrackets size="sm" />
                    <div className="text-xs font-black uppercase text-amber-200 cartoon-text-outline mb-1.5">
                      {tr('LIMITE DE FPS')}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {([30, 60, 90, 120, 0] as const).map((fps) => (
                        <button
                          key={fps}
                          onClick={() => {
                            setFpsLimit(fps);
                            try {
                              localStorage.setItem('caramelo_fps_limit', fps.toString());
                            } catch {}
                          }}
                          className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                            fpsLimit === fps ? 'cartoon-btn-blue' : 'cartoon-btn-steel'
                          }`}
                        >
                          {fps === 0 ? 'MAX' : `${fps}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {settingsTab === 'audio' && (
                <>
                <div className="cartoon-wood-plank p-4 rounded-2xl flex items-center justify-between relative shadow-md">
                  <SteelCornerBrackets size="sm" />
                  <div>
                    <div className="flex items-center gap-2">
                      {soundMuted ? <VolumeX className="w-5 h-5 text-red-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
                      <span className="text-sm font-black uppercase text-white cartoon-text-outline">{tr('ÁUDIO GERAL DO JOGO')}</span>
                    </div>
                    <p className="text-[11px] text-amber-200/90 mt-0.5 cartoon-text-outline">{tr('Efeitos sonoros, motor da moto, pulos e moedas')}</p>
                  </div>
                  <button
                    onClick={() => {
                      const isEnabled = sound.toggleMute();
                      setSoundMuted(!isEnabled);
                    }}
                    className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                      !soundMuted ? 'cartoon-btn-green' : 'cartoon-btn-red'
                    }`}
                  >
                    {!soundMuted ? tr('LIGADO') : tr('MUTADO')}
                  </button>
                </div>

                {/* Notificações Push Diárias (24h) + Som de Latido Suave */}
                <div className="cartoon-wood-plank p-3.5 rounded-2xl relative shadow-md flex items-center justify-between gap-3 flex-wrap mt-2">
                  <SteelCornerBrackets size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {dailyNotifEnabled ? (
                        <Bell className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <BellOff className="w-5 h-5 text-red-400" />
                      )}
                      <span className="text-sm font-black uppercase text-white cartoon-text-outline">
                        {tr('NOTIFICAÇÃO DE MISSÃO DIÁRIA')}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-200/90 mt-0.5 cartoon-text-outline">
                      {tr('Receba barra no celular a cada 24h com latido baixinho do Caramelo')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTestDailyNotification}
                      className="py-2 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider cartoon-btn-gold text-[#180c05] cursor-pointer"
                    >
                      {tr('TESTAR BARRA')}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleDailyNotifications}
                      className={`py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                        dailyNotifEnabled ? 'cartoon-btn-green' : 'cartoon-btn-red'
                      }`}
                    >
                      {dailyNotifEnabled ? tr('ATIVADA') : tr('DESATIVADA')}
                    </button>
                  </div>
                </div>
                </>
              )}

              {settingsTab === 'weather' && (
                <div className="cartoon-wood-plank p-4 rounded-2xl relative shadow-md">
                  <SteelCornerBrackets size="sm" />
                  <div className="cartoon-gold-ribbon px-3 py-1 inline-flex items-center gap-1.5 text-xs font-black uppercase mb-3">
                    <Sun className="w-4 h-4" />
                    <span>{tr('HORÁRIO & ILUMINAÇÃO DO CENÁRIO')}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => {
                        setSkyPreset('tropical_morning');
                        try {
                          localStorage.setItem('caramelo_sky_preset', 'tropical_morning');
                        } catch {}
                      }}
                      className={`py-3 px-2 rounded-xl text-xs font-black uppercase flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        skyPreset === 'tropical_morning' ? 'cartoon-btn-gold' : 'cartoon-btn-steel'
                      }`}
                    >
                      <Sun className="w-5 h-5 text-amber-300" />
                      <span>{tr('DIA')}</span>
                    </button>
                    <button
                      onClick={() => {
                        setSkyPreset('sunset_dramatic');
                        try {
                          localStorage.setItem('caramelo_sky_preset', 'sunset_dramatic');
                        } catch {}
                      }}
                      className={`py-3 px-2 rounded-xl text-xs font-black uppercase flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        skyPreset === 'sunset_dramatic' ? 'cartoon-btn-gold' : 'cartoon-btn-steel'
                      }`}
                    >
                      <Sunset className="w-5 h-5 text-orange-300" />
                      <span>{tr('PÔR DO SOL')}</span>
                    </button>
                    <button
                      onClick={() => {
                        setSkyPreset('violet_dusk');
                        try {
                          localStorage.setItem('caramelo_sky_preset', 'violet_dusk');
                        } catch {}
                      }}
                      className={`py-3 px-2 rounded-xl text-xs font-black uppercase flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        skyPreset === 'violet_dusk' ? 'cartoon-btn-gold' : 'cartoon-btn-steel'
                      }`}
                    >
                      <Moon className="w-5 h-5 text-cyan-300" />
                      <span>{tr('NOITE')}</span>
                    </button>
                  </div>
                </div>
              )}

              {settingsTab === 'dev' && (
                <div className="space-y-3">
                  {/* Painel Oficial do Desenvolvedor transferido da tela principal */}
                  <div className="cartoon-wood-board p-4 rounded-2xl relative shadow-xl border-2 border-[#fbbf24]">
                    <SteelCornerBrackets size="sm" />
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-14 rounded-xl bg-black border-2 border-purple-400/80 overflow-hidden flex items-center justify-center shadow-lg flex-shrink-0">
                          <img
                            src="/images/home/gamefy_colaboradores.jpg"
                            alt="Colaboradores Gamefy"
                            className="w-full h-full object-contain"
                            draggable={false}
                          />
                        </div>
                        <div className="text-left">
                          <div className="text-[10px] font-black text-amber-300 uppercase tracking-widest">
                            {tr('ESTÚDIO OFICIAL & DIREÇÃO TÉCNICA')}
                          </div>
                          <div className="text-xs sm:text-sm font-black text-amber-100 uppercase tracking-wider cartoon-text-outline">
                            {tr('DESENVOLVIDO POR KELVIN, GUILHERME & VALDIR')}
                          </div>
                        </div>
                      </div>

                      <a
                        href="https://gamefy.net.br"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl cartoon-btn-gold font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md hover:scale-105 transition-transform"
                      >
                        <span>⭐</span>
                        <span>gamefy.net.br</span>
                      </a>
                    </div>
                  </div>

                  {/* Ferramentas de Teste e Diagnóstico do Desenvolvedor */}
                  <div className="cartoon-wood-plank p-3.5 rounded-2xl relative shadow-md space-y-2.5">
                    <SteelCornerBrackets size="sm" />
                    <div className="flex items-center justify-between">
                      <div className="cartoon-gold-ribbon px-3 py-1 inline-flex items-center gap-1.5 text-xs font-black uppercase">
                        <span>🛠️</span>
                        <span>{tr('FERRAMENTAS DE DESENVOLVEDOR')}</span>
                      </div>
                      <span className="cartoon-steel-pill text-[9.5px] font-mono font-black px-2 py-0.5">
                        BUILD 3D CARTOON HQ
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {isAdmUser && (
                        <>
                          <button
                            type="button"
                            onClick={handleToggleAdmGodMode}
                            className={`py-2.5 px-3 rounded-xl text-[11px] font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow col-span-2 transition-all ${
                              effectiveDevGodMode
                                ? 'cartoon-btn-green ring-2 ring-emerald-300'
                                : 'cartoon-btn-steel'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                            <span>
                              {effectiveDevGodMode
                                ? tr('✓ MODO DEUS ATIVO (ATRAVESSAR CARROS SEM MORRER)')
                                : tr('MODO DEUS: DESATIVADO (CLIQUE PARA ATIVAR)')}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#2e1005] border border-[#78350f] text-[10px] font-black tracking-wider leading-none shadow-sm">
                              ADM
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setUserCoins((prev) => {
                                const next = prev + 10000;
                                const u = storage.getCurrentUser();
                                if (u) storage.adjustUserCoins(u.id, 10000);
                                return next;
                              });
                              showQuickToast(tr('🛠️ +10.000 OssoCoins adicionadas para teste!'));
                            }}
                            className="py-2.5 px-3 rounded-xl cartoon-btn-green text-[11px] font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 shadow col-span-2"
                          >
                            <span>🦴</span>
                            <span>{tr('+10.000 OSSOCOINS (TESTE)')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              setUnlockedHardcore(true);
                              setUnlockedInfinite(true);
                              try {
                                localStorage.setItem('caramelo_unlocked_hardcore', 'true');
                                const cuId = storage.getCurrentUser()?.id || 'guest';
          localStorage.setItem(`caramelo_hardcore_cleared_user_${cuId}`, 'true');
          localStorage.setItem('caramelo_unlocked_infinite', 'true');
                              } catch {}
                              showQuickToast(tr('🔓 Modos Hardcore e Infinito desbloqueados!'));
                            }}
                            className="py-2.5 px-3 rounded-xl cartoon-btn-red text-[11px] font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 shadow col-span-2"
                          >
                            <span>🔓</span>
                            <span>{tr('LIBERAR HARDCORE & MODO INFINITO (TESTE)')}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setIsSettingsOpen(false);
                          setIsGalleryOpen(true);
                        }}
                        className="py-2.5 px-3 rounded-xl cartoon-btn-blue text-[11px] font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 shadow col-span-2"
                      >
                        <Images className="w-4 h-4" />
                        <span>{tr('GALERIA 3D & FOTOS')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setIsSettingsOpen(false);
                          setShowMarketingModal(true);
                        }}
                        className="py-2.5 px-3 rounded-xl cartoon-btn-gold text-[11px] font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 shadow col-span-2"
                      >
                        <Megaphone className="w-4 h-4" />
                        <span>{tr('PORTAL DE DIVULGAÇÃO & MARKETING')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'account' && (
                <div className="space-y-3 text-left">
                  <div className="bg-gradient-to-b from-[#331a0c] to-[#1a0c05] p-3.5 rounded-2xl border-2 border-[#fbbf24]/55 shadow-lg space-y-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          currentUser
                            ? storage.getResolvedProfilePhoto(currentUser)
                            : selectedProfilePhoto || getDefaultProfilePhotoForSeed('Caramelo')
                        }
                        alt={currentUser?.nickname || 'Caramelo'}
                        className="w-14 h-14 rounded-full object-cover border-2 border-[#fde047] bg-stone-900 shadow-lg flex-shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src =
                            getDefaultProfilePhotoForSeed('Caramelo');
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm sm:text-base font-black text-white truncate">
                            {currentUser ? `@${currentUser.nickname}` : tr('Visitante Sem Dono')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                              currentUser?.role === 'root' ||
                              currentUser?.role === 'admin' ||
                              currentUser?.hasInfiniteCoins
                                ? 'bg-amber-500/20 border-amber-400 text-[#fde047]'
                                : !currentUser || currentUser?.isGuest
                                ? 'bg-stone-800 border-amber-500/35 text-amber-200'
                                : 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            }`}
                          >
                            {currentUser?.role === 'root'
                              ? 'ROOT DEV'
                              : currentUser?.role === 'admin'
                              ? 'ADMIN VIP'
                              : currentUser?.hasInfiniteCoins
                              ? tr('VIP LENDÁRIO')
                              : currentUser && !currentUser.isGuest
                              ? tr('CONTA PADRÃO')
                              : tr('SEM DONO')}
                          </span>
                        </div>
                        <div className="text-[11px] text-amber-200/80 font-semibold mt-0.5 flex flex-wrap items-center gap-2">
                          <span>🪙 {userCoins.toLocaleString(intlLocale)} OssoCoins</span>
                          {currentUser?.email && (
                            <span className="truncate opacity-80">• {currentUser.email}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-amber-100/80 leading-relaxed bg-black/30 rounded-xl p-2.5 border border-amber-500/25">
                      {tr('Conecte ou troque sua conta pelo Portal do Caramelo igual à tela inicial: entre como Vira-lata Sem Dono, Padrão ou VIP com seu apelido e progresso salvos no ranking.')}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playUiClick('confirm');
                          setIsSettingsAuthOpen(true);
                        }}
                        className="cartoon-btn-gold py-2.5 px-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{currentUser ? tr('TROCAR / PORTAL DE LOGIN') : tr('ENTRAR OU CADASTRAR')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sound.playUiClick('tap');
                          setIsSettingsOpen(false);
                          setIsPhotoSelectorOpen(true);
                        }}
                        className="cartoon-btn-steel py-2.5 px-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#fde047]" />
                        <span>{tr('MUDAR FOTO DO PERFIL')}</span>
                      </button>
                    </div>

                    {currentUser && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playUiClick('back');
                          storage.logout();
                          setCurrentUser(null);
                          setUserCoins(0);
                          setSelectedProfilePhoto(getDefaultProfilePhotoForSeed('Caramelo'));
                          setIsSettingsOpen(false);
                          showQuickToast(tr('🚪 Sessão encerrada com sucesso!'));
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-red-950/70 hover:bg-red-900/80 border border-red-500/45 text-red-200 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{tr('SAIR DA CONTA ATUAL')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setIsSettingsOpen(false)}
              className="cartoon-btn-green w-full py-3.5 px-4 rounded-2xl font-black text-sm sm:text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-2xl cursor-pointer hover:scale-[1.01] active:scale-95 transition-all relative mt-1"
            >
              <SteelCornerBrackets size="sm" />
              <span className="text-xl">💾</span>
              <span>{tr('SALVAR & FECHAR')}</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          6. GARAGEM 3D REFORMULADA — ESTÚDIO MAIS CENTRALIZADO E EQUILIBRADO COM AS OPÇÕES
          ========================================================================= */}
      {showSkinsModal && (
        <div
          className="fixed inset-0 bg-black/85 z-[70] flex items-center justify-center px-1.5 sm:px-3 pt-[max(0.375rem,env(safe-area-inset-top))] pb-[max(0.375rem,env(safe-area-inset-bottom))] text-center animate-fade-in overflow-hidden overscroll-contain"
          style={{ contain: 'layout style' }}
        >
          <div
            style={{
              animation: deniedPurchaseFlash
                ? 'comicDeniedShake 0.45s cubic-bezier(0.36, 0.07, 0.19, 0.97) both'
                : undefined,
            }}
            className={`max-w-[1120px] w-full rounded-[26px] relative text-left shadow-[0_24px_60px_rgba(0,0,0,0.88)] flex flex-col my-auto max-h-[94dvh] overflow-y-auto overflow-x-hidden overscroll-contain border-[2.5px] transition-colors ${
              deniedPurchaseFlash
                ? 'border-red-500 bg-[#240808] shadow-[0_0_45px_rgba(239,68,68,0.8)]'
                : 'border-[#fbbf24]/80 bg-[#120a06]'
            }`}
          >
            {/* BARRA SUPERIOR COMPACTA: GARAGEM (SÓ MOTOS & MOTOBOYS) OU CARAMELOS SEPARADO + SALDO + FECHAR */}
            <div className="sticky top-0 z-20 shrink-0 px-3 sm:px-4 pt-2.5 pb-2 flex items-center justify-between gap-2 flex-wrap border-b border-amber-500/20 bg-[#180d07]">
              {garageModalScope === 'garage' ? (
                <div className="flex items-center gap-1.5 bg-[#120904] p-1 rounded-2xl border border-[#fbbf24]/45 shadow-inner">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setGarageSection('motos');
                    }}
                    className={`py-1.5 px-3 sm:px-4 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                      garageSection === 'motos'
                        ? 'cartoon-btn-gold shadow-md'
                        : 'text-amber-100/85 hover:text-white'
                    }`}
                  >
                    <span>🏍️ {tr('MOTOS')} ({filteredMotos.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setGarageSection('motoboys');
                    }}
                    className={`py-1.5 px-3 sm:px-4 rounded-xl text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                      garageSection === 'motoboys'
                        ? 'cartoon-btn-gold shadow-md'
                        : 'text-amber-100/85 hover:text-white'
                    }`}
                  >
                    <span>🧑‍🚀 {tr('MOTOBOYS')} ({MOTOBOYS_CATALOG.length})</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="py-1.5 px-3 sm:px-4 rounded-xl cartoon-btn-green text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                    <span>🐕 {tr('CARAMELOS & SKINS')} ({CARAMELO_CATALOG.length})</span>
                  </div>
                  {difficulty === 'extreme' && (
                    <span className="px-2.5 py-1 rounded-xl bg-red-950/90 border border-red-400/80 text-[10px] sm:text-[11px] font-black text-red-200 uppercase shadow">
                      {tr('🔥 HARDCORE: SOMENTE CARAMELO DO MAU')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <div
                  style={{
                    animation: deniedPurchaseFlash
                      ? 'comicDeniedRedPulse 0.32s ease-in-out infinite'
                      : undefined,
                  }}
                  className="rounded-2xl transition-all"
                >
                  <SteelCoinPill amount={`${userCoins.toLocaleString(intlLocale)} OssoCoins`} />
                </div>
                <OctagonCloseButton
                  onClick={() => {
                    setIsStageFullscreen3D(false);
                    setShowSkinsModal(false);
                  }}
                />
              </div>
            </div>

            {/* ITEM 9: PALCO DO ESTÚDIO 3D (COM TELA CHEIA INTERATIVA 360° PARA MOTOS, MOTOBOYS E CARAMELOS) */}
            <div className={isStageFullscreen3D ? '' : 'px-3 sm:px-4 pt-2'}>
              <div
                className={
                  isStageFullscreen3D
                    ? 'fixed inset-0 z-[220] bg-gradient-to-b from-[#1a0b05] via-[#0e0603] to-[#070301] flex flex-col overflow-hidden'
                    : 'relative h-[205px] min-[420px]:h-[245px] md:h-[310px] lg:h-[355px] w-full max-w-[960px] mx-auto rounded-2xl flex-shrink-0 overflow-hidden bg-[#f7c8a0] border-2 border-[#fbbf24]/65 shadow-[0_14px_34px_rgba(0,0,0,0.7)]'
                }
              >
                {isStageFullscreen3D && (
                  <div className="absolute top-3 left-3 z-20 flex items-center gap-2 max-w-[55vw] sm:max-w-[50vw]">
                    <div className="px-3 py-1.5 rounded-2xl bg-black/88 border border-amber-400/55 shadow-lg min-w-0">
                      <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-amber-300 truncate">
                        {garageSection === 'caramelos'
                          ? `${tr('CARAMELO 3D')} • ${getLocalizedCaramelo(selectedCarameloSpec, lang).rarityLabel}`
                          : garageSection === 'motoboys'
                          ? `${tr('MOTOBOY 3D')} • ${getLocalizedMotoboy(selectedMotoboySpec, lang).badge}`
                          : `${tr('MOTO 3D')} • ${Math.round(selectedSpec.displacementCc)}cc`}
                      </div>
                      <div className="cartoon-title-3d text-sm sm:text-lg text-white truncate leading-tight">
                        {garageSection === 'caramelos'
                          ? getLocalizedCaramelo(selectedCarameloSpec, lang).name
                          : garageSection === 'motoboys'
                          ? getLocalizedMotoboy(selectedMotoboySpec, lang).name
                          : selectedSpec.name}
                      </div>
                    </div>
                  </div>
                )}

                <Garage3DShowroom
                  motoId={selectedGarageMotoId}
                  mode={garageSection}
                  selectedMotoboyId={selectedGarageMotoboyId}
                  selectedCarameloId={selectedGarageCarameloId}
                  riderId={null}
                  isFullscreen={isStageFullscreen3D}
                  onToggleFullscreen={() => setIsStageFullscreen3D((prev) => !prev)}
                  onSelectMotoboy={(id) => {
                    sound.playClick();
                    setSelectedGarageMotoboyId(id);
                    const spec = getMotoboySpecById(id);
                    if (!spec.price || unlockedMotoboyIds.includes(id)) {
                      setEquippedMotoboyId(id);
                      saveMotoboyId(id);
                      setPlayMode('moto');
                      savePlayMode('moto');
                    }
                  }}
                />

                {/* Vinheta Superior e Fade-Out Inferior Suaves */}
                <div
                  className="absolute inset-x-0 top-0 h-8 pointer-events-none z-[6]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(18,10,6,0.35) 0%, rgba(18,10,6,0) 100%)',
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-14 pointer-events-none z-[6]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(18,10,6,0) 0%, rgba(18,10,6,0.45) 65%, rgba(18,10,6,0.86) 100%)',
                  }}
                />

                {/* Setas Laterais do Estúdio (< e >) */}
                <button
                  type="button"
                  onClick={() => {
                    if (garageSection === 'caramelos') cycleGarageCaramelo(-1);
                    else if (garageSection === 'motoboys') cycleGarageMotoboy(-1);
                    else cycleGarageMoto(-1);
                  }}
                  aria-label={tr('Anterior')}
                  className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1a0d06]/92 hover:bg-[#2e160a] border-2 border-[#fde047]/80 shadow-lg flex items-center justify-center cursor-pointer active:scale-90 transition-all"
                >
                  <ChevronLeft className="w-5 h-5 text-[#fef08a] stroke-[3]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (garageSection === 'caramelos') cycleGarageCaramelo(1);
                    else if (garageSection === 'motoboys') cycleGarageMotoboy(1);
                    else cycleGarageMoto(1);
                  }}
                  aria-label={tr('Próximo')}
                  className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1a0d06]/92 hover:bg-[#2e160a] border-2 border-[#fde047]/80 shadow-lg flex items-center justify-center cursor-pointer active:scale-90 transition-all"
                >
                  <ChevronRight className="w-5 h-5 text-[#fef08a] stroke-[3]" />
                </button>

                {isStageFullscreen3D && (
                  <>
                    {deniedPurchaseFlash && (
                      <div
                        style={{ animation: 'comicDeniedRedPulse 0.28s ease-in-out infinite' }}
                        className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-xl border-2 border-white text-xs sm:text-sm font-fun font-black text-yellow-200 uppercase tracking-wider text-center shadow-xl max-w-[90vw]"
                      >
                        {deniedPurchaseFlash}
                      </div>
                    )}
                    <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-center gap-2.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          if (garageSection === 'caramelos') {
                            handleEquipOrBuyCaramelo(selectedCarameloSpec);
                          } else if (garageSection === 'motoboys') {
                            handleConfirmMotoboy(selectedMotoboySpec);
                          } else {
                            handleEquipOrBuyMoto(selectedSpec);
                          }
                        }}
                        className="cartoon-btn-green py-2 px-5 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl cursor-pointer active:scale-95"
                      >
                        {garageSection === 'caramelos'
                          ? effectiveCarameloId === selectedCarameloSpec.id
                            ? tr('✓ CARAMELO ATIVO')
                            : difficulty === 'extreme' && !isDiaboCarameloId(selectedCarameloSpec.id)
                            ? tr('🔒 SÓ DO MAU NO HARDCORE')
                            : isDiaboCarameloId(selectedCarameloSpec.id) &&
                              !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared)
                            ? tr('🔥 ZERE O HARDCORE')
                            : !selectedCarameloSpec.price || unlockedCarameloIds.includes(selectedCarameloSpec.id)
                            ? tr('✓ EQUIPAR CARAMELO')
                            : `🪙 ${selectedCarameloSpec.price.toLocaleString(intlLocale)} OssoCoins`
                          : garageSection === 'motoboys'
                          ? equippedMotoboyId === selectedMotoboySpec.id && playMode === 'moto'
                            ? tr('✓ PILOTO EM USO')
                            : !selectedMotoboySpec.price || unlockedMotoboyIds.includes(selectedMotoboySpec.id)
                            ? tr('✓ EQUIPAR PILOTO')
                            : `🪙 ${selectedMotoboySpec.price.toLocaleString(intlLocale)} OssoCoins`
                          : equippedMotoId === selectedSpec.id && playMode === 'moto'
                          ? tr('✓ MOTO EM USO')
                          : !selectedSpec.price || unlockedMotoIds.includes(selectedSpec.id)
                          ? tr('✓ EQUIPAR MOTO')
                          : `🪙 ${selectedSpec.price.toLocaleString(intlLocale)} OssoCoins`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setIsStageFullscreen3D(false);
                        }}
                        className="cartoon-btn-gold py-2 px-5 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl cursor-pointer active:scale-95"
                      >
                        ✕ {tr('FECHAR TELA CHEIA')}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* BARRA COMIC DE INFORMAÇÕES E AÇÕES DO MODELO SELECIONADO */}
            <div className="mx-3 sm:mx-4 mt-2 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#220d06] via-[#160804] to-[#220d06] border-2 border-[#fbbf24]/85 outline outline-2 outline-[#09090b] shadow-[0_5px_0_#09090b,0_10px_22px_rgba(0,0,0,0.65)] flex items-center justify-between gap-2.5 flex-wrap transition-all duration-300">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="hidden sm:flex w-9 h-9 rounded-xl bg-gradient-to-b from-[#dc2626] to-[#7f1d1d] border-2 border-[#fde047] shadow-[0_2px_0_#09090b] items-center justify-center flex-shrink-0 text-base">
                  {garageSection === 'caramelos'
                    ? '🐕'
                    : garageSection === 'motoboys'
                    ? '🧑‍🚀'
                    : '🏍️'}
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-[#fbbf24] leading-none">
                    {garageSection === 'caramelos'
                      ? `${tr('PERSONAGEM SELECIONADO')} • ${getLocalizedCaramelo(selectedCarameloSpec, lang).rarityLabel.toUpperCase()}`
                      : garageSection === 'motoboys'
                      ? tr('PILOTO OFICIAL 3D')
                      : getLocalizedMoto(selectedSpec, lang).category}
                  </div>
                  <div
                    key={
                      garageSection === 'caramelos'
                        ? selectedCarameloSpec.id
                        : garageSection === 'motoboys'
                        ? selectedMotoboySpec.id
                        : selectedSpec.id
                    }
                    className="font-fun font-black text-base sm:text-lg text-white tracking-wide leading-tight truncate cartoon-text-outline animate-fade-in"
                  >
                    {garageSection === 'caramelos'
                      ? getLocalizedCaramelo(selectedCarameloSpec, lang).name
                      : garageSection === 'motoboys'
                      ? getLocalizedMotoboy(selectedMotoboySpec, lang).name
                      : selectedSpec.name}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-lg bg-gradient-to-b from-[#fde047] to-[#f59e0b] border-2 border-[#09090b] text-[10px] sm:text-xs font-black text-[#140702] uppercase shadow-[0_2px_0_#09090b] flex-shrink-0">
                  {garageSection === 'caramelos'
                    ? getLocalizedCaramelo(selectedCarameloSpec, lang).rarityLabel
                    : garageSection === 'motoboys'
                    ? getLocalizedMotoboy(selectedMotoboySpec, lang).badge
                    : `${Math.round(selectedSpec.displacementCc)}cc`}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-end ml-auto">
                {garageSection === 'caramelos' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          (difficulty === 'extreme' && !isDiaboCarameloId(selectedCarameloSpec.id)) ||
                          (isDiaboCarameloId(selectedCarameloSpec.id) &&
                            !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared))
                        ) {
                          handleEquipOrBuyCaramelo(selectedCarameloSpec);
                          return;
                        }
                        if (
                          !selectedCarameloSpec.price ||
                          unlockedCarameloIds.includes(selectedCarameloSpec.id)
                        ) {
                          setEquippedCarameloId(selectedCarameloSpec.id);
                          saveEquippedCarameloId(selectedCarameloSpec.id);
                          syncStoreSkinFromCaramelo(selectedCarameloSpec.id);
                        }
                        handleSwitchPlayMode('caramelo');
                        showGarageBanner(
                          difficulty === 'extreme'
                            ? tr('Modo Controlar Caramelo do Mau no Hardcore ativado!')
                            : tr('Modo Jogar com Caramelo ativado!')
                        );
                      }}
                      className={`py-1.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase cursor-pointer transition-all shadow-md ${
                        playMode === 'caramelo'
                          ? 'cartoon-btn-green ring-2 ring-emerald-200'
                          : 'cartoon-btn-wood'
                      }`}
                    >
                      {tr('Jogar c/ Ele')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          (difficulty === 'extreme' && !isDiaboCarameloId(selectedCarameloSpec.id)) ||
                          (isDiaboCarameloId(selectedCarameloSpec.id) &&
                            !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared))
                        ) {
                          handleEquipOrBuyCaramelo(selectedCarameloSpec);
                          return;
                        }
                        if (
                          !selectedCarameloSpec.price ||
                          unlockedCarameloIds.includes(selectedCarameloSpec.id)
                        ) {
                          setEquippedCarameloId(selectedCarameloSpec.id);
                          saveEquippedCarameloId(selectedCarameloSpec.id);
                          syncStoreSkinFromCaramelo(selectedCarameloSpec.id);
                        }
                        handleSwitchPlayMode('moto');
                        showGarageBanner(tr('Caramelo vai perseguir a Moto!'));
                      }}
                      className={`py-1.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black uppercase cursor-pointer transition-all shadow-md ${
                        playMode === 'moto'
                          ? 'cartoon-btn-gold ring-2 ring-amber-200'
                          : 'cartoon-btn-wood'
                      }`}
                    >
                      {tr('Perseguir Moto')}
                    </button>
                  </>
                )}

                {garageSection === 'motos' ? (
                  (() => {
                    const isUnlocked =
                      !selectedSpec.price || unlockedMotoIds.includes(selectedSpec.id);
                    const isEquipped =
                      equippedMotoId === selectedSpec.id && playMode === 'moto';
                    return (
                      <button
                        type="button"
                        onClick={() => handleEquipOrBuyMoto(selectedSpec)}
                        style={{
                          animation:
                            deniedPurchaseFlash && !isUnlocked
                              ? 'comicDeniedRedPulse 0.3s ease-in-out infinite'
                              : undefined,
                        }}
                        className={`py-1.5 px-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-all ${
                          isEquipped
                            ? 'cartoon-btn-green'
                            : isUnlocked
                            ? 'cartoon-btn-gold'
                            : 'cartoon-btn-steel'
                        }`}
                      >
                        {isEquipped ? (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>{tr('EM USO')}</span>
                          </>
                        ) : isUnlocked ? (
                          <>
                            <Zap className="w-4 h-4 fill-current" />
                            <span>{tr('EQUIPAR')}</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                            <span>{selectedSpec.price.toLocaleString(intlLocale)} OssoCoins</span>
                          </>
                        )}
                      </button>
                    );
                  })()
                ) : garageSection === 'motoboys' ? (
                  (() => {
                    const isMbUnlocked =
                      !selectedMotoboySpec.price ||
                      unlockedMotoboyIds.includes(selectedMotoboySpec.id);
                    const isMbEquipped =
                      equippedMotoboyId === selectedMotoboySpec.id && playMode === 'moto';
                    return (
                      <button
                        type="button"
                        onClick={() => handleConfirmMotoboy(selectedMotoboySpec)}
                        style={{
                          animation:
                            deniedPurchaseFlash && !isMbUnlocked
                              ? 'comicDeniedRedPulse 0.3s ease-in-out infinite'
                              : undefined,
                        }}
                        className={`py-1.5 px-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-all ${
                          isMbEquipped
                            ? 'cartoon-btn-green'
                            : isMbUnlocked
                            ? 'cartoon-btn-gold'
                            : 'cartoon-btn-steel'
                        }`}
                      >
                        {isMbEquipped ? (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>{tr('EM USO')}</span>
                          </>
                        ) : isMbUnlocked ? (
                          <span>{tr('EQUIPAR')}</span>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                            <span>{selectedMotoboySpec.price.toLocaleString(intlLocale)} OssoCoins</span>
                          </>
                        )}
                      </button>
                    );
                  })()
                ) : (
                  (() => {
                    const isHardcoreBlockedOther =
                      difficulty === 'extreme' && !isDiaboCarameloId(selectedCarameloSpec.id);
                    const isDiaboBlockedNormal =
                      isDiaboCarameloId(selectedCarameloSpec.id) &&
                      !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared);
                    const isUnlocked =
                      !isHardcoreBlockedOther &&
                      !isDiaboBlockedNormal &&
                      (!selectedCarameloSpec.price ||
                        unlockedCarameloIds.includes(selectedCarameloSpec.id) ||
                        (difficulty === 'extreme' && selectedCarameloSpec.id === 'caramelo_diabo'));
                    const isEquipped = effectiveCarameloId === selectedCarameloSpec.id;
                    return (
                      <button
                        type="button"
                        onClick={() => handleEquipOrBuyCaramelo(selectedCarameloSpec)}
                        style={{
                          animation:
                            deniedPurchaseFlash && (!isUnlocked || isHardcoreBlockedOther || isDiaboBlockedNormal)
                              ? 'comicDeniedRedPulse 0.3s ease-in-out infinite'
                              : undefined,
                        }}
                        className={`py-1.5 px-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer shadow-lg active:scale-95 transition-all ${
                          isHardcoreBlockedOther || isDiaboBlockedNormal
                            ? 'bg-red-950/90 border border-red-400/75 text-red-200'
                            : isEquipped
                            ? 'cartoon-btn-green'
                            : isUnlocked
                            ? 'cartoon-btn-gold'
                            : 'cartoon-btn-steel'
                        }`}
                      >
                        {isHardcoreBlockedOther ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-red-300" />
                            <span>{tr('SÓ DO MAU NO HARDCORE')}</span>
                          </>
                        ) : isDiaboBlockedNormal ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                            <span>{tr('ZERE O HARDCORE')}</span>
                          </>
                        ) : isEquipped ? (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>{tr('ATIVO')}</span>
                          </>
                        ) : isUnlocked ? (
                          <span>{tr('EQUIPAR')}</span>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                            <span>{selectedCarameloSpec.price.toLocaleString(intlLocale)} OssoCoins</span>
                          </>
                        )}
                      </button>
                    );
                  })()
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (
                      garageSection === 'motos' &&
                      (!selectedSpec.price || unlockedMotoIds.includes(selectedSpec.id))
                    ) {
                      setEquippedMotoId(selectedSpec.id);
                      saveEquippedMotoId(selectedSpec.id);
                      setPlayMode('moto');
                      savePlayMode('moto');
                    } else if (
                      garageSection === 'motoboys' &&
                      (!selectedMotoboySpec.price ||
                        unlockedMotoboyIds.includes(selectedMotoboySpec.id))
                    ) {
                      setEquippedMotoboyId(selectedGarageMotoboyId);
                      saveMotoboyId(selectedGarageMotoboyId);
                      setPlayMode('moto');
                      savePlayMode('moto');
                    }
                    setIsStageFullscreen3D(false);
                    setShowSkinsModal(false);
                    if (difficulty === 'extreme') {
                      setShowExtremeConfirmModal(true);
                    } else {
                      setShowMapSelectModal(true);
                    }
                  }}
                  className="py-1.5 px-4 rounded-xl cartoon-btn-green font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{tr('CORRER!')}</span>
                </button>
              </div>
            </div>

            {/* BANNER CÔMICO PISCANDO EM VERMELHO DE COMPRA NEGADA (SUBSTITUI O ALERT DO NAVEGADOR!) */}
            {deniedPurchaseFlash && (
              <div
                style={{ animation: 'comicDeniedRedPulse 0.28s ease-in-out infinite' }}
                className="mx-3 mt-1.5 px-3 py-1.5 rounded-xl border-2 border-white text-xs sm:text-sm font-fun font-black text-yellow-200 uppercase tracking-wider text-center shadow-lg"
              >
                {deniedPurchaseFlash}
              </div>
            )}

            {garageStepBanner && !deniedPurchaseFlash && (
              <div className="mx-3 mt-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 border border-emerald-200 text-[11px] font-black text-stone-950 uppercase tracking-wide text-center shadow-md">
                {garageStepBanner}
              </div>
            )}

            {/* =====================================================================
                ITEM 7: SELETORES DA GARAGEM COM BARRA DE ROLAGEM PRÓPRIA ESTILIZADA (SEM SETINHAS ANTERIOR/PRÓXIMA E SEM BARRA BRANCA PADRÃO!)
                ===================================================================== */}
            <div className="px-3 sm:px-4 pb-3 pt-2 flex-shrink-0">
              {garageSection === 'motos' && (
                <div onScroll={handleMotoStripScroll} onWheel={handleGarageWheelScroll} className="cartoon-garage-scroll flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain pb-2.5 pt-0.5">
                  {filteredMotos.map((moto, idx) => {
                    const isSelected = selectedGarageMotoId === moto.id;
                    const isEquipped = equippedMotoId === moto.id;
                    const isUnlocked = !moto.price || unlockedMotoIds.includes(moto.id);
                    const thumb3d = moto3DThumbs[moto.id];

                    return (
                      <button
                        key={moto.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setSelectedGarageMotoId(moto.id);
                          if (isUnlocked) {
                            setEquippedMotoId(moto.id);
                            saveEquippedMotoId(moto.id);
                            setPlayMode('moto');
                            savePlayMode('moto');
                          }
                        }}
                        className={`group w-[160px] sm:w-[185px] flex-shrink-0 p-2 rounded-2xl flex flex-col justify-between gap-1.5 transition-all cursor-pointer relative text-left border-2 ${
                          isSelected
                            ? 'bg-gradient-to-b from-[#452411] to-[#241208] border-[#fde047] ring-2 ring-[#fde047]/60 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                            : 'bg-gradient-to-b from-[#26150b] to-[#170c06] border-[#52301c] hover:border-[#b45309]'
                        }`}
                      >
                        <div className="w-full h-[78px] sm:h-[86px] rounded-xl overflow-hidden relative border border-[#3d2212] bg-[#160c07] flex items-center justify-center shadow-inner">
                          {thumb3d ? (
                            <img
                              src={thumb3d}
                              alt={moto.name}
                              loading="lazy"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                              draggable={false}
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                              <span className="text-[8px] font-bold text-amber-200/60 uppercase">
                                3D
                              </span>
                            </div>
                          )}

                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 border border-white/15 text-[8.5px] font-black text-amber-200/90 leading-none">
                            #{idx + 1}
                          </span>

                          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#2b1408]/90 border border-[#fbbf24]/70 text-[8.5px] font-black text-[#fde047] leading-none">
                            {Math.round(moto.displacementCc)}cc
                          </span>

                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              sound.playClick();
                              setSelectedGarageMotoId(moto.id);
                              setGarageSection('motos');
                              setIsStageFullscreen3D(true);
                            }}
                            title={tr('Girar modelo 3D em Tela Cheia 360°')}
                            className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 hover:bg-amber-400 hover:text-stone-950 border border-amber-400/60 text-[8.5px] font-black text-[#fde047] leading-none opacity-90 group-hover:opacity-100 transition-all cursor-pointer"
                          >
                            🔍 360°
                          </span>
                        </div>

                        <div className="w-full flex flex-col gap-1">
                          <div className="text-[11px] font-black text-white truncate leading-tight">
                            {moto.name}
                          </div>

                          <div
                            className={`w-full text-center text-[9.5px] font-black uppercase py-1 px-1.5 rounded-lg border ${
                              isEquipped
                                ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                                : isUnlocked
                                ? 'bg-[#3b1d0e] border-amber-400/50 text-[#fde047]'
                                : 'bg-stone-900/90 border-amber-500/35 text-amber-200/90'
                            }`}
                          >
                            {isEquipped
                              ? tr('✓ EM USO')
                              : isUnlocked
                              ? tr('DISPONÍVEL')
                              : `🔒 ${moto.price.toLocaleString(intlLocale)} OssoCoins`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {garageSection === 'motoboys' && (
                <div onScroll={handleMotoboyStripScroll} onWheel={handleGarageWheelScroll} className="cartoon-garage-scroll flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain pb-2.5 pt-0.5">
                  {MOTOBOYS_CATALOG.map((mb) => {
                    const locMb = getLocalizedMotoboy(mb, lang);
                    const isSelected = selectedGarageMotoboyId === mb.id;
                    const isEquipped = equippedMotoboyId === mb.id && playMode === 'moto';
                    const isMbUnlocked = !mb.price || unlockedMotoboyIds.includes(mb.id);
                    const portrait3d = motoboy3DThumbs[mb.id];

                    return (
                      <button
                        key={mb.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setSelectedGarageMotoboyId(mb.id);
                          if (isMbUnlocked) {
                            setEquippedMotoboyId(mb.id);
                            saveMotoboyId(mb.id);
                            setPlayMode('moto');
                            savePlayMode('moto');
                          }
                        }}
                        className={`group w-[160px] sm:w-[185px] flex-shrink-0 p-2 rounded-2xl flex flex-col justify-between gap-1.5 transition-all cursor-pointer relative text-left border-2 ${
                          isSelected
                            ? 'bg-gradient-to-b from-[#452411] to-[#241208] border-[#fde047] ring-2 ring-[#fde047]/60 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                            : 'bg-gradient-to-b from-[#26150b] to-[#170c06] border-[#52301c] hover:border-[#b45309]'
                        }`}
                      >
                        <div className="w-full h-[92px] sm:h-[102px] p-1 rounded-xl overflow-hidden relative border border-[#3d2212] bg-[#160c07] flex items-center justify-center shadow-inner">
                          {portrait3d ? (
                            <img
                              src={portrait3d}
                              alt={locMb.name}
                              loading="lazy"
                              className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                              draggable={false}
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                              <span className="text-[8px] font-bold text-amber-200/60 uppercase">
                                3D
                              </span>
                            </div>
                          )}

                          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#2b1408]/90 border border-[#fbbf24]/70 text-[8px] font-black text-[#fde047] leading-none">
                            {locMb.badge}
                          </span>

                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              sound.playClick();
                              setSelectedGarageMotoboyId(mb.id);
                              setGarageSection('motoboys');
                              setIsStageFullscreen3D(true);
                            }}
                            title={tr('Girar piloto 3D em Tela Cheia 360°')}
                            className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 hover:bg-amber-400 hover:text-stone-950 border border-amber-400/60 text-[8.5px] font-black text-[#fde047] leading-none opacity-90 group-hover:opacity-100 transition-all cursor-pointer"
                          >
                            🔍 360°
                          </span>
                        </div>

                        <div className="w-full flex flex-col gap-1">
                          <div className="text-[10.5px] sm:text-[11px] font-black text-white truncate leading-tight">
                            {locMb.name}
                          </div>

                          <div
                            className={`w-full text-center text-[9px] font-black uppercase py-1 px-1 rounded-lg border ${
                              isEquipped
                                ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                                : isMbUnlocked
                                ? 'bg-[#3b1d0e] border-amber-400/50 text-[#fde047]'
                                : 'bg-stone-900/90 border-amber-500/35 text-amber-200/90'
                            }`}
                          >
                            {isEquipped
                              ? tr('✓ ATIVO')
                              : isMbUnlocked
                              ? tr('DISPONÍVEL')
                              : `🔒 ${mb.price.toLocaleString(intlLocale)} OssoCoins`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {garageSection === 'caramelos' && (
                <div
                  ref={carameloStripRef}
                  onScroll={handleCarameloStripScroll}
                  onWheel={handleGarageWheelScroll}
                  className="cartoon-garage-scroll flex items-stretch gap-3 overflow-x-auto overscroll-x-contain pb-3 pt-1.5 px-1"
                >
                  {CARAMELO_CATALOG.map((dog, dogIdx) => {
                    const locDog = getLocalizedCaramelo(dog, lang);
                    const isHardcoreLockedOther =
                      difficulty === 'extreme' && !isDiaboCarameloId(dog.id);
                    const isDiaboLockedOtherMode =
                      isDiaboCarameloId(dog.id) &&
                      !canUseCarameloDiaboInDifficulty(difficulty, hardcoreCleared);
                    const isSelected = selectedGarageCarameloId === dog.id;
                    const isLegendaryOrMythic =
                      dog.rarity === 'Lendária' || dog.rarity === 'Mítica';
                    const isEquipped = effectiveCarameloId === dog.id;
                    const isUnlocked =
                      !isHardcoreLockedOther &&
                      !isDiaboLockedOtherMode &&
                      (!dog.price ||
                        unlockedCarameloIds.includes(dog.id) ||
                        (difficulty === 'extreme' && dog.id === 'caramelo_diabo'));
                    const dogPortrait3d = caramelo3DThumbs[dog.id];

                    return (
                      <button
                        key={dog.id}
                        type="button"
                        onClick={() => {
                          if (isHardcoreLockedOther) {
                            sound.playCrash();
                            triggerPurchaseDenied(
                              tr('🔥 No Modo Hardcore apenas o Caramelo do Mau pode correr!')
                            );
                            return;
                          }
                          sound.playUiClick(isUnlocked ? 'confirm' : 'tap');
                          setSelectedGarageCarameloId(dog.id);
                          setCarameloPrefetchRange((prev) => ({
                            start: Math.min(prev.start, Math.max(0, dogIdx - 1)),
                            end: Math.max(prev.end, Math.min(CARAMELO_CATALOG.length - 1, dogIdx + 3)),
                          }));
                          if (isDiaboLockedOtherMode) {
                            triggerPurchaseDenied(
                              tr('🔥 Zere o Modo Hardcore para usar o Caramelo do Mau nos outros modos!')
                            );
                            return;
                          }
                          if (isUnlocked && difficulty !== 'extreme') {
                            setEquippedCarameloId(dog.id);
                            saveEquippedCarameloId(dog.id);
                            syncStoreSkinFromCaramelo(dog.id);
                          }
                        }}
                        className={`group w-[152px] sm:w-[186px] flex-shrink-0 p-2 rounded-2xl flex flex-col justify-between gap-2 transition-all duration-300 relative text-left border-[2.5px] ${
                          isHardcoreLockedOther
                            ? 'bg-[#170909]/85 border-red-900/70 opacity-55 cursor-not-allowed'
                            : isSelected
                            ? 'bg-gradient-to-b from-[#7f1d1d]/90 via-[#381409] to-[#1a0a05] border-[#fde047] ring-2 ring-[#fde047]/80 shadow-[0_6px_0_#09090b,0_0_24px_rgba(250,204,21,0.5)] -translate-y-1 scale-[1.03] cursor-pointer z-10'
                            : isLegendaryOrMythic
                            ? 'bg-gradient-to-b from-[#3b1c08] to-[#170b04] border-[#facc15] ring-1 ring-[#fde047]/45 shadow-[0_4px_0_#09090b,0_0_14px_rgba(250,204,21,0.22)] hover:border-[#fef08a] hover:-translate-y-0.5 cursor-pointer'
                            : 'bg-gradient-to-b from-[#29140a] to-[#140904] border-[#59331e] shadow-[0_4px_0_#09090b] hover:border-[#f59e0b] hover:-translate-y-0.5 cursor-pointer'
                        }`}
                      >
                        <div
                          className={`w-full h-[94px] sm:h-[108px] p-1 rounded-xl overflow-hidden relative border-2 flex items-center justify-center shadow-inner ${
                            isSelected
                              ? 'border-[#fde047] bg-gradient-to-b from-[#2f1108] to-[#120603]'
                              : isLegendaryOrMythic
                              ? 'border-[#facc15]/60 bg-gradient-to-b from-[#231206] to-[#130903]'
                              : 'border-[#3d2212] bg-[#140a05]'
                          }`}
                        >
                          {dogPortrait3d ? (
                            <img
                              src={dogPortrait3d}
                              alt={locDog.name}
                              loading="lazy"
                              className="w-full h-full object-contain group-hover:scale-105 transition-all duration-300 animate-fade-in"
                              draggable={false}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-b from-[#2b150a]/70 to-[#140904] animate-pulse rounded-lg">
                              <span className="text-xl opacity-55">🐾</span>
                              <span className="text-[8px] font-black text-amber-200/55 uppercase tracking-wider">
                                {tr('CARAMELO 3D')}
                              </span>
                            </div>
                          )}

                          <span
                            className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md border text-[8px] font-black leading-none uppercase ${
                              isSelected
                                ? 'bg-[#dc2626] border-[#fde047] text-white shadow'
                                : 'bg-[#1a0b05]/90 border-[#fbbf24]/60 text-[#fde047]'
                            }`}
                          >
                            {isSelected ? tr('★ EM FOCO') : locDog.rarityLabel}
                          </span>

                          {isHardcoreLockedOther || isDiaboLockedOtherMode ? (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-red-950/95 border border-red-400/75 text-[8px] font-black text-red-200 leading-none">
                              {isDiaboLockedOtherMode ? tr('🔒 ZERE HARDCORE') : tr('🔒 HARDCORE')}
                            </span>
                          ) : (
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                sound.playClick();
                                setSelectedGarageCarameloId(dog.id);
                                setGarageSection('caramelos');
                                setIsStageFullscreen3D(true);
                              }}
                              title={tr('Girar Caramelo 3D em Tela Cheia 360°')}
                              className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/85 hover:bg-amber-400 hover:text-stone-950 border border-amber-400/70 text-[8.5px] font-black text-[#fde047] leading-none opacity-90 group-hover:opacity-100 transition-all cursor-pointer"
                            >
                              🔍 360°
                            </span>
                          )}
                        </div>

                        <div className="w-full flex flex-col gap-1.5">
                          <div className="text-[11px] sm:text-xs font-fun font-black text-white truncate leading-tight tracking-wide">
                            {locDog.name}
                          </div>

                          <div
                            className={`w-full text-center text-[9px] sm:text-[9.5px] font-black uppercase py-1 px-1.5 rounded-lg border transition-colors ${
                              isHardcoreLockedOther || isDiaboLockedOtherMode
                                ? 'bg-red-950/90 border-red-500/45 text-red-200'
                                : isEquipped
                                ? 'bg-emerald-600 border-emerald-300 text-white shadow'
                                : isSelected && isUnlocked
                                ? 'bg-amber-500 border-yellow-200 text-stone-950 shadow'
                                : isUnlocked
                                ? 'bg-[#3b1d0e] border-amber-400/50 text-[#fde047]'
                                : 'bg-stone-900/95 border-amber-500/40 text-amber-200/95'
                            }`}
                          >
                            {isHardcoreLockedOther
                              ? tr('🔥 SÓ DO MAU')
                              : isDiaboLockedOtherMode
                              ? tr('🔥 ZERE HARDCORE')
                              : isEquipped
                              ? difficulty === 'extreme'
                                ? tr('🔥 ATIVO HARDCORE')
                                : tr('✓ EQUIPADO')
                              : isUnlocked
                              ? tr('SELECIONAR')
                              : `🪙 ${dog.price.toLocaleString(intlLocale)}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          6B. ITEM 5: PAINEL DE SELEÇÃO DE MAPAS REDESIGNADO (CARDS LIMPOS + JANELA CENTRAL DE CARTOGRAFIA)
          ========================================================================= */}
      {showMapSelectModal && (
        <div className="fixed inset-0 bg-black/85 z-[75] flex items-center justify-center p-2 sm:p-4 text-center animate-fade-in overflow-y-auto overscroll-contain">
          <div className="max-w-[1100px] w-full p-3.5 sm:p-5 rounded-[28px] relative text-left shadow-[0_24px_60px_rgba(0,0,0,0.9)] flex flex-col gap-4 my-auto max-h-[95vh] overflow-y-auto overflow-x-hidden border-[2.5px] border-[#fbbf24]/85 bg-gradient-to-b from-[#1f1109] via-[#150b06] to-[#0e0704]">
            {/* CABEÇALHO LIMPO E CINEMATOGRÁFICO */}
            <div className="flex items-center justify-between gap-3 flex-wrap pb-2 border-b border-amber-500/25">
              <div>
                <div className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-400">
                  {tr('ATLAS OFICIAL DE ROTAS • CARAMELO RUN')}
                </div>
                <h3 className="cartoon-title-gold-3d text-lg sm:text-2xl tracking-tight uppercase leading-tight">
                  {tr('ESCOLHA O MAPA DA CORRIDA')}
                </h3>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-600/90 border border-emerald-300 text-xs font-black text-white uppercase shadow">
                  {difficulty === 'infinite' || isAdmUser
                    ? tr('♾️ TODOS OS MAPAS LIBERADOS (INCLUINDO HARDCORE!)')
                    : `${MENU_ORDER.filter((mid) => isBrasilMapUnlocked(mid, storage.getCurrentUser()?.stats.maiorPontuacao || 0, false)).length} ${tr('DISPONÍVEIS')} • ${tr('10 MAPAS DO BRASIL')}`}
                </span>
                <OctagonCloseButton
                  onClick={() => {
                    setPreviewedMapId(null);
                    setShowMapSelectModal(false);
                  }}
                />
              </div>
            </div>

            {/* BRASIL WORLD: 10 MAPAS REGIONAIS (2 liberados + progressão por pontuação máxima já salva) */}
            {(() => {
              const bestForUnlock = storage.getCurrentUser()?.stats.maiorPontuacao || 0;
              const unlockAll = difficulty === 'infinite' || isAdmUser;
              const cards = MENU_ORDER.map((id, i) => {
                const cfg = getBrasilMap(id);
                return {
                  id: id as MapId,
                  num: i + 1,
                  title: cfg ? cfg.title : 'Copacabana: Orla do Rio',
                  tag: cfg ? cfg.tag : 'PRAIA 3D • CALÇADÃO & MAR',
                  coords: cfg ? cfg.coords : '22°58′14″S • 43°10′56″O',
                  cover: cfg ? cfg.cover : map3DCaptures['praia'] || '/images/maps/capa_praia.jpg',
                  features: cfg ? cfg.features : ['Calçadão de ondas', 'Quiosques', 'Mar e morros', 'Aviões'],
                  unlocked: isBrasilMapUnlocked(id, bestForUnlock, unlockAll),
                  need: cfg ? cfg.unlockScore : 0,
                  hint: cfg ? cfg.unlockHint : 'Liberado',
                };
              });
              const pickMap = (id: MapId) => {
                sound.playClick();
                React.startTransition(() => {
                  setSelectedMapId(id);
                  if (id === 'inferno' && difficulty !== 'infinite' && difficulty !== 'extreme') setDifficulty('extreme');
                  else if (id !== 'inferno' && difficulty === 'extreme') setDifficulty('easy');
                });
                try { localStorage.setItem('caramelo_selected_map_id', id); } catch {}
                if (id === 'inferno' && difficulty !== 'infinite' && difficulty !== 'extreme') {
                  sound.setMenuExtremeMode(true);
                  try { localStorage.setItem('caramelo_difficulty_v2', 'extreme'); } catch {}
                } else if (id !== 'inferno' && difficulty === 'extreme') {
                  sound.setMenuExtremeMode(false);
                  try { localStorage.setItem('caramelo_difficulty_v2', 'easy'); } catch {}
                }
              };
              return (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
                    {cards.map((card) => {
                      const isSelected = selectedMapId === card.id;
                      const pct = card.need > 0 ? Math.min(100, Math.round((bestForUnlock / card.need) * 100)) : 100;
                      return (
                        <div
                          key={card.id}
                          onClick={() => {
                            if (!card.unlocked) {
                              sound.playClick();
                              showQuickToast(`🔒 ${tr('Mapa')} ${card.num} (${tr(card.title)}) — ${tr(card.hint)}`);
                              return;
                            }
                            pickMap(card.id);
                          }}
                          className={`group relative p-2 rounded-2xl cursor-pointer transition-all flex flex-col gap-2 border-2 ${
                            !card.unlocked
                              ? 'bg-[#160d07]/90 border-stone-700/70 hover:border-stone-500'
                              : isSelected
                              ? 'bg-gradient-to-b from-[#422310] to-[#211007] border-[#fde047] ring-2 ring-[#fde047]/50 shadow-[0_0_24px_rgba(251,191,36,0.26)]'
                              : 'bg-gradient-to-b from-[#2b160a] to-[#170c06] border-[#fbbf24]/50 hover:border-[#fde047]'
                          }`}
                        >
                          <div className="relative h-28 sm:h-32 w-full rounded-xl overflow-hidden border border-[#fbbf24]/40 bg-[#1a0f08]">
                            <img
                              src={card.cover}
                              alt={tr(card.title)}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 select-none"
                              style={card.unlocked ? undefined : { filter: 'grayscale(100%) blur(2.2px) brightness(0.62) contrast(1.08)', transform: 'scale(1.08)' }}
                              draggable={false}
                            />
                            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.7) 100%)' }} />
                            <span className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black ${card.unlocked ? 'bg-emerald-600/95 text-white border border-emerald-200' : 'bg-black/80 text-stone-300'}`}>
                              {tr('MAPA')} {card.num < 10 ? `0${card.num}` : card.num}
                            </span>
                            {!card.unlocked && (
                              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                <div className="w-8 h-8 rounded-full bg-black/75 border border-white/25 flex items-center justify-center shadow-lg">
                                  <Lock className="w-4 h-4 text-stone-300" />
                                </div>
                              </div>
                            )}
                            <div className="absolute bottom-1.5 left-2 right-2 text-[8.5px] font-black uppercase tracking-wider text-[#fde047] truncate drop-shadow">{tr(card.tag)}</div>
                          </div>
                          <div className={`text-[12px] sm:text-[13px] font-black leading-tight px-0.5 ${card.unlocked ? 'text-white' : 'text-stone-300'}`}>
                            {card.num}. {tr(card.title)}
                          </div>
                          <div className="flex flex-wrap gap-1 px-0.5">
                            {card.features.slice(0, 3).map((f) => (
                              <span key={f} className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-bold border ${card.unlocked ? 'bg-amber-500/15 border-amber-400/40 text-amber-200' : 'bg-stone-800/70 border-stone-600/50 text-stone-400'}`}>{tr(f)}</span>
                            ))}
                          </div>
                          {card.unlocked ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); pickMap(card.id); beginMapLoadAndStart(card.id); }}
                              className="px-3 py-1.5 rounded-xl cartoon-btn-green font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-lg hover:scale-[1.03] transition-transform cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>{tr('JOGAR')}</span>
                            </button>
                          ) : (
                            <div className="px-0.5">
                              <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden"><div className="h-full bg-amber-500/80" style={{ width: `${pct}%` }} /></div>
                              <div className="text-[9px] font-bold text-stone-400 mt-1">{tr(card.hint)} • {Math.floor(bestForUnlock)}/{card.need}</div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <button type="button" onClick={() => pickMap('favela')} className={`px-2.5 py-1 rounded-lg border font-black uppercase ${selectedMapId === 'favela' ? 'bg-amber-500 text-stone-950 border-amber-200' : 'bg-black/50 text-amber-200 border-amber-500/40 hover:border-amber-300'}`}>
                      🗺️ {tr('Rio Clássico: Cristo & Favela')}
                    </button>
                    {(difficulty === 'infinite' || isAdmUser) && (
                      <button type="button" onClick={() => pickMap('inferno')} className={`px-2.5 py-1 rounded-lg border font-black uppercase ${selectedMapId === 'inferno' ? 'bg-red-600 text-white border-red-200' : 'bg-black/50 text-red-300 border-red-500/50 hover:border-red-300'}`}>
                        🔥 {tr('Estrada do Inferno (Hardcore)')}
                      </button>
                    )}
                    {selectedMapId !== 'inferno' && (
                      <button type="button" onClick={() => beginMapLoadAndStart(selectedMapId)} className="ml-auto px-4 py-1.5 rounded-xl cartoon-btn-green font-black text-xs uppercase tracking-wider flex items-center gap-1 cursor-pointer">
                        <Play className="w-3.5 h-3.5 fill-current" />{' '}
                        {tr(
                          getBrasilMap(selectedMapId)?.title
                            ? `JOGAR ${getBrasilMap(selectedMapId)!.title}`
                            : selectedMapId === 'praia'
                            ? 'JOGAR ORLA DE COPACABANA'
                            : selectedMapId === 'favela'
                            ? 'JOGAR RIO CLÁSSICO'
                            : 'JOGAR MAPA SELECIONADO',
                        )}
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* =========================================================================
          7. MODAIS AUXILIARES (GALERIA, MARKETING, FOTO DE PERFIL)
          ========================================================================= */}
      <GalleryModal
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        userCoins={userCoins}
        onSpendCoins={handleSpendCoins}
        onStartGame={startGame}
      />

      <MarketingPortalModal
        isOpen={showMarketingModal}
        onClose={() => setShowMarketingModal(false)}
      />

      <PowersShopModal
        isOpen={showPowersModal}
        onClose={() => setShowPowersModal(false)}
        userCoins={userCoins}
        isInfiniteCoins={isInfiniteMoneyUser(currentUser)}
        inventory={powerInventory}
        onBuyPower={handleBuyPower}
      />

      <ProfilePhotoSelectorModal
        isOpen={isPhotoSelectorOpen}
        onClose={() => setIsPhotoSelectorOpen(false)}
        currentPhotoUrl={
          currentUser
            ? storage.getResolvedProfilePhoto(currentUser)
            : selectedProfilePhoto ||
              caramelo3DThumbs[equippedCarameloId] ||
              getDefaultProfilePhotoForSeed('Caramelo')
        }
        extraPhotos={[
          ...Object.values(caramelo3DThumbs),
          ...Object.values(motoboy3DThumbs),
        ]}
        onSelectPhoto={(photoUrl) => {
          const cu = storage.getCurrentUser();
          if (cu) {
            storage.setUserProfilePhoto(cu.id, photoUrl);
            const refreshed = storage.getCurrentUser();
            setCurrentUser(refreshed);
            setSelectedProfilePhoto(storage.getResolvedProfilePhoto(refreshed || cu));
          } else {
            setSelectedProfilePhoto(photoUrl);
            try {
              localStorage.setItem('caramelo_profile_photo_url_v1', photoUrl);
            } catch {}
          }
        }}
      />

      <AuthModal
        isOpen={isSettingsAuthOpen}
        initialTab={!currentUser ? 'guest' : authRequireAccount ? 'register' : 'login'}
        requireAccount={false}
        onClose={() => {
          setIsSettingsAuthOpen(false);
          setAuthRequireAccount(false);
          pendingStartAfterAuthRef.current = false;
        }}
        onSuccess={() => {
          const updated = storage.getCurrentUser();
          setCurrentUser(updated);
          if (updated) {
            setSelectedProfilePhoto(storage.getResolvedProfilePhoto(updated));
            setUserCoins(isInfiniteMoneyUser(updated) ? 999999999 : (updated.ossoCoins ?? 0));
          } else {
            setSelectedProfilePhoto(getDefaultProfilePhotoForSeed('Caramelo'));
            setUserCoins(0);
          }
          setAuthRequireAccount(false);
          const shouldContinuePlay = pendingStartAfterAuthRef.current;
          pendingStartAfterAuthRef.current = false;
          showQuickToast(
            updated
              ? updated.isGuest
                ? `🐕 Conectado como Convidado (@${updated.nickname})!`
                : `🐾 Conectado como @${updated.nickname}!`
              : '✅ Conta atualizada!'
          );
          if (shouldContinuePlay && updated) {
            if (difficulty === 'extreme') {
              setShowExtremeConfirmModal(true);
            } else {
              setShowMapSelectModal(true);
            }
          }
        }}
      />

      <TrophiesModal
        open={showTrophiesModal}
        store={trophiesStore}
        onClose={() => setShowTrophiesModal(false)}
        onPlayClickSound={() => sound.playClick()}
      />

      {/* =========================================================================
          7B. ITEM 13: SISTEMA PROFISSIONAL DE RANKING, 20 PATENTES, MISSÕES E TOP JOGADORES
          ========================================================================= */}
      {showRankingModal && (
        <div className="fixed inset-0 bg-black/88 z-[80] flex items-center justify-center p-2 sm:p-4 text-center animate-fade-in overflow-hidden">
          <div className="max-w-[1040px] w-full h-[90dvh] max-h-[92dvh] p-3.5 sm:p-5 rounded-[28px] relative text-left shadow-[0_24px_65px_rgba(0,0,0,0.92)] flex flex-col gap-3 overflow-hidden border-[2.5px] border-[#fbbf24]/85 bg-gradient-to-b from-[#1f1109] via-[#140a05] to-[#0b0503]">
            {/* CABEÇALHO DO SISTEMA COMPETITIVO */}
            <div className="shrink-0 flex items-center justify-between gap-2.5 flex-wrap pb-2.5 border-b border-amber-500/25">
              <div className="flex items-center gap-3">
                {(() => {
                  const curRankRaw = getRankTierByTrophies(rankingState.trophies);
                  const curRank = { ...curRankRaw, ...getLocalizedRank(curRankRaw, lang) };
                  const spr = rankEmblemSprites[curRank.index];
                  return (
                    <div
                      onClick={() => {
                        if (spr) {
                          sound.playClick();
                          setFullscreenImageModal({
                            url: spr,
                            title: `${tr('Patente')} ${curRank.index + 1}/20: ${curRank.name}`,
                            subtitle: `${curRank.subtitle} • 🛡️ ${rankingState.trophies} ${tr('Pts de Patente')}`,
                          });
                        }
                      }}
                      title={tr('Clique para ampliar o emblema em Tela Cheia')}
                      style={{
                        borderColor: curRank.borderColor,
                        boxShadow: `0 0 ${16 + curRank.index}px ${curRank.glowColor}`,
                      }}
                      className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-gradient-to-b from-[#3b1d0b] via-[#1a0b04] to-[#090401] border-2 outline outline-2 outline-black flex items-center justify-center overflow-hidden flex-shrink-0 cursor-zoom-in group"
                    >
                      {spr ? (
                        <img
                          src={spr}
                          alt={curRank.name}
                          className="w-full h-full object-contain scale-125 group-hover:scale-135 transition-transform drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
                        />
                      ) : (
                        <Shield className="w-8 h-8 text-[#fde047]" />
                      )}
                    </div>
                  );
                })()}
                <div>
                  <div className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-amber-400">
                    {tr('LIGA COMPETITIVA OFICIAL • TEMPORADA CARAMELO RUN')}
                  </div>
                  <h3 className="cartoon-title-gold-3d text-lg sm:text-2xl tracking-tight uppercase leading-tight">
                    {tr('RANKING & PATENTES')}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/60 flex items-center gap-1.5">
                  <span className="text-sm">🛡️</span>
                  <span className="font-mono font-black text-xs sm:text-sm text-[#fde047]">
                    {rankingState.trophies} PTS
                  </span>
                </div>
                <SteelCoinPill amount={`${userCoins.toLocaleString(intlLocale)} OssoCoins`} />
                <OctagonCloseButton onClick={() => setShowRankingModal(false)} />
              </div>
            </div>

            {/* BARRA DE PROGRESSO DA PATENTE ATUAL DO JOGADOR */}
            {(() => {
              const curRankRaw = getRankTierByTrophies(rankingState.trophies);
              const curRank = { ...curRankRaw, ...getLocalizedRank(curRankRaw, lang) };
              const prog = getRankProgressInfo(rankingState.trophies);
              const nextRank = prog.nextTier
                ? { ...prog.nextTier, ...getLocalizedRank(prog.nextTier, lang) }
                : null;
              const totalWins = rankingState.motoWins + rankingState.carameloWins;
              return (
                <div className="shrink-0 p-2.5 sm:p-3.5 rounded-2xl bg-gradient-to-r from-[#2b150a] via-[#1f0f07] to-[#2b150a] border border-amber-400/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-inner">
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-1 rounded-xl bg-black/50 border border-amber-400/50 text-center">
                      <div className="text-[9px] font-bold uppercase text-amber-200/80">{tr('PATENTE ATUAL')}</div>
                      <div
                        className="font-fun font-black text-sm sm:text-base uppercase"
                        style={{ color: curRank.primaryColor }}
                      >
                        {curRank.index + 1}/20 • {curRank.name}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-black text-white">
                        {curRank.subtitle}
                      </div>
                      <div className="text-[11px] font-bold text-amber-200/80">
                        {tr('Vitórias')}: <span className="text-emerald-400">{totalWins}</span> • {tr('Partidas')}:{' '}
                        <span className="text-amber-300">{rankingState.totalMatches}</span> • {tr('Pizzas')}:{' '}
                        <span className="text-yellow-300">{rankingState.totalPizzasDelivered}</span>
                      </div>
                    </div>
                  </div>

                  <div className="sm:w-72 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px] font-black uppercase text-amber-200">
                      <span>{tr('PROGRESSO DE PATENTE')}</span>
                      <span className="text-[#fde047]">
                        {nextRank
                          ? `${tr('FALTAM')} ${prog.trophiesNeededForNext} ${tr('PTS P/')} ${nextRank.name.toUpperCase()}`
                          : tr('PATENTE LENDÁRIA MÁXIMA!')}
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-black/75 border border-amber-400/50 overflow-hidden p-0.5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all duration-300"
                        style={{ width: `${Math.max(8, prog.progressPercent)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* ABAS PRINCIPAIS DO RANKING */}
            <div className="shrink-0 grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setRankingModalTab('patentes');
                }}
                className={`py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl font-black text-[10px] sm:text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-1 ${
                  rankingModalTab === 'patentes'
                    ? 'cartoon-btn-gold shadow-lg'
                    : 'bg-[#241208] text-amber-200/85 border border-amber-500/30 hover:border-amber-400'
                }`}
              >
                <span>🛡️ {tr('20 PATENTES')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setRankingModalTab('missoes');
                }}
                className={`py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl font-black text-[10px] sm:text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-1 relative ${
                  rankingModalTab === 'missoes'
                    ? 'cartoon-btn-green shadow-lg'
                    : 'bg-[#241208] text-amber-200/85 border border-amber-500/30 hover:border-amber-400'
                }`}
              >
                <span>🎯 {tr('DESAFIOS')}</span>
                {rankingState.missions.some((m: CompetitiveMission) => m.progress >= m.target && !m.claimed) && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-600 border border-white text-[9px] font-black text-white">
                    !
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setRankingModalTab('top');
                }}
                className={`py-2 px-1.5 sm:py-2.5 sm:px-3 rounded-xl font-black text-[10px] sm:text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-1 ${
                  rankingModalTab === 'top'
                    ? 'cartoon-btn-gold shadow-lg'
                    : 'bg-[#241208] text-amber-200/85 border border-amber-500/30 hover:border-amber-400'
                }`}
              >
                <span>👑 {tr('TOP JOGADORES')}</span>
              </button>
            </div>

            {/* CONTEÚDO DA ABA 1: TODAS AS 20 PATENTES COM EMBLEMAS HD PROGRESSIVOS */}
            {rankingModalTab === 'patentes' && (
              <div className="flex-1 min-h-0 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3 overflow-y-auto overflow-x-hidden overscroll-contain pr-1 content-start">
                {RANK_TIERS.map((tier) => {
                  const unlocked = rankingState.trophies >= tier.minTrophies;
                  const isCurrent = getRankTierByTrophies(rankingState.trophies).id === tier.id;
                  const spr = rankEmblemSprites[tier.index];
                  return (
                    <div
                      key={tier.id}
                      style={{
                        borderColor: isCurrent ? '#fde047' : unlocked ? tier.borderColor : 'rgba(245,158,11,0.32)',
                        boxShadow: isCurrent || unlocked ? `0 0 ${14 + tier.index}px ${tier.glowColor}` : undefined,
                      }}
                      className={`p-2.5 sm:p-3 rounded-2xl flex flex-col items-center text-center justify-between gap-2 border-2 transition-all relative ${
                        isCurrent
                          ? 'bg-gradient-to-b from-[#45230f] to-[#1f0f06] ring-2 ring-[#fde047]/70'
                          : unlocked
                          ? 'bg-gradient-to-b from-[#2b160a] to-[#160b05]'
                          : 'bg-gradient-to-b from-[#1f1008] to-[#110804] opacity-85'
                      }`}
                    >
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-[9px] font-mono font-black text-amber-200 z-20">
                        #{tier.index + 1}
                      </span>
                      {isCurrent && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 border border-emerald-200 text-[8.5px] font-black text-white uppercase z-20">
                          {tr('ATUAL')}
                        </span>
                      )}

                      {(() => {
                        const locTier = { ...tier, ...getLocalizedRank(tier, lang) };
                        return (
                          <>
                            <div
                              onClick={() => {
                                if (spr) {
                                  sound.playClick();
                                  setFullscreenImageModal({
                                    url: spr,
                                    title: `${tr('Patente')} ${locTier.index + 1}/20: ${locTier.name}`,
                                    subtitle: `${locTier.subtitle} • ${tr('Requisito')}: 🛡️ ${locTier.minTrophies}+ ${tr('Pts de Patente')}`,
                                  });
                                }
                              }}
                              title={tr('Clique no emblema para ver em Tela Cheia')}
                              style={{
                                borderColor: tier.borderColor,
                                boxShadow: `0 0 ${14 + tier.index}px ${tier.glowColor}`,
                              }}
                              className="group relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-b from-[#351a0a] via-[#170b04] to-[#080301] border-2 outline outline-2 outline-black flex items-center justify-center overflow-hidden p-1 cursor-zoom-in mt-1"
                            >
                              <div
                                className="absolute inset-0 pointer-events-none opacity-65"
                                style={{
                                  background: `radial-gradient(circle at 50% 40%, ${tier.glowColor} 0%, transparent 72%)`,
                                }}
                              />
                              {spr ? (
                                <img
                                  src={spr}
                                  alt={locTier.name}
                                  className="relative z-10 w-full h-full object-contain transition-transform duration-300 drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)] scale-100 group-hover:scale-110"
                                  draggable={false}
                                />
                              ) : (
                                <Shield className="relative z-10 w-10 h-10 text-amber-400" />
                              )}
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 border border-amber-400/50 text-[8px] font-black text-[#fde047] opacity-0 group-hover:opacity-100 transition-opacity">
                                🔍 {tr('ZOOM')}
                              </span>
                            </div>

                            <div>
                              <div
                                className="font-fun font-black text-xs sm:text-sm uppercase tracking-wide leading-tight"
                                style={{ color: tier.primaryColor }}
                              >
                                {locTier.name}
                              </div>
                              <div className="text-[9.5px] font-bold text-amber-100/75 mt-0.5 leading-snug">
                                {locTier.subtitle}
                              </div>
                            </div>

                            <div className="w-full py-1 px-2 rounded-xl bg-black/55 border border-amber-500/30 text-[10px] font-mono font-black text-[#fde047]">
                              🛡️ {tier.minTrophies.toLocaleString(intlLocale)}+ PTS
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}

            {/* CONTEÚDO DA ABA 2: MISSÕES COMPETITIVAS (DIÁRIAS, SEMANAIS E TEMPORADA — MOTOBOY & CARAMELO) */}
            {rankingModalTab === 'missoes' && (
              <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
                <div className="shrink-0 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'all', label: tr('Todos os Desafios') },
                        { id: 'moto', label: `🏍️ ${tr('Modo Motoboy')}` },
                        { id: 'caramelo', label: `🐕 ${tr('Modo Caramelo')}` },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setRankingMissionModeFilter(f.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase cursor-pointer transition-all ${
                          rankingMissionModeFilter === f.id
                            ? 'cartoon-btn-gold'
                            : 'bg-[#221108] text-amber-200/80 border border-amber-500/30'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-bold text-amber-200/85">
                    {tr('Curva progressiva: Inicial → Intermediário → Avançado → Extremo!')}
                  </span>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-2.5 overflow-y-auto overflow-x-hidden overscroll-contain pr-1 content-start">
                  {rankingState.missions
                    .filter((m: CompetitiveMission) =>
                      rankingMissionModeFilter === 'all' ? true : m.mode === rankingMissionModeFilter
                    )
                    .map((missionRaw: CompetitiveMission) => {
                      const mission = { ...missionRaw, ...getLocalizedMission(missionRaw, lang) };
                      const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
                      const isDone = mission.progress >= mission.target;
                      const missionEmoji =
                        mission.mode === 'moto'
                          ? mission.metric.includes('pizza')
                            ? '🍕'
                            : mission.metric.includes('cash')
                            ? '💵'
                            : '🏍️'
                          : mission.metric.includes('bone')
                          ? '🦴'
                          : mission.metric.includes('bite')
                          ? '🦷'
                          : '🐕';
                      const stageId =
                        mission.challengeStage ??
                        getChallengeStageForRank(getRankTierByTrophies(rankingState.trophies).index).id;
                      const stageLabel = getChallengeStageLabel(stageId, lang);
                      const stageBadge =
                        stageId === 'extreme'
                          ? { label: stageLabel, cls: 'bg-rose-950/75 border-rose-400/60 text-rose-300' }
                          : stageId === 'advanced'
                          ? { label: stageLabel, cls: 'bg-purple-950/75 border-purple-400/55 text-purple-300' }
                          : stageId === 'intermediate'
                          ? { label: stageLabel, cls: 'bg-amber-950/75 border-amber-400/50 text-amber-300' }
                          : { label: stageLabel, cls: 'bg-sky-950/75 border-sky-400/50 text-sky-300' };
                      return (
                        <div
                          key={mission.id}
                          className={`p-3 rounded-2xl border-2 flex flex-col justify-between gap-2 min-w-0 ${
                            mission.claimed
                              ? 'bg-[#140b06]/70 border-emerald-700/40 opacity-75'
                              : isDone
                              ? 'bg-gradient-to-b from-[#1e3a1e] to-[#112211] border-emerald-400 shadow-[0_0_18px_rgba(74,222,128,0.25)]'
                              : 'bg-[#1c0f08] border-amber-500/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <span className="text-2xl shrink-0">{missionEmoji}</span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="px-2 py-0.5 rounded bg-black/60 border border-amber-400/40 text-[9px] font-black uppercase text-amber-300">
                                    {mission.frequency === 'daily'
                                      ? tr('DIÁRIA')
                                      : mission.frequency === 'weekly'
                                      ? tr('SEMANAL')
                                      : tr('TEMPORADA')}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-black/60 border border-white/15 text-[9px] font-black uppercase text-white">
                                    {mission.mode === 'moto' ? `🏍️ ${tr('MOTOBOY')}` : `🐕 ${tr('CARAMELO')}`}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded border text-[9px] font-black uppercase ${stageBadge.cls}`}>
                                    {stageBadge.label}
                                  </span>
                                </div>
                                <h4 className="text-xs sm:text-sm font-black text-white uppercase mt-1">
                                  {mission.title}
                                </h4>
                                <p className="text-[11px] font-bold text-amber-100/80">
                                  {mission.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 flex-shrink-0">
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-xs font-mono font-black text-emerald-300 flex items-center gap-1 shadow-sm">
                                🦴 +{mission.cashReward.toLocaleString(intlLocale)} OssoCoins
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex-1">
                              <div className="flex items-center justify-between text-[10px] font-mono font-black text-amber-200 mb-1">
                                <span>
                                  {mission.progress}/{mission.target}
                                </span>
                                <span>{pct}%</span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-black/75 border border-amber-500/35 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>

                            {mission.claimed ? (
                              <span className="px-3 py-1.5 rounded-xl bg-emerald-900/60 border border-emerald-400/50 text-[10px] font-black text-emerald-200 uppercase">
                                ✓ {tr('RESGATADO')}
                              </span>
                            ) : isDone ? (
                              <button
                                type="button"
                                onClick={() => {
                                  sound.playClick();
                                  const res = claimCompetitiveMission(rankingState, mission.id);
                                  setRankingState(res.nextState);
                                  if (res.cashEarned > 0) {
                                    const cu = storage.getCurrentUser();
                                    if (cu) storage.adjustUserCoins(cu.id, res.cashEarned);
                                    setUserCoins((c) => c + res.cashEarned);
                                  }
                                  confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
                                  showQuickToast(
                                    `🦴 ${tr('Missão resgatada!')} +${res.cashEarned.toLocaleString(intlLocale)} OssoCoins!`
                                  );
                                }}
                                className="px-3.5 py-2 rounded-xl cartoon-btn-green text-[10px] sm:text-xs font-black uppercase tracking-wider cursor-pointer animate-bounce shadow-lg"
                              >
                                {tr('RESGATAR!')}
                              </button>
                            ) : (
                              <span className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-stone-700 text-[10px] font-black text-stone-400 uppercase">
                                EM CURSO
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* CONTEÚDO DA ABA 3: PÓDIO TOP 3 (OURO, PRATA E BRONZE) + TABELA DE CLASSIFICAÇÃO */}
            {rankingModalTab === 'top' &&
              (() => {
                const board = buildCompetitiveLeaderboard(
                  rankingState,
                  currentUser?.nickname || tr('Você'),
                  equippedMotoboyId,
                  selectedProfilePhoto || currentUser?.profilePhotoUrl
                );
                const top3 = board.slice(0, 3);
                return (
                  <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-y-auto overflow-x-hidden overscroll-contain pr-1">
                    {/* PÓDIO DESTACADO: 1º OURO, 2º PRATA E 3º BRONZE */}
                    <div className="shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {top3.map((entry, idx) => {
                        const rankPos = idx + 1;
                        const tier = { ...entry.rankTier, ...getLocalizedRank(entry.rankTier, lang) };
                        const spr = rankEmblemSprites[tier.index];
                        const avatarImg =
                          entry.profilePhotoUrl ||
                          getDefaultProfilePhotoForSeed(entry.name);
                        const medalInfo =
                          rankPos === 1
                            ? {
                                badge: `🥇 ${tr('1º LUGAR • OURO')}`,
                                border: 'border-[#fde047] bg-gradient-to-b from-[#4d3208] to-[#1f1204]',
                              }
                            : rankPos === 2
                            ? {
                                badge: `🥈 ${tr('2º LUGAR • PRATA')}`,
                                border: 'border-slate-300 bg-gradient-to-b from-slate-800 to-stone-950',
                              }
                            : {
                                badge: `🥉 ${tr('3º LUGAR • BRONZE')}`,
                                border: 'border-amber-600 bg-gradient-to-b from-[#3b1d0e] to-stone-950',
                              };
                        return (
                          <div
                            key={entry.id}
                            className={`p-3 rounded-2xl border-2 ${medalInfo.border} flex flex-col items-center text-center gap-1.5 shadow-lg`}
                          >
                            <span className="px-2.5 py-0.5 rounded-full bg-black/65 border border-white/20 text-[9.5px] font-black text-[#fde047] uppercase">
                              {medalInfo.badge}
                            </span>

                            <div className="flex items-center justify-center gap-2 mt-1">
                              <img
                                src={avatarImg}
                                alt={entry.name}
                                className="w-12 h-12 rounded-full object-cover border-2 border-[#fde047] bg-stone-900 shadow"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src =
                                    getDefaultProfilePhotoForSeed(entry.name);
                                }}
                              />
                              <div className="flex flex-col items-start gap-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 border border-[#fbbf24]/65 text-[11px] font-mono font-black text-[#fde047] shadow">
                                  🛡️ {entry.trophies}
                                </span>
                                {spr && (
                                  <img
                                    src={spr}
                                    alt={tier.name}
                                    className="w-7 h-7 object-contain drop-shadow"
                                  />
                                )}
                              </div>
                            </div>

                            <div className="text-xs sm:text-sm font-black text-white truncate max-w-full">
                              {entry.name} {entry.isCurrentPlayer ? `(${tr('VOCÊ')})` : ''}
                            </div>

                            <div className="flex items-center gap-2 text-[11px] font-mono font-black text-emerald-300">
                              <span>{entry.wins} {tr('VITÓRIAS')}</span>
                              <span className="text-amber-300/70">•</span>
                              <span style={{ color: tier.primaryColor }}>{tier.name}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* TABELA COMPLETA DE CLASSIFICAÇÃO COMPETITIVA */}
                    <div className="rounded-2xl border border-amber-500/35 bg-[#140a05] overflow-hidden shrink-0">
                      {board.map((entry, idx) => {
                        const rankPos = idx + 1;
                        const tier = { ...entry.rankTier, ...getLocalizedRank(entry.rankTier, lang) };
                        const spr = rankEmblemSprites[tier.index];
                        const avatarImg =
                          entry.profilePhotoUrl ||
                          getDefaultProfilePhotoForSeed(entry.name);
                        return (
                          <div
                            key={entry.id}
                            className={`px-3.5 py-2 flex items-center justify-between gap-2 border-b border-amber-500/15 text-xs ${
                              entry.isCurrentPlayer
                                ? 'bg-amber-500/20 font-black text-[#fde047]'
                                : 'text-amber-100/90'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 font-mono font-black text-amber-300 flex-shrink-0">
                                #{rankPos}
                              </span>
                              <img
                                src={avatarImg}
                                alt={entry.name}
                                className="w-8 h-8 rounded-full object-cover border border-amber-300 bg-stone-900 flex-shrink-0"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src =
                                    getDefaultProfilePhotoForSeed(entry.name);
                                }}
                              />
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/60 border border-[#fbbf24]/50 text-[10px] font-mono font-black text-[#fde047] flex-shrink-0">
                                🛡️ {entry.trophies}
                              </span>
                              {spr && (
                                <img src={spr} alt={tier.name} className="w-6 h-6 object-contain flex-shrink-0" />
                              )}
                              <span className="truncate font-bold">
                                {entry.name} {entry.isCurrentPlayer ? `⭐ (${tr('VOCÊ')})` : ''}
                              </span>
                              <span
                                className="hidden sm:inline-block px-2 py-0.5 rounded bg-black/50 text-[9.5px] font-black uppercase flex-shrink-0"
                                style={{ color: tier.primaryColor }}
                              >
                                {tier.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 font-mono font-black flex-shrink-0">
                              <span className="text-emerald-300">{entry.wins} {tr('Vitórias')}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
          </div>
        </div>
      )}

      {/* =========================================================================
          8. ITEM 12: PAINEL DE RECORDES E VITÓRIAS REESTRUTURADO (MAIS LIMPO + CLIQUE NA IMAGEM EXIBE ÍCONES DE COMPARTILHAMENTO ABAIXO DELA)
          ========================================================================= */}
      {phase === 'gameover' && finalSummary && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-start px-2 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto overflow-x-hidden overscroll-contain">
          {showSeLascouTransition ? (
            /* ETAPA 1: TRANSIÇÃO CINEMÁTICA DE IMPACTO ("SE LASCOU!" OU "MISSÃO CONCLUÍDA!") */
            <button
              type="button"
              onClick={() => {
                if (seLascouTimerRef.current !== null) {
                  window.clearTimeout(seLascouTimerRef.current);
                  seLascouTimerRef.current = null;
                }
                setShowSeLascouTransition(false);
              }}
              className="relative w-full flex-1 min-h-full my-auto flex flex-col items-center justify-center text-center cursor-pointer select-none px-4"
              aria-label={tr('Avançar para Painel de Resultados')}
            >
              {/* Halo Radial Explosivo ou Dourado/Esmeralda Cartoon */}
              <div
                className={`absolute w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full blur-2xl pointer-events-none animate-pulse ${
                  isRunVictory
                    ? 'bg-gradient-to-tr from-emerald-500/45 via-amber-400/40 to-yellow-300/30'
                    : 'bg-gradient-to-tr from-red-600/45 via-orange-500/35 to-yellow-400/20'
                }`}
              />

              <div
                style={{ animation: 'seLascouSlam 0.58s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
                className="relative flex flex-col items-center gap-3"
              >
                <div
                  className={`px-4 py-1 rounded-full border-[3px] border-[#1f0901] shadow-[0_5px_0_#1f0901] text-xs sm:text-sm font-black uppercase tracking-widest ${
                    isRunVictory
                      ? 'bg-emerald-600 text-yellow-200'
                      : 'bg-red-600 text-yellow-200'
                  }`}
                >
                  {isMissionCompletedVictory
                    ? tr('🍕 TODAS AS PIZZAS ENTREGUES — FUGA CONCLUÍDA!')
                    : isRunVictory
                    ? tr('🏆 VITÓRIA DO CARAMELO!')
                    : tr('💥 FIM DE CORRIDA!')}
                </div>

                <h2
                  className={`font-fun font-black text-5xl sm:text-7xl md:text-8xl uppercase tracking-tight leading-none ${
                    isRunVictory ? 'text-[#86efac]' : 'text-[#fde047]'
                  }`}
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '9px #1f0901',
                    textShadow: isRunVictory
                      ? '0 8px 0 #064e3b, 0 14px 28px rgba(0,0,0,0.9)'
                      : '0 8px 0 #7f1d1d, 0 14px 28px rgba(0,0,0,0.9)',
                  }}
                >
                  {isMissionCompletedVictory
                    ? tr('ESCAPOU!')
                    : isRunVictory
                    ? tr('CAPTURADO!')
                    : playMode === 'caramelo'
                    ? tr('SE LASCOU! O MOTOBOY FUGIU!')
                    : tr('SE LASCOU!')}
                </h2>

                {gameOverReason && (
                  <div className="cartoon-wood-plank px-4 py-1.5 rounded-xl border-2 border-amber-400/80 text-[11px] sm:text-xs font-black text-amber-100 uppercase tracking-wider shadow-xl">
                    {localizeCrashOrEndReason(gameOverReason, lang)}
                  </div>
                )}

                <div className="w-48 sm:w-64 h-2 rounded-full bg-stone-950/90 border border-amber-400/50 overflow-hidden mt-2">
                  <div
                    className={`h-full w-full origin-left will-change-transform rounded-full ${
                      isRunVictory
                        ? 'bg-gradient-to-r from-emerald-400 via-yellow-400 to-amber-500'
                        : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                    }`}
                    style={{ animation: 'seLascouSweep 1.7s linear forwards' }}
                  />
                </div>
              </div>
            </button>
          ) : isHardcoreFinaleVictory && gameOverPanelTab === 'vitorias' ? (
            <HardcoreVictoryScreen
              finalSummary={finalSummary}
              earnedTotalCoins={earnedRunMoney.total}
              starSummary={lastRunStarSummary}
              heroImageUrl={gameOverImage}
              onZoomImage={(url) => {
                sound.playClick();
                setFullscreenImageModal({
                  url,
                  title: tr('🔥 O INFERNO FOI SELADO!'),
                  subtitle: `${Math.floor(finalSummary.score).toLocaleString(intlLocale)} ${tr('PTS')} • ${finalSummary.soulsSaved ?? finalSummary.pizzasDelivered ?? 80} ${tr('Almas Salvas')}`,
                });
              }}
              onShareWhatsApp={handleWhatsAppShare}
              onShareInstagram={handleInstagramShare}
              onDownloadImage={handleDownloadImage}
              onNativeShare={handleNativeShare}
              onViewRecords={() => {
                sound.playClick();
                setGameOverPanelTab('records');
              }}
              onRestart={restartRun}
              onOpenRanking={() => {
                sound.playClick();
                setShowRankingModal(true);
              }}
              onOpenGarage={() => {
                exitPostGameAudioWithFade();
                forceMenuCarameloDefault();
                setGameState('IDLE');
                setPhase('title');
                setGarageModalScope('garage');
                setSelectedGarageMotoId(equippedMotoId);
                setGarageSection('motos');
                setShowSkinsModal(true);
              }}
              onGoMenu={() => {
                exitPostGameAudioWithFade();
                forceMenuCarameloDefault();
                setGameState('IDLE');
                setPhase('title');
              }}
              formatDuration={formatMatchDuration}
            />
          ) : (
            /* ETAPA 2: FOTO ISOLADA EM CIMA COM MOLDURA + ÍCONES DE COMPARTILHAR LOGO ABAIXO | PAINEL ORGANIZADO EMBAIXO */
            <div
              style={{ animation: 'recordsRiseIn 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
              className="max-w-xl w-full my-auto flex flex-col items-center gap-2.5"
            >
              <ShareablePhotoHero
                imageUrl={gameOverImage}
                alt={tr('Foto da Partida')}
                theme={
                  active3DMapId === 'inferno' || difficulty === 'extreme'
                    ? 'inferno'
                    : gameOverPanelTab === 'records'
                      ? 'records'
                      : isRunVictory
                        ? 'victory'
                        : 'defeat'
                }
                badgeText={
                  active3DMapId === 'inferno' || difficulty === 'extreme'
                    ? tr('🔥 MODO HARDCORE • COMPARTILHAR')
                    : gameOverPanelTab === 'records'
                      ? tr('🏆 RECORDES • COMPARTILHAR')
                      : isRunVictory
                        ? tr('🏆 VITÓRIA • COMPARTILHAR')
                        : tr('📸 RESULTADO • COMPARTILHAR')
                }
                onZoomImage={(url) => {
                  sound.playClick();
                  setFullscreenImageModal({
                    url,
                    title: gameOverPanelTab === 'records' ? tr('🏆 Tela de Records') : isRunVictory ? tr('🏆 Painel de Vitória') : tr('💥 Painel de Derrota'),
                    subtitle: `${Math.floor(finalSummary.score).toLocaleString(intlLocale)} ${tr('PTS')} • ${Math.floor(finalSummary.distance)}m • ${Math.round(finalSummary.speed)} km/h`,
                  });
                }}
                onShareWhatsApp={handleWhatsAppShare}
                onShareInstagram={handleInstagramShare}
                onDownloadImage={handleDownloadImage}
                onNativeShare={handleNativeShare}
              />

            <div
              className={`w-full p-3 sm:p-4 rounded-[26px] bg-gradient-to-b from-[#1f1008]/95 via-[#150b05]/95 to-[#0c0603]/98 border-[2.5px] relative shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex flex-col gap-2.5 ${
                !isRunVictory && gameOverPanelTab === 'vitorias'
                  ? 'border-rose-500/85'
                  : 'border-[#fbbf24]/85'
              }`}
            >
              {/* Cabeçalho Limpo e Moderno com Título de Vitória, Derrota ou Records */}
              <div
                className={`px-3.5 py-2 rounded-2xl border flex items-center justify-between gap-2 flex-wrap relative ${
                  gameOverPanelTab === 'records'
                    ? 'bg-gradient-to-r from-[#2e170b] via-[#3d1f0f] to-[#261208] border-[#fde047]/45'
                    : isRunVictory
                    ? 'bg-gradient-to-r from-[#064e3b] via-[#047857] to-[#064e3b] border-emerald-300/60'
                    : 'bg-gradient-to-r from-[#450a0a] via-[#7f1d1d] to-[#450a0a] border-rose-400/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-[#fde047] drop-shadow" />
                  <h3 className="cartoon-title-gold-3d text-base sm:text-xl uppercase tracking-wide leading-none">
                    {gameOverPanelTab === 'records'
                      ? tr('TELA DE RECORDS')
                      : isRunVictory
                      ? playMode === 'caramelo'
                        ? tr('VITÓRIA DO CARAMELO')
                        : tr('PAINEL DE VITÓRIA')
                      : playMode === 'caramelo'
                      ? tr('DERROTA DO CARAMELO')
                      : tr('PAINEL DE DERROTA')}
                  </h3>
                </div>

                {isMissionCompletedVictory ? (
                  <span
                    style={{ animation: 'recordBadgePulse 1.8s ease-in-out infinite' }}
                    className="px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 border-2 border-emerald-200 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    {tr('🍕 MISSÃO CONCLUÍDA!')}
                  </span>
                ) : isRunVictory ? (
                  <span
                    style={{ animation: 'recordBadgePulse 1.8s ease-in-out infinite' }}
                    className="px-3 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 border-2 border-emerald-200 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    {tr('🏆 MOTOBOY CAPTURADO!')}
                  </span>
                ) : finalSummary.score >= finalSummary.bestScore && finalSummary.score > 0 ? (
                  <span
                    style={{ animation: 'recordBadgePulse 1.8s ease-in-out infinite' }}
                    className="cartoon-gold-ribbon px-3 py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider shadow-md"
                  >
                    {tr('⭐ NOVO RECORDE!')}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-red-950/90 border border-rose-300/60 text-[10px] font-black text-rose-100 uppercase tracking-wider">
                    {playMode === 'caramelo' ? tr('🐕 CARAMELO CAIU!') : tr('💥 FIM DE PARTIDA')}
                  </span>
                )}
              </div>

              {gameOverPanelTab === 'vitorias' ? (
                /* PASSO 1: PAINEL DE VITÓRIA OU DERROTA — VISUAL CARTOON LIMPO COM INFORMAÇÕES ORGANIZADAS */
                <div className="flex flex-col gap-2.5">
                  <div
                    className={`relative rounded-2xl border-[2.5px] p-3 sm:p-3.5 flex flex-col gap-2.5 shadow-[0_5px_0_#09090b] ${
                      isRunVictory
                        ? 'border-emerald-400/80 bg-gradient-to-b from-[#064e3b] via-[#072e24] to-[#0b0704]'
                        : 'border-rose-500/85 bg-gradient-to-b from-[#450a0a] via-[#260707] to-[#0b0704]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center text-xl shadow-[0_3px_0_#09090b] flex-shrink-0 ${
                            isRunVictory
                              ? 'bg-emerald-500/20 border-emerald-300'
                              : 'bg-rose-500/20 border-rose-300'
                          }`}
                        >
                          {isRunVictory ? '🏆' : playMode === 'caramelo' ? '🐕' : '💥'}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                            {tr(difficulty === 'easy' ? 'Fácil' : difficulty === 'medium' ? 'Médio' : difficulty === 'hard' ? 'Difícil' : difficulty === 'extreme' ? 'Hardcore' : 'Infinito').toUpperCase()} • {playMode === 'caramelo' ? tr('MODO CARAMELO') : tr('MODO MOTOBOY')}
                          </div>
                          <div className="font-fun font-black text-base sm:text-lg text-white truncate cartoon-text-outline leading-tight">
                            {playMode === 'caramelo'
                              ? getLocalizedCaramelo(equippedCarameloSpec, lang).name
                              : `${equippedSpec.name} • ${getLocalizedMotoboy(selectedMotoboySpec, lang).name}`}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 ml-auto">
                        <span className="px-2.5 py-1 rounded-xl bg-[#09090b] border border-amber-400/70 text-xs font-mono font-black text-[#fde047]">
                          {Math.round(finalSummary.speed)} km/h
                        </span>
                      </div>
                    </div>

                    {gameOverReason && (
                      <div className="px-3 py-1.5 rounded-xl bg-[#09090b]/85 border border-white/15 text-xs font-bold text-amber-100 text-center">
                        {localizeCrashOrEndReason(gameOverReason, lang)}
                      </div>
                    )}
                  </div>

                  {/* PAINEL ANIMADO DE 10 ESTRELAS AMARELAS GANHAS NA PARTIDA */}
                  {lastRunStarSummary && (
                    <div className="rounded-2xl border-[2.5px] border-[#fbbf24]/85 bg-gradient-to-b from-[#2b1508] via-[#1b0d05] to-[#0d0602] px-3 py-2.5 shadow-[0_5px_0_#09090b] flex flex-col items-center gap-2">
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-[10px] sm:text-xs font-fun font-black uppercase tracking-wider text-amber-200">
                          {tr('⭐ ESTRELAS CONQUISTADAS')}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#facc15] text-[#1f0901] border-2 border-[#09090b] font-mono font-black text-xs shadow">
                          {lastRunStarSummary.stars}/10
                        </span>
                      </div>

                      <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap py-1.5">
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <CartoonYellowStarSvg
                            key={idx}
                            active={idx < lastRunStarSummary.stars}
                            animateIndex={idx}
                            className="w-9 h-9 sm:w-11 sm:h-11 transition-transform hover:scale-110"
                          />
                        ))}
                      </div>

                      <div className="w-full flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold">
                        {lastRunStarSummary.playMode === 'caramelo' ? (
                          <>
                            <span className="px-2 py-0.5 rounded-lg bg-[#09090b]/80 border border-amber-400/40 text-amber-200">
                              🦷 {tr('Mordidas')}: {lastRunStarSummary.bitesLanded}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg bg-[#09090b]/80 border ${
                                lastRunStarSummary.hitsTaken > 0
                                  ? 'border-rose-400/60 text-rose-300'
                                  : 'border-emerald-400/50 text-emerald-300'
                              }`}
                            >
                              💥 {tr('Batidas')}: {lastRunStarSummary.hitsTaken}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#09090b]/80 border border-sky-400/40 text-sky-200">
                              📏 {lastRunStarSummary.distanceMeters}m
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#09090b]/80 border border-cyan-400/50 text-cyan-200">
                              ⏱️ {tr('Tempo')}: {formatMatchDuration(finalSummary?.matchDurationSec)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span
                              className={`px-2 py-0.5 rounded-lg bg-[#09090b]/80 border ${
                                lastRunStarSummary.pizzaGoal > 0 &&
                                lastRunStarSummary.pizzaDone < lastRunStarSummary.pizzaGoal
                                  ? 'border-rose-400/60 text-rose-300'
                                  : 'border-emerald-400/50 text-emerald-300'
                              }`}
                            >
                              🍕 {tr('Entregas')}: {lastRunStarSummary.pizzaDone}/
                              {lastRunStarSummary.pizzaGoal > 0 ? lastRunStarSummary.pizzaGoal : '∞'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg bg-[#09090b]/80 border ${
                                lastRunStarSummary.hitsTaken > 0
                                  ? 'border-rose-400/60 text-rose-300'
                                  : 'border-emerald-400/50 text-emerald-300'
                              }`}
                            >
                              💥 {tr('Batidas')}: {lastRunStarSummary.hitsTaken}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg bg-[#09090b]/80 border ${
                                lastRunStarSummary.dogBitesTaken > 0
                                  ? 'border-rose-400/60 text-rose-300'
                                  : 'border-emerald-400/50 text-emerald-300'
                              }`}
                            >
                              🐕 {tr('Mordidas')}: {lastRunStarSummary.dogBitesTaken}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#09090b]/80 border border-cyan-400/50 text-cyan-200">
                              ⏱️ {tr('Tempo')}: {formatMatchDuration(finalSummary?.matchDurationSec)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Indicadores do Modo (Caramelo ou Moto) com Tempo Final */}
                  {playMode === 'caramelo' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('MOEDAS NA CORRIDA')}
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-[#fef08a] font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {finalSummary.coins ?? 0} 🪙
                        </span>
                      </div>

                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('MORDIDAS DADAS')}
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-[#86efac] font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {Math.max(
                            0,
                            (finalSummary.targetMotoboyMaxHp ?? 10) -
                              (finalSummary.targetMotoboyHp ?? 10),
                          )}
                          /{finalSummary.targetMotoboyMaxHp ?? 10} 🦷
                        </span>
                      </div>

                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('VITÓRIAS CARAMELO')}
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-emerald-300 font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {rankingState.carameloWins} 🏆
                        </span>
                      </div>

                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('TEMPO FINAL')}
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-cyan-300 font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {formatMatchDuration(finalSummary?.matchDurationSec)} ⏱️
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9.5px] font-black uppercase text-amber-100/90 tracking-wider">
                          {difficulty === 'infinite' ? tr('DISTÂNCIA PERCORRIDA') : tr('PIZZAS ENTREGUES')}
                        </span>
                        <span className="text-lg sm:text-2xl font-black text-[#86efac] font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {difficulty === 'infinite'
                            ? `${Math.floor(finalSummary.distance ?? 0)} m`
                            : `${finalSummary.pizzasDelivered ?? 0}/${finalSummary.pizzaMissionGoal ?? 20} 🍕`}
                        </span>
                      </div>

                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9.5px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('TEMPO FINAL')}
                        </span>
                        <span className="text-lg sm:text-2xl font-black text-cyan-300 font-mono leading-tight mt-0.5 cartoon-text-outline">
                          {formatMatchDuration(finalSummary?.matchDurationSec)} ⏱️
                        </span>
                      </div>

                      <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                        <span className="text-[9.5px] font-black uppercase text-amber-100/90 tracking-wider">
                          {tr('OSSOCOINS DA PARTIDA')}
                        </span>
                        <span className="text-lg sm:text-2xl font-black text-[#4ade80] font-mono leading-tight mt-0.5 cartoon-text-outline">
                          +{earnedRunMoney.total.toLocaleString(intlLocale)} 🦴
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Botão PRÓXIMO -> Abre a Tela de Records */}
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setGameOverPanelTab('records');
                    }}
                    className="cartoon-btn-gold w-full py-3.5 px-5 rounded-2xl font-fun font-black text-sm sm:text-base uppercase tracking-wider shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95 transition-all"
                  >
                    <span>{tr('PRÓXIMO: VER TELA DE RECORDS')}</span>
                    <ChevronRight className="w-5 h-5 stroke-[3]" />
                  </button>
                </div>
              ) : (
                /* PASSO 2: TELA DE RECORDS — VISUAL CARTOON LIMPO E ORGANIZADO */
                <div className="flex flex-col gap-2.5">
                  <div className="relative rounded-2xl border-[2.5px] border-[#fbbf24]/80 bg-gradient-to-r from-[#241007] via-[#170904] to-[#241007] p-3 sm:p-3.5 flex items-center justify-between gap-2.5 flex-wrap shadow-[0_5px_0_#09090b]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-amber-400/20 border-2 border-[#fde047] flex items-center justify-center text-xl shadow-[0_3px_0_#09090b] flex-shrink-0">
                        ⚡
                      </span>
                      <div className="min-w-0 text-left">
                        <div className="text-[10px] font-black uppercase tracking-widest text-[#fbbf24]">
                          {tr('DESEMPENHO DA PARTIDA')}
                        </div>
                        <div className="font-fun font-black text-base sm:text-lg text-white truncate cartoon-text-outline leading-tight">
                          {playMode === 'caramelo'
                            ? getLocalizedCaramelo(equippedCarameloSpec, lang).name
                            : `${equippedSpec.name} • ${getLocalizedMotoboy(selectedMotoboySpec, lang).name}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <span className="px-2.5 py-1 rounded-xl bg-[#09090b] border border-amber-400/70 text-xs font-mono font-black text-[#fde047]">
                        {Math.round(finalSummary.speed)} km/h
                      </span>
                    </div>
                  </div>

                  {/* 3 Cards Grandes e Limpos de Destaque: PONTOS • MELHOR RECORDE • DISTÂNCIA */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                      <span className="text-[9.5px] font-black uppercase text-amber-100/90 tracking-wider">
                        {tr('PONTOS')}
                      </span>
                      <span className="text-xl sm:text-2xl font-black text-[#fef08a] font-mono leading-tight mt-0.5 cartoon-text-outline">
                        {Math.floor(finalSummary.score)}
                      </span>
                    </div>

                    <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center border border-[#fde047]/45">
                      <span className="text-[9.5px] font-black uppercase text-[#fde047] tracking-wider">
                        {tr('MELHOR RECORDE')}
                      </span>
                      <span className="text-xl sm:text-2xl font-black text-[#fde047] font-mono leading-tight mt-0.5 cartoon-text-outline">
                        {Math.max(Math.floor(finalSummary.score), Math.floor(finalSummary.bestScore))}
                      </span>
                    </div>

                    <div className="cartoon-wood-plank p-2.5 rounded-2xl flex flex-col items-center justify-center text-center">
                      <span className="text-[9.5px] font-black uppercase text-amber-100/90 tracking-wider">
                        {tr('DISTÂNCIA')}
                      </span>
                      <span className="text-xl sm:text-2xl font-black text-cyan-300 font-mono leading-tight mt-0.5 cartoon-text-outline">
                        {Math.floor(finalSummary.distance)}m
                      </span>
                    </div>
                  </div>

                  {/* Resumo Limpo de OssoCoins Ganhas na Partida */}
                  <div className="cartoon-wood-plank px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-xs font-black uppercase text-amber-100 tracking-wide">
                        {tr('🦴 RECOMPENSA DA PARTIDA')}
                      </span>
                      {!isRunVictory && (
                        <span className="text-[9.5px] font-black uppercase text-[#f87171] tracking-wider">
                          {tr('💀 DERROTA: -50% DAS OSSOCOINS COLETADAS')}
                        </span>
                      )}
                    </div>
                    <span className="cartoon-title-gold-3d text-lg sm:text-xl font-mono">
                      +{earnedRunMoney.total.toLocaleString(intlLocale)} OssoCoins
                    </span>
                  </div>

                  {/* Botões de Ação na Tela de Records */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setGameOverPanelTab('vitorias');
                      }}
                      className="cartoon-btn-wood py-3 px-3.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>{tr('VOLTAR')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={restartRun}
                      className="cartoon-btn-green flex-1 py-3 px-5 rounded-2xl font-black text-sm sm:text-base uppercase tracking-wider shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95 transition-all relative"
                    >
                      <RotateCcw className="w-5 h-5 stroke-[3]" />
                      <span>{tr('JOGAR NOVAMENTE')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Navegação Rápida Inferior Limpa: Ranking • Garagem • Menu */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowRankingModal(true);
                  }}
                  className="cartoon-btn-gold py-2 px-2 rounded-xl font-black text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>{tr('RANKING')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    exitPostGameAudioWithFade();
                    forceMenuCarameloDefault();
                    setGameState('IDLE');
                    setPhase('title');
                    setGarageModalScope('garage');
                    setSelectedGarageMotoId(equippedMotoId);
                    setGarageSection('motos');
                    setShowSkinsModal(true);
                  }}
                  className="cartoon-btn-blue py-2 px-2 rounded-xl font-black text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>{tr('GARAGEM')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    exitPostGameAudioWithFade();
                    forceMenuCarameloDefault();
                    setGameState('IDLE');
                    setPhase('title');
                  }}
                  className="cartoon-btn-wood py-2 px-2 rounded-xl font-black text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Home className="w-4 h-4 text-[#fde047] shrink-0" />
                  <span>{tr('MENU')}</span>
                </button>
              </div>

              {shareToast && (
                <div className="cartoon-wood-inset px-3 py-1 rounded-xl text-center text-[11px] font-black text-[#fde047] border border-amber-400/50 animate-fade-in">
                  {shareToast}
                </div>
              )}
            </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          8. MODAL DE VISUALIZAÇÃO DE IMAGEM EM TELA CHEIA (HD + ENQUADRAMENTO LIMPO)
          ========================================================================= */}
      {fullscreenImageModal && (
        <div
          onClick={() => {
            fullscreenReqIdRef.current++;
            setFullscreenImageModal(null);
          }}
          className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-2.5 sm:p-5 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full ${
              fullscreenImageModal.wideAspect ? 'max-w-3xl' : 'max-w-xl'
            } rounded-[26px] cartoon-wood-board border-[3px] border-[#fbbf24] p-3 sm:p-4 shadow-[0_28px_80px_rgba(0,0,0,0.95)] flex flex-col items-center gap-3`}
          >
            <SteelCornerBrackets size="md" />

            <div className="w-full flex items-center justify-between gap-3 border-b border-amber-500/30 pb-2">
              <div className="text-left min-w-0">
                {fullscreenImageModal.title && (
                  <h4 className="font-fun font-black text-sm sm:text-xl text-[#fde047] uppercase leading-tight truncate cartoon-text-outline">
                    {fullscreenImageModal.title}
                  </h4>
                )}
                {fullscreenImageModal.subtitle && (
                  <p className="text-[11px] sm:text-xs font-bold text-amber-200/90 mt-0.5 truncate">
                    {fullscreenImageModal.subtitle}
                  </p>
                )}
              </div>
              <OctagonCloseButton
                onClick={() => {
                  fullscreenReqIdRef.current++;
                  setFullscreenImageModal(null);
                }}
              />
            </div>

            <div className="relative w-full max-h-[72vh] rounded-2xl bg-[radial-gradient(circle_at_center,#2d180c_0%,#140905_65%,#0a0402_100%)] border-2 border-[#fbbf24]/65 flex items-center justify-center overflow-hidden shadow-inner">
              <img
                src={fullscreenImageModal.url}
                alt={fullscreenImageModal.title || tr('Visualização em Tela Cheia')}
                className="w-full max-h-[68vh] h-auto object-contain select-none drop-shadow-[0_12px_30px_rgba(0,0,0,0.9)]"
                draggable={false}
              />
              {fullscreenImageModal.loadingHd && (
                <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/75 border border-amber-400/50 text-[10px] font-black text-amber-200 flex items-center gap-1.5 shadow">
                  <span className="w-3 h-3 border-2 border-amber-300/30 border-t-amber-300 rounded-full animate-spin" />
                  <span>HD</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                fullscreenReqIdRef.current++;
                setFullscreenImageModal(null);
              }}
              className="px-6 py-2 rounded-xl cartoon-btn-gold font-black text-xs sm:text-sm uppercase tracking-wider cursor-pointer shadow-lg hover:scale-105 active:scale-95 transition-transform"
            >
              ✕ {tr('FECHAR TELA CHEIA')}
            </button>
          </div>
        </div>
      )}

      {/* APRESENTAÇÃO CINEMATOGRÁFICA NO CENTRO DA TELA AO CONQUISTAR NOVO TROFÉU */}
      {trophyUnlockQueue.length > 0 && (() => {
        const unlockedTrophy = trophyUnlockQueue[0];
        const locTrophy = getLocalizedTrophy(unlockedTrophy, lang);
        const matMeta = TROPHY_MATERIAL_META[unlockedTrophy.material];
        const remainingCount = trophyUnlockQueue.length - 1;
        return (
          <div
            data-testid="trophy-unlock-showcase"
            role="dialog"
            aria-modal="true"
            aria-label={tr('TROFÉU CONQUISTADO!')}
            onClick={() => {
              sound.playClick();
              setTrophyUnlockQueue((prev) => prev.slice(1));
            }}
            className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-black/70 pointer-events-auto cursor-pointer select-none"
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                sound.playClick();
                setTrophyUnlockQueue((prev) => prev.slice(1));
              }}
              style={{
                animation: 'trophyUnlockCardPop 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards',
              }}
              className="relative max-w-md w-full rounded-[32px] border-[4px] border-[#1f0901] outline outline-[3px] outline-[#fde047] bg-gradient-to-b from-[#3d1c08] via-[#220e05] to-[#110602] p-5 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.96),0_0_55px_rgba(251,191,36,0.45)] flex flex-col items-center text-center gap-3 overflow-hidden"
            >
              {/* Raios dourados girando atrás do troféu */}
              <div
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[380px] h-[380px] opacity-35"
                style={{
                  animation: 'trophySunburstSpin 12s linear infinite',
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.42) 0deg 14deg, transparent 14deg 28deg)',
                  maskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
                }}
              />

              <div className="relative flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#f59e0b] border-2 border-[#1f0901] shadow-[0_4px_14px_rgba(251,191,36,0.45)]">
                <span className="text-sm">🏆</span>
                <span className="font-fun font-black text-[11px] sm:text-xs uppercase tracking-wider text-[#1f0901]">
                  {tr('TROFÉU CONQUISTADO!')}
                </span>
                {remainingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#1f0901] text-[#fde047] text-[10px] font-mono font-black">
                    +{remainingCount}
                  </span>
                )}
              </div>

              <div
                className="relative my-1 p-3 rounded-full"
                style={{
                  animation: 'trophyUnlockArtFloat 2.4s ease-in-out infinite',
                  boxShadow: `0 0 38px ${matMeta.glowColor}`,
                }}
              >
                <TrophyArtwork
                  trophyId={unlockedTrophy.id}
                  unlocked
                  className="w-28 h-28 sm:w-36 sm:h-36 drop-shadow-[0_14px_26px_rgba(0,0,0,0.92)]"
                />
              </div>

              <div className="relative flex items-center gap-2 flex-wrap justify-center">
                <span
                  style={{
                    backgroundColor: matMeta.badgeBg,
                    borderColor: matMeta.badgeBorder,
                    color: matMeta.badgeText,
                  }}
                  className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-fun font-black uppercase tracking-wider border shadow"
                >
                  {tr(matMeta.label)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-fun font-black uppercase tracking-wider bg-black/60 text-amber-200 border border-amber-400/45">
                  {getTrophyCategoryLabel(unlockedTrophy.category, lang)}
                </span>
              </div>

              <h3 className="relative cartoon-title-gold-3d text-xl sm:text-2xl uppercase leading-tight px-2">
                {locTrophy.title}
              </h3>

              <p className="relative text-xs sm:text-sm font-semibold text-amber-100/95 leading-snug max-w-xs px-2">
                {locTrophy.requirement}
              </p>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  sound.playClick();
                  setTrophyUnlockQueue((prev) => prev.slice(1));
                }}
                className="relative mt-1 px-5 py-2 rounded-xl cartoon-btn-gold font-fun font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg hover:scale-105 active:scale-95 transition-transform"
              >
                {remainingCount > 0 ? tr('PRÓXIMO TROFÉU') : tr('INCRÍVEL! CONTINUAR')}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default TropicalVilaRunner;
