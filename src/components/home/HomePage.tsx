import React from 'react';
import {
  Gamepad2,
  Trophy,
  ShoppingBag,
  Zap,
  ArrowRight,
  Download,
  Smartphone,
  Settings,
  Megaphone,
  Coins,
  Plus,
  Flame,
  Compass,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crown,
  Star,
  Award,
  PawPrint,
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { sound } from '../../services/soundEffects';
import { storage, isInfiniteMoneyUser } from '../../services/storageService';
import { User } from '../../types';
import { GOOGLE_PLAY_URL, GooglePlayBadgeIcon } from '../common/PWAInstallModal';
import { ProfilePhotoSelectorModal } from '../player/ProfilePhotoSelectorModal';
import { LegalTab } from '../legal/LegalModal';
import {
  getCachedCaramelo3DPortrait,
  getOrRenderCaramelo3DPortrait,
} from '../../services/garage3dThumbnailRenderer';
import { renderProceduralRankEmblem } from '../../services/rankingSystem';
import { BlackParticleEffects } from '../common/BlackParticleEffects';
import { LANGUAGE_OPTIONS, useI18n } from '../../i18n';

interface HomePageProps {
  currentUser: User | null;
  onNavigate: (view: 'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop') => void;
  onOpenAuth: () => void;
  onSelectPlayer: (user: User) => void;
  onOpenMarketing?: () => void;
  onOpenSettings?: () => void;
  onOpenPWAInstall?: () => void;
  onOpenLegalModal?: (tab: LegalTab) => void;
}

interface FeaturedHeroSkin {
  id: string;
  tabLabel: string;
  title: string;
  rarityLabel: string;
  quote: string;
  speed: number;
  bite: number;
  auraClass: string;
  badgeClass: string;
  emblemType: 'rank6' | 'rank7';
}

const HERO_FEATURED_SKINS: FeaturedHeroSkin[] = [
  {
    id: 'caramelo_style',
    tabLabel: 'Juliete Cria',
    title: 'O Cria de Juliete',
    rarityLabel: 'SKIN JULIETE RARA',
    quote: '"Nenhum escapamento esportivo passará impune pela minha calçada!"',
    speed: 94,
    bite: 95,
    auraClass: 'legendary-aura-gold',
    badgeClass: 'bg-amber-400 text-stone-950 border-amber-200',
    emblemType: 'rank6',
  },
  {
    id: 'caramelo_super',
    tabLabel: 'Super Cão',
    title: 'O Terror dos Motoboys',
    rarityLabel: 'SKIN SUPER MÍTICA',
    quote: '"Com capa heroica e visão laser, o entregador nem vê de onde veio o feixe!"',
    speed: 100,
    bite: 100,
    auraClass: 'legendary-aura-mythic',
    badgeClass: 'bg-purple-500 text-white border-purple-200',
    emblemType: 'rank7',
  },
  {
    id: 'caramelo_novo2',
    tabLabel: 'Fênix Mística',
    title: 'Lenda das Chamas',
    rarityLabel: 'SKIN FÊNIX MÍTICA',
    quote: '"Renasce do asfalto quente brilhando em ouro solar a cada arrancada!"',
    speed: 99,
    bite: 98,
    auraClass: 'legendary-aura-gold',
    badgeClass: 'bg-amber-500 text-stone-950 border-yellow-200',
    emblemType: 'rank7',
  },
  {
    id: 'caramelo_diabo',
    tabLabel: 'Caramelo do Mau',
    title: 'Guardião das Chamas',
    rarityLabel: 'CARAMELO DO MAU',
    quote: '"Asas escarlates e baforada de fogo direta na cola da CG 160!"',
    speed: 100,
    bite: 100,
    auraClass: 'legendary-aura-diabo',
    badgeClass: 'bg-red-600 text-white border-amber-300',
    emblemType: 'rank7',
  },
  {
    id: 'caramelo_diabo_abissal',
    tabLabel: 'Brasa Negra',
    title: 'Caramelo Brasa Negra',
    rarityLabel: 'CARAMELO BRASA NEGRA',
    quote: '"Armadura em obsidiana vulcânica envolta em partículas pretas e chamas rubras!"',
    speed: 100,
    bite: 100,
    auraClass: 'legendary-aura-brasa-negra',
    badgeClass: 'bg-zinc-950 text-red-200 border-red-500',
    emblemType: 'rank7',
  },
  {
    id: 'caramelo_novo1',
    tabLabel: 'Fera Blindada',
    title: 'Tanque da Quebrada',
    rarityLabel: 'SKIN LENDÁRIA',
    quote: '"Robusto, ágil e pronto para fechar o corredor de qualquer entrega!"',
    speed: 96,
    bite: 99,
    auraClass: 'legendary-aura-gold',
    badgeClass: 'bg-orange-500 text-white border-amber-200',
    emblemType: 'rank6',
  },
  {
    id: 'caramelo_cyber',
    tabLabel: 'Cibernético',
    title: 'Caramelo Cibernético',
    rarityLabel: 'EDIÇÃO FUTURO',
    quote: '"Mira holográfica e aceleração turbo para caçar motos no asfalto!"',
    speed: 98,
    bite: 96,
    auraClass: 'legendary-aura-mythic',
    badgeClass: 'bg-cyan-500 text-stone-950 border-cyan-200',
    emblemType: 'rank6',
  },
  {
    id: 'caramelo_samurai',
    tabLabel: 'Samurai',
    title: 'Caramelo Samurai',
    rarityLabel: 'HONRA DO ASFALTO',
    quote: '"Disciplina de mestre para cortar a pista e dominar todas as curvas!"',
    speed: 95,
    bite: 97,
    auraClass: 'legendary-aura-gold',
    badgeClass: 'bg-rose-500 text-white border-rose-200',
    emblemType: 'rank6',
  },
  {
    id: 'caramelo_praia',
    tabLabel: 'Praia Cria',
    title: 'Rei de Copacabana',
    rarityLabel: 'ESTILO CARIOCA',
    quote: '"Óculos escuros e ritmo de calçadão pronto pro ataque sob o sol!"',
    speed: 93,
    bite: 92,
    auraClass: 'legendary-aura-gold',
    badgeClass: 'bg-emerald-500 text-white border-emerald-200',
    emblemType: 'rank6',
  },
];

interface HeroShowcaseCardProps {
  rank6Img: string;
  rank7Img: string;
  onOpenShop: () => void;
}

const HeroShowcaseCard: React.FC<HeroShowcaseCardProps> = React.memo(
  ({ rank6Img, rank7Img, onOpenShop }) => {
    const { tr } = useI18n();
    const cardRef = React.useRef<HTMLDivElement | null>(null);
    const [selectedHeroIdx, setSelectedHeroIdx] = React.useState(0);
    const [isHeroShowcaseHovered, setIsHeroShowcaseHovered] = React.useState(false);
    const [isShowcaseInView, setIsShowcaseInView] = React.useState(true);
    const [heroCarameloThumbs, setHeroCarameloThumbs] = React.useState<Record<string, string>>(() => {
      const initial: Record<string, string> = {};
      for (const skin of HERO_FEATURED_SKINS) {
        const cached = getCachedCaramelo3DPortrait(skin.id);
        if (cached) initial[skin.id] = cached;
      }
      return initial;
    });

    React.useEffect(() => {
      const el = cardRef.current;
      if (!el || typeof IntersectionObserver === 'undefined') return;
      const obs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setIsShowcaseInView(entry.isIntersecting);
        },
        { threshold: 0.02 },
      );
      obs.observe(el);
      return () => obs.disconnect();
    }, []);

    React.useEffect(() => {
      if (isHeroShowcaseHovered || !isShowcaseInView) return;
      const timer = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        setSelectedHeroIdx((prev) => (prev + 1) % HERO_FEATURED_SKINS.length);
      }, 3200);
      return () => window.clearInterval(timer);
    }, [isHeroShowcaseHovered, isShowcaseInView]);

    const activeFeatured = HERO_FEATURED_SKINS[selectedHeroIdx] || HERO_FEATURED_SKINS[0];

    React.useEffect(() => {
      let cancelled = false;
      if (activeFeatured && !heroCarameloThumbs[activeFeatured.id]) {
        const tid = window.setTimeout(() => {
          if (cancelled) return;
          getOrRenderCaramelo3DPortrait(activeFeatured.id)
            .then((url) => {
              if (!cancelled) {
                setHeroCarameloThumbs((prev) => ({ ...prev, [activeFeatured.id]: url }));
              }
            })
            .catch(() => {});
        }, 120);
        return () => {
          cancelled = true;
          window.clearTimeout(tid);
        };
      }
      return () => {
        cancelled = true;
      };
    }, [activeFeatured, heroCarameloThumbs]);

    return (
      <div
        ref={cardRef}
        onMouseEnter={() => setIsHeroShowcaseHovered(true)}
        onMouseLeave={() => setIsHeroShowcaseHovered(false)}
        className={`rio-emerald-board rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5 relative ${
          !isShowcaseInView ? 'showcase-paused' : ''
        }`}
      >
        {/* Placa Superior Centralizada */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-[11px] font-black uppercase tracking-wider shadow ${activeFeatured.badgeClass}`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{tr(activeFeatured.rarityLabel)}</span>
          </span>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenShop();
            }}
            className="px-2.5 py-1 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-[11px] font-black text-amber-200 flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{tr('Ver na Loja')}</span>
          </button>
        </div>

        {/* Palco 3D com Brilho, Partículas e Troca Automática de Skins */}
        <div
          className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border-2 border-amber-400/45 bg-[#02120a] flex items-center justify-center p-3 shadow-inner"
          style={{ contain: 'layout paint' }}
        >
          <div className={`absolute inset-0 ${activeFeatured.auraClass}`} />
          <div className="absolute -inset-12 legendary-rays-spin opacity-60 pointer-events-none" />
          {activeFeatured.id === 'caramelo_diabo_abissal' ? (
            <>
              <BlackParticleEffects />
              <Star className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 absolute top-8 right-6 sparkle-float pointer-events-none z-10" />
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-200/80 shadow-[0_0_8px_#fde047] absolute top-4 left-5 sparkle-float pointer-events-none" />
              <Star className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 absolute top-8 right-6 sparkle-float pointer-events-none" />
              <span className="w-2 h-2 rounded-full bg-emerald-200/80 shadow-[0_0_8px_#34d399] absolute bottom-6 left-7 sparkle-float pointer-events-none" />
            </>
          )}

          <button
            type="button"
            aria-label={tr('Skin anterior')}
            onClick={() => {
              sound.playUiClick('tap');
              setSelectedHeroIdx(
                (prev) => (prev - 1 + HERO_FEATURED_SKINS.length) % HERO_FEATURED_SKINS.length
              );
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/55 hover:bg-amber-400/90 hover:text-stone-950 border border-amber-300/60 text-amber-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {heroCarameloThumbs[activeFeatured.id] ? (
            <img
              key={activeFeatured.id}
              src={heroCarameloThumbs[activeFeatured.id]}
              alt={tr(activeFeatured.title)}
              decoding="async"
              className="relative z-10 w-full h-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.85)] transition-transform duration-300 hover:scale-105 animate-fade-in"
              draggable={false}
            />
          ) : (
            <div className="relative z-10 flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
              <span className="text-[11px] font-bold text-amber-200 uppercase">
                {tr('Carregando Visual...')}
              </span>
            </div>
          )}

          <button
            type="button"
            aria-label={tr('Próxima skin')}
            onClick={() => {
              sound.playUiClick('tap');
              setSelectedHeroIdx((prev) => (prev + 1) % HERO_FEATURED_SKINS.length);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/55 hover:bg-amber-400/90 hover:text-stone-950 border border-amber-300/60 text-amber-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full bg-black/60 border border-amber-300/40 text-[10px] font-black text-amber-200 tracking-wider">
            SKIN {selectedHeroIdx + 1} / {HERO_FEATURED_SKINS.length}
          </div>

          <div className="absolute bottom-2.5 right-2.5 z-20 w-11 h-11 rounded-xl bg-black/55 border border-amber-300/60 p-1 flex items-center justify-center shadow-lg">
            <img
              src={activeFeatured.emblemType === 'rank7' ? rank7Img : rank6Img}
              alt={tr('Patente')}
              className="w-full h-full object-contain"
              draggable={false}
            />
          </div>
        </div>

        {/* Mini Seletor Dinâmico da Vitrine (exibe janela de 4 skins centrada no destaque atual) */}
        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: 4 }, (_, offset) => {
            const idx = (selectedHeroIdx + offset) % HERO_FEATURED_SKINS.length;
            const skin = HERO_FEATURED_SKINS[idx];
            const isSelected = idx === selectedHeroIdx;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => {
                  sound.playUiClick('tap');
                  setSelectedHeroIdx(idx);
                }}
                className={`p-1.5 rounded-xl flex flex-col items-center gap-1 border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-900/75 border-amber-300 ring-1 ring-amber-300/80 shadow-md'
                    : 'bg-[#03190d]/80 border-emerald-700/45 hover:border-amber-400/60'
                }`}
              >
                <div className="w-10 h-9 flex items-center justify-center">
                  {heroCarameloThumbs[skin.id] ? (
                    <img
                      src={heroCarameloThumbs[skin.id]}
                      alt={tr(skin.tabLabel)}
                      decoding="async"
                      className="w-full h-full object-contain"
                      draggable={false}
                    />
                  ) : (
                    <PawPrint className="w-4 h-4 text-amber-300" />
                  )}
                </div>
                <span className="text-[9px] font-black text-amber-100 uppercase truncate w-full text-center">
                  {tr(skin.tabLabel)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Descrição & Atributos */}
        <div className="text-center space-y-2 border-t border-emerald-400/20 pt-2.5">
          <h3 className="font-display-rio text-xl text-amber-300 rio-text-stroke">
            {tr(activeFeatured.title)}
          </h3>
          <p className="text-xs text-emerald-100/80 italic leading-snug">
            {tr(activeFeatured.quote)}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-xl bg-[#03160c] border border-emerald-400/30 px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-black text-amber-200">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>{tr('Velocidade')}: {activeFeatured.speed}/100</span>
            </div>
            <div className="rounded-xl bg-[#03160c] border border-emerald-400/30 px-2.5 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-black text-emerald-200">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span>{tr('Mordida')}: {activeFeatured.bite}/100</span>
            </div>
          </div>
        </div>
      </div>
    );
  },
);

export const HomePage: React.FC<HomePageProps> = ({
  currentUser,
  onNavigate,
  onOpenAuth,
  onSelectPlayer,
  onOpenMarketing,
  onOpenSettings,
  onOpenPWAInstall,
}) => {
  const { lang, setLang, intlLocale, tr } = useI18n();
  const [leaderboard, setLeaderboard] = React.useState<User[]>(() => storage.getLeaderboard());
  const [downloadMsg, setDownloadMsg] = React.useState<string | null>(null);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = React.useState(false);
  const [mapCaptures] = React.useState<Record<string, string>>({
    favela: '/images/maps/capa_favela.jpg',
    praia: '/images/maps/capa_praia.jpg',
    inferno: '/images/maps/capa_inferno.jpg',
  });

  const rank5Img = React.useMemo(() => renderProceduralRankEmblem(13), []);
  const rank6Img = React.useMemo(() => renderProceduralRankEmblem(16), []);
  const rank7Img = React.useMemo(() => renderProceduralRankEmblem(19), []);

  React.useEffect(() => {
    let active = true;
    apiService
      .getLeaderboard()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data) && data.length > 0) {
          setLeaderboard(data);
        } else {
          setLeaderboard(storage.getLeaderboard());
        }
      })
      .catch(() => {
        if (active) setLeaderboard(storage.getLeaderboard());
      });
    return () => {
      active = false;
    };
  }, []);

  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];

  const hasInfiniteCoins = isInfiniteMoneyUser(currentUser);
  const resolvedAvatarUrl = currentUser ? storage.getResolvedProfilePhoto(currentUser) : null;
  const playersOnlineDisplay = (1420 + (storage.getUsers()?.length || 0)).toLocaleString(intlLocale);

  const launchMap = (mapId: 'favela' | 'praia' | 'inferno') => {
    sound.playClick();
    try {
      if (mapId !== 'inferno') {
        localStorage.setItem('caramelo_selected_map_id', mapId);
      }
      localStorage.setItem('caramelo_home_launch_map', mapId);
    } catch {}
    onNavigate('game');
  };

  return (
    <div className="w-full flex flex-col select-none">
      {/* =====================================================================
          SEÇÃO 1: HERO RIO DE JANEIRO (FUNDO MORRO + CRISTO AO AMANHECER)
         ===================================================================== */}
      <section
        className="relative w-full overflow-hidden bg-[#031a0e] border-b border-amber-400/25"
        style={{ contain: 'layout paint' }}
      >
        {/* Foto de Fundo Suave com Profundidade */}
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/images/home/rio_hero_bg.jpg"
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-center opacity-75 scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#02190d]/92 via-[#042313]/70 to-[#02160c]/88" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#02120a] via-transparent to-[#02120a]/65" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 58% 36%, rgba(250, 204, 21, 0.22) 0%, rgba(16, 185, 129, 0.08) 38%, transparent 72%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-6 sm:pb-8 space-y-5 sm:space-y-6">
          {/* Seletor Rápido de Idioma (4 idiomas: PT / EN / ES / JA) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rio-emerald-card rounded-2xl px-3.5 py-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-200/85">
              🌐 {tr('Idioma do Jogo')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`home-lang-${opt.id}`}
                  onClick={() => {
                    sound.playUiClick('tap');
                    setLang(opt.id);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black border cursor-pointer transition-all flex items-center gap-1 ${
                    lang === opt.id
                      ? 'bg-amber-400 text-stone-950 border-amber-200 shadow-sm'
                      : 'bg-[#03190d]/85 text-emerald-100 border-emerald-500/35 hover:border-amber-300/60'
                  }`}
                >
                  <span>{opt.flag}</span>
                  <span>{opt.shortLabel}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Barra Superior Compacta (Saldo, Capturas e Recorde/Perfil sem sobrepor botões) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            {/* Bloco Esquerdo: Perfil Rápido + Saldo OssoCoins */}
            <div className="md:col-span-5 rio-emerald-board rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    if (currentUser) setIsPhotoModalOpen(true);
                    else onOpenAuth();
                  }}
                  title={currentUser ? tr('Trocar foto de perfil') : tr('Entrar na conta')}
                  className="relative w-11 h-11 rounded-xl overflow-hidden border-2 border-amber-400 bg-[#052314] flex items-center justify-center flex-shrink-0 cursor-pointer hover:scale-105 transition-transform shadow-md"
                >
                  {resolvedAvatarUrl ? (
                    <img
                      src={resolvedAvatarUrl}
                      alt={currentUser?.nickname || tr('Jogador')}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src="/menu/caramelo_dog.png"
                      alt="Caramelo"
                      className="w-full h-full object-contain p-0.5"
                    />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300/80 flex items-center gap-1">
                    <Coins className="w-3 h-3 text-amber-300" />
                    <span>{currentUser ? `${tr('Saldo de')} @${currentUser.nickname}` : tr('Saldo OssoCoins')}</span>
                  </div>
                  <div className="font-display-rio text-base sm:text-lg text-amber-300 leading-tight whitespace-nowrap">
                    {currentUser
                      ? hasInfiniteCoins
                        ? '∞ OssoCoins'
                        : `${currentUser.ossoCoins.toLocaleString(intlLocale)} OssoCoins`
                      : tr('Entre para salvar!')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setIsPhotoModalOpen(true);
                    }}
                    title={tr('Editar Foto')}
                    className="hidden sm:flex items-center gap-1 px-2.5 py-2 rounded-xl rio-cta-dark text-[11px] font-black cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-amber-300" />
                    <span>{tr('Foto')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    if (currentUser) onNavigate('shop');
                    else onOpenAuth();
                  }}
                  aria-label={tr('Recarregar OssoCoins')}
                  className="w-9 h-9 rounded-xl rio-cta-gold !shadow-[0_3px_0_#78350f] flex items-center justify-center cursor-pointer flex-shrink-0"
                >
                  <Plus className="w-5 h-5 stroke-[3]" />
                </button>
              </div>
            </div>

            {/* Bloco Central: Capturas */}
            <div className="md:col-span-3 rio-emerald-board rounded-2xl px-4 py-2.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-amber-400/50 flex items-center justify-center p-1 flex-shrink-0">
                <img src={rank6Img} alt={tr('Capturas')} className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display-rio text-lg text-white leading-none">
                    {currentUser ? currentUser.stats.motoqueirosMordidos : top1?.stats.motoqueirosMordidos || 0}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-200/75">
                    {tr('Capturas')}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-amber-300 truncate mt-0.5">
                  {currentUser ? tr(currentUser.stats.statusQuebrada) : tr('Ranking Público')}
                </div>
              </div>
            </div>

            {/* Bloco Direito: Recorde + Perfil */}
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (currentUser) onNavigate('profile');
                else onNavigate('leaderboard');
              }}
              className="md:col-span-4 rio-emerald-board rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 hover:border-amber-300 transition-colors cursor-pointer text-left"
            >
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300/80">
                  {currentUser ? tr('Seu Recorde Pessoal') : tr('Recorde da Quebrada')}
                </div>
                <div className="font-display-rio text-lg text-amber-200 leading-tight">
                  {(currentUser?.stats.maiorPontuacao ?? top1?.stats.maiorPontuacao ?? 0).toLocaleString(
                    intlLocale
                  )}{' '}
                  pts
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/45 text-xs font-black text-amber-200 flex items-center gap-1 whitespace-nowrap">
                <span>{currentUser ? tr('Meu Perfil') : tr('Top Players')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </div>

          {/* Grid Hero Principal (Esquerda: Logo & CTAs | Direita: Vitrine Caramelo 3D Interativa) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center py-2">
            {/* Coluna Esquerda */}
            <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
              <div className="flex justify-center lg:justify-start">
                <img
                  src="/images/caramelo_run_hero_logo.png"
                  alt="Caramelo Run"
                  decoding="async"
                  className="w-full max-w-[330px] sm:max-w-[430px] h-auto object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)]"
                  draggable={false}
                />
              </div>

              <div className="space-y-2.5 max-w-xl mx-auto lg:mx-0">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/85 border border-amber-400/45 shadow-md">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span className="font-display-rio text-xs sm:text-sm tracking-wide text-amber-300 uppercase">
                    {tr('Vira-Lata Run 3D • Moto-Chaser & Grau')}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-emerald-50/90 font-medium leading-relaxed rio-text-stroke">
                  {tr('Assuma o controle do autêntico')}{' '}
                  <strong className="text-amber-300 font-bold">{tr('Caramelo Brasileiro')}</strong>!{' '}
                  {tr('Corra pelas ladeiras do Rio, persiga motoboys na CG 160 e desbloqueie skins raras.')}
                </p>
              </div>

              {/* Botões Principais Empilhados (Sem texto flutuando em cima de botão) */}
              <div className="max-w-md mx-auto lg:mx-0 space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onNavigate('game');
                  }}
                  className="w-full py-3.5 sm:py-4 px-6 rounded-2xl rio-cta-gold font-display-rio text-lg sm:text-2xl tracking-wide flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl bg-stone-950/15 border border-stone-950/20 flex items-center justify-center">
                      <Gamepad2 className="w-5 h-5" />
                    </span>
                    <span>{tr('JOGAR AGORA!')}</span>
                  </span>
                  <ChevronRight className="w-6 h-6 stroke-[3]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    if (onOpenPWAInstall) {
                      onOpenPWAInstall();
                    } else {
                      setDownloadMsg(tr('📲 Adicione Caramelo Run à tela inicial do seu celular!'));
                      setTimeout(() => setDownloadMsg(null), 4000);
                    }
                  }}
                  className="w-full py-3 sm:py-3.5 px-6 rounded-2xl rio-cta-green font-display-rio text-base sm:text-xl tracking-wide flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-black/20 border border-white/25 flex items-center justify-center">
                      <Download className="w-5 h-5" />
                    </span>
                    <span>{tr('INSTALAR APP')}</span>
                  </span>
                  <ChevronRight className="w-6 h-6 stroke-[3]" />
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onNavigate('leaderboard');
                    }}
                    className="py-3 px-4 rounded-2xl rio-cta-dark font-display-rio text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 text-amber-300 flex-shrink-0" />
                    <span>{tr('RANKING')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      if (onOpenSettings) onOpenSettings();
                      else onNavigate('game');
                    }}
                    className="py-3 px-4 rounded-2xl rio-cta-dark font-display-rio text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-amber-300 flex-shrink-0" />
                    <span>{tr('CONFIGURAÇÕES')}</span>
                  </button>
                </div>

                {onOpenMarketing && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenMarketing();
                    }}
                    className="w-full py-2 px-4 rounded-xl bg-emerald-950/65 hover:bg-emerald-900/75 border border-emerald-400/25 text-xs font-bold text-emerald-200 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-300" />
                    <span>{tr('Quer divulgar sua marca nas ruas 3D? Anuncie Aqui')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Coluna Direita — Cartão Vitrine do Caramelo em Destaque */}
            <div className="lg:col-span-5">
              <HeroShowcaseCard
                rank6Img={rank6Img}
                rank7Img={rank7Img}
                onOpenShop={() => onNavigate('shop')}
              />
            </div>
          </div>

          {/* Barra Inferior de Status ao Vivo */}
          <div className="rio-emerald-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-emerald-100/90">
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{playersOnlineDisplay} {tr('Jogadores na Quebrada')}</span>
              </div>
              <span className="hidden sm:inline text-amber-400">•</span>
              <div className="flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-amber-300 font-mono font-black">
                  {top1 ? `${top1.stats.maiorPontuacao.toLocaleString(intlLocale)} pts` : '0 pts'}
                </span>
                <span className="text-emerald-100/80">
                  {tr('Recorde por')} @{top1 ? top1.nickname : 'Caramelo'}
                </span>
              </div>
            </div>
            <span className="font-display-rio text-sm text-amber-300 tracking-wide">
              CARAMELO RUN BR
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SEÇÃO 2: PÓDIO DA QUEBRADA (FUNDO CREPÚSCULO RIO / COPACABANA)
         ===================================================================== */}
      <section
        className="relative w-full overflow-hidden py-10 sm:py-14 bg-[#07160f] border-b border-amber-400/25"
        style={{ contain: 'layout paint' }}
      >
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/images/home/rio_sunset_section_bg.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#04140c]/88 via-[#07180e]/75 to-[#04120c]/92" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="rio-emerald-board rounded-3xl p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-400/25 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl rio-rustic-plaque flex items-center justify-center flex-shrink-0">
                  <Crown className="w-6 h-6 text-amber-200" />
                </div>
                <div>
                  <span className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                    {tr('Elite Brasileira')}
                  </span>
                  <h2 className="font-display-rio text-2xl sm:text-3xl text-white rio-text-stroke">
                    {tr('Pódio Top 3 da Quebrada')}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onNavigate('leaderboard');
                }}
                className="px-4 py-2.5 rounded-xl rio-cta-gold !shadow-[0_3px_0_#78350f] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <span>{tr('Ver Ranking Completo')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {[
                { player: top1, pos: tr('1º LUGAR • REI DA RUA'), img: rank7Img, highlight: true },
                { player: top2, pos: tr('2º LUGAR • VETERANO'), img: rank6Img, highlight: false },
                { player: top3, pos: tr('3º LUGAR • DESTAQUE'), img: rank5Img, highlight: false },
              ].map((slot, idx) =>
                slot.player ? (
                  <button
                    key={slot.player.id}
                    type="button"
                    onClick={() => onSelectPlayer(slot.player!)}
                    className={`p-4 rounded-2xl text-left transition-transform hover:-translate-y-1 cursor-pointer flex items-center gap-3.5 ${
                      slot.highlight
                        ? 'bg-gradient-to-br from-amber-900/45 via-[#062715] to-[#04180d] border-2 border-amber-300 shadow-[0_8px_24px_rgba(245,158,11,0.25)]'
                        : 'rio-emerald-card'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-[#03150b] border border-amber-400/50 p-1.5 flex items-center justify-center flex-shrink-0">
                      <img
                        src={slot.img}
                        alt={slot.pos}
                        className="w-full h-full object-contain drop-shadow"
                        draggable={false}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        {slot.pos}
                      </div>
                      <div className="font-display-rio text-lg text-white truncate">
                        @{slot.player.nickname}
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono font-black text-emerald-300 mt-0.5">
                        <span>{slot.player.stats.maiorPontuacao.toLocaleString(intlLocale)} pts</span>
                        <span className="text-amber-200/75 font-sans font-bold">
                          • {slot.player.stats.motoqueirosMordidos} {tr('capturas')}
                        </span>
                      </div>
                    </div>
                  </button>
                ) : (
                  <div
                    key={idx}
                    className="rio-emerald-card p-4 rounded-2xl text-emerald-200/60 text-xs font-bold flex items-center justify-center"
                  >
                    {tr('Vaga')} {idx + 1} {tr('esperando um campeão!')}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SEÇÃO 3: MAPAS DO RIO & DESAFIO HARDCORE (FUNDO NOITE CARIOCA EM CAMADAS)
         ===================================================================== */}
      <section
        className="relative w-full overflow-hidden py-10 sm:py-14 bg-[#03141a] border-b border-emerald-400/20"
        style={{ contain: 'layout paint' }}
      >
        {/* Horizonte Noturno Vetorial do Rio + Iluminação Radial */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, #03151d 0%, #062126 48%, #041914 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 20% 20%, rgba(56, 189, 248, 0.14) 0%, transparent 55%), radial-gradient(circle at 82% 28%, rgba(239, 68, 68, 0.14) 0%, transparent 52%)',
            }}
          />
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 w-full h-44 sm:h-56 opacity-35"
          >
            <path
              fill="#02100d"
              d="M0,256L80,224C160,192,320,128,480,144C640,160,800,256,960,256C1120,256,1280,160,1360,112L1440,64L1440,320L0,320Z"
            />
            <path
              fill="#041d15"
              d="M0,288L120,266.7C240,245,480,203,720,208C960,213,1200,267,1320,293.3L1440,320L0,320Z"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-cyan-300">
                <Compass className="w-4 h-4" />
                <span>{tr('Cenários & Missões 3D')}</span>
              </span>
              <h2 className="font-display-rio text-2xl sm:text-4xl text-white rio-text-stroke mt-1">
                {tr('Explore as Pistas do Rio de Janeiro')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-cyan-100/80 max-w-md font-medium">
              {tr('Escolha sua rota: ladeiras clássicas da comunidade, orla de Copacabana ou o portal infernal no Desafio Hardcore!')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                id: 'favela' as const,
                title: tr('Morro da Quebrada'),
                badge: tr('CLÁSSICO • FÁCIL / MÉDIO'),
                desc: tr('Corra entre becos coloridos, barracas de feira, ônibus double decker e rampas de grau.'),
                borderClass: 'border-amber-400/60 hover:border-amber-300',
                badgeColor: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
                ctaText: tr('Jogar no Morro'),
              },
              {
                id: 'praia' as const,
                title: tr('Orla de Copacabana'),
                badge: tr('SOL & MAR • TRÁFEGO INTENSO'),
                desc: tr('Calçadão icônico, ondas em movimento, jatos d’água e vista panorâmica do oceano.'),
                borderClass: 'border-cyan-400/60 hover:border-cyan-300',
                badgeColor: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/50',
                ctaText: tr('Jogar na Praia'),
              },
              {
                id: 'inferno' as const,
                title: tr('Modo Hardcore Inferno'),
                badge: tr('HARDCORE • CARAMELO DO MAU'),
                desc: tr('Meteoritos, ônibus em chamas, portais de lava e a batalha suprema contra o Caramelo do Mau!'),
                borderClass: 'border-red-500/75 hover:border-red-400',
                badgeColor: 'bg-red-500/25 text-red-200 border-red-400/60',
                ctaText: tr('Encarar Hardcore'),
              },
            ].map((mapItem) => (
              <div
                key={mapItem.id}
                className={`rio-emerald-board rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 border-2 transition-transform hover:-translate-y-1 ${mapItem.borderClass}`}
              >
                <div className="space-y-3">
                  {/* Badge acima da foto para nunca poluir imagem/botão */}
                  <span
                    className={`inline-block px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider ${mapItem.badgeColor}`}
                  >
                    {mapItem.badge}
                  </span>

                  <div className="h-40 rounded-2xl overflow-hidden border border-white/15 bg-[#020f0c] flex items-center justify-center">
                    {mapCaptures[mapItem.id] ? (
                      <img
                        src={mapCaptures[mapItem.id]}
                        alt={mapItem.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                        draggable={false}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-emerald-200/65 text-xs font-bold">
                        <Compass className="w-6 h-6 animate-spin" />
                        <span>{tr('Carregando mapa 3D...')}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display-rio text-xl text-white">{mapItem.title}</h3>
                    <p className="text-xs text-emerald-100/80 mt-1 leading-relaxed">
                      {mapItem.desc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => launchMap(mapItem.id)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer ${
                    mapItem.id === 'inferno'
                      ? 'bg-gradient-to-b from-red-500 to-red-700 text-white border border-red-300 shadow-[0_4px_0_#450a0a]'
                      : 'rio-cta-gold !shadow-[0_4px_0_#78350f]'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>{mapItem.ctaText}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SEÇÃO 4: MECÂNICAS & IDENTIDADE (FUNDO FLORESTA TROPICAL TEXTURIZADO)
         ===================================================================== */}
      <section
        className="w-full py-10 sm:py-14 border-b border-amber-400/20"
        style={{
          contain: 'layout paint',
          background:
            'radial-gradient(ellipse at top right, rgba(234, 179, 8, 0.14), transparent 55%), linear-gradient(180deg, #071b0d 0%, #0d2612 52%, #05150a 100%)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center space-y-1.5">
            <span className="text-xs font-black uppercase tracking-widest text-amber-300">
              {tr('Mecânicas & Diversão Brasileira 3D')}
            </span>
            <h2 className="font-display-rio text-2xl sm:text-4xl text-white rio-text-stroke">
              {tr('O Que Torna o Caramelo Run Único')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[
              {
                icon: <Flame className="w-6 h-6 text-amber-300" />,
                title: tr('Ataque & Desequilíbrio'),
                desc: tr('Dê mordidas de precisão na canela, force a moto na calçada até derrubar e desvie de jatos d’água!'),
              },
              {
                icon: <Gamepad2 className="w-6 h-6 text-emerald-300" />,
                title: tr('Dois Modos de Jogo'),
                desc: tr('Jogue como Caramelo caçador ou pilote a CG 160 entregando pizzas quentinhas sem bater.'),
              },
              {
                icon: <Crown className="w-6 h-6 text-yellow-300" />,
                title: tr('Caramelo do Mau & Skins'),
                desc: tr('Desbloqueie variações lendárias, Brasa Negra e visuais exclusivos com aura dourada e efeitos 3D.'),
              },
              {
                icon: <Zap className="w-6 h-6 text-cyan-300" />,
                title: tr('60 FPS Web & Celular'),
                desc: tr('Detecção adaptativa automática para rodar liso tanto no PC Ultra quanto em smartphones.'),
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rio-emerald-card rounded-2xl p-5 flex flex-col gap-3 hover:border-amber-400/55 transition-colors"
              >
                <div className="w-12 h-12 rounded-2xl rio-rustic-plaque flex items-center justify-center flex-shrink-0">
                  {feat.icon}
                </div>
                <h3 className="font-display-rio text-lg text-amber-200">{feat.title}</h3>
                <p className="text-xs text-emerald-100/80 leading-relaxed font-medium">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SEÇÃO 5: BAIXE O APP / APK ANDROID (FUNDO DEGRADÊ OURO-ESMERALDA)
         ===================================================================== */}
      <section
        className="w-full py-10 sm:py-14"
        style={{
          contain: 'layout paint',
          background:
            'linear-gradient(135deg, #041d10 0%, #0b331c 54%, #192607 100%)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-4">
          {downloadMsg && (
            <div className="rio-emerald-board rounded-2xl p-3 text-center text-xs font-black text-emerald-300 border-emerald-400">
              {downloadMsg}
            </div>
          )}

          <div className="rio-emerald-board rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 text-[11px] font-black text-amber-300 uppercase">
                <GooglePlayBadgeIcon className="w-3.5 h-3.5" />
                <span>Google Play &amp; Web App</span>
              </span>
              <h3 className="font-display-rio text-2xl sm:text-4xl text-amber-300 rio-text-stroke">
                {tr('Baixe na Google Play ou Jogue no Navegador!')}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100/85 max-w-xl font-medium">
                {tr('Download direto para Android pela loja oficial ou partida instantânea no navegador com progresso sincronizado.')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <a
                href={GOOGLE_PLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playWin()}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl rio-cta-green font-display-rio text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer"
              >
                <GooglePlayBadgeIcon className="w-5 h-5" />
                <span>{tr('BAIXAR NA GOOGLE PLAY')}</span>
              </a>

              {onOpenPWAInstall && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onOpenPWAInstall();
                  }}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-2xl rio-cta-dark font-display-rio text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 text-emerald-300" />
                  <span>{tr('IPHONE / PWA')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onNavigate('game');
                }}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl rio-cta-gold font-display-rio text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{tr('JOGAR NO NAVEGADOR')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Seletor de Foto de Perfil na Home */}
      {currentUser && (
        <ProfilePhotoSelectorModal
          isOpen={isPhotoModalOpen}
          onClose={() => setIsPhotoModalOpen(false)}
          currentPhotoUrl={currentUser.profilePhotoUrl}
          onSelectPhoto={(photoUrl) => {
            storage.setUserProfilePhoto(currentUser.id, photoUrl);
          }}
        />
      )}
    </div>
  );
};
