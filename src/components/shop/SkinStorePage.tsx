import React, { useState, useMemo, useEffect } from 'react';
import {
  ShoppingBag,
  Check,
  Tag,
  ShieldCheck,
  Trophy,
  Flame,
  ChevronRight,
  Coins,
  Plus,
  Star,
  Crown,
  Award,
} from 'lucide-react';
import {
  getSkinPurchaseCost,
  isInfiniteMoneyUser,
  storage,
} from '../../services/storageService';
import { sound } from '../../services/soundEffects';
import { User, Skin } from '../../types';
import {
  isDiaboCarameloId,
  saveEquippedCarameloId,
} from '../../services/carameloModelLoader';
import { getOrRenderCaramelo3DPortrait } from '../../services/garage3dThumbnailRenderer';
import { BlackParticleEffects } from '../common/BlackParticleEffects';
import { renderProceduralRankEmblem } from '../../services/rankingSystem';
import { PixCheckoutModal } from '../payment/PixCheckoutModal';
import { ossoCoinsToBrl, formatBrl, type EconomySettings } from '../../data/currencyConfig';
import { getLocalizedStoreSkin, RARITY_LABELS, tr as translateText, useI18n } from '../../i18n';

const SKIN_TO_CARAMELO_MAP: Record<string, string> = {
  'skin-tradicional': 'caramelo_default',
  'skin-juliete': 'caramelo_style',
  'skin-cria': 'caramelo_praia',
  'skin-cibernetico': 'caramelo_cyber',
  'skin-dourado': 'caramelo_skin1',
  'skin-capivara': 'caramelo_samurai',
  'caramelo_default': 'caramelo_default',
  'caramelo_style': 'caramelo_style',
  'caramelo_praia': 'caramelo_praia',
  'caramelo_cyber': 'caramelo_cyber',
  'caramelo_samurai': 'caramelo_samurai',
  'caramelo_skin1': 'caramelo_skin1',
  'caramelo_skin2': 'caramelo_skin2',
  'caramelo_diabo': 'caramelo_diabo',
  'caramelo_diabo_abissal': 'caramelo_diabo_abissal',
  'caramelo_novo1': 'caramelo_novo1',
  'caramelo_novo2': 'caramelo_novo2',
  'caramelo_super': 'caramelo_super',
};

function getSkinAuraClasses(skin: Skin, mapped3D: string) {
  if (mapped3D === 'caramelo_diabo_abissal') {
    return {
      aura: 'legendary-aura-brasa-negra',
      badge: 'bg-zinc-950 text-red-200 border-red-500/80',
      showRays: true,
      cardGlow: 'border-zinc-800 ring-1 ring-red-500/45 shadow-[0_0_26px_rgba(0,0,0,0.88)]',
    };
  }
  if (isDiaboCarameloId(mapped3D)) {
    return {
      aura: 'legendary-aura-diabo',
      badge: 'bg-red-600 text-white border-amber-300',
      showRays: true,
      cardGlow: 'border-red-500/75 shadow-[0_0_24px_rgba(239,68,68,0.28)]',
    };
  }
  if (skin.tipo === 'Mítica') {
    return {
      aura: 'legendary-aura-mythic',
      badge: 'bg-purple-600 text-white border-purple-200',
      showRays: true,
      cardGlow: 'border-purple-400/70 shadow-[0_0_24px_rgba(168,85,247,0.25)]',
    };
  }
  if (skin.tipo === 'Lendária') {
    return {
      aura: 'legendary-aura-gold',
      badge: 'bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 border-yellow-100',
      showRays: true,
      cardGlow: 'border-amber-400/75 shadow-[0_0_24px_rgba(250,204,21,0.24)]',
    };
  }
  if (skin.tipo === 'Especial' || skin.tipo === 'Rara') {
    return {
      aura: 'legendary-aura-special',
      badge: 'bg-emerald-500/25 text-emerald-200 border-emerald-300/60',
      showRays: false,
      cardGlow: 'border-emerald-400/45',
    };
  }
  return {
    aura: '',
    badge: 'bg-stone-900/90 text-emerald-100/80 border-emerald-500/30',
    showRays: false,
    cardGlow: 'border-emerald-700/45',
  };
}

const Caramelo3DCardImage: React.FC<{ skin: Skin }> = ({ skin }) => {
  const { lang, tr } = useI18n();
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const mapped3D = SKIN_TO_CARAMELO_MAP[skin.id] || skin.id || 'caramelo_default';
  const styleInfo = getSkinAuraClasses(skin, mapped3D);
  const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);

  useEffect(() => {
    let cancelled = false;
    getOrRenderCaramelo3DPortrait(mapped3D)
      .then((url) => {
        if (!cancelled) setThumbUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mapped3D]);

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      {styleInfo.aura && <div className={`absolute inset-0 ${styleInfo.aura}`} />}
      {styleInfo.showRays && (
        <div className="absolute -inset-12 legendary-rays-spin opacity-65 pointer-events-none" />
      )}
      {mapped3D === 'caramelo_diabo_abissal' ? (
        <>
          <BlackParticleEffects />
          <Star className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 absolute top-5 right-4 sparkle-float pointer-events-none z-10" />
        </>
      ) : (
        (skin.tipo === 'Lendária' || skin.tipo === 'Mítica' || isDiaboCarameloId(mapped3D)) && (
          <>
            <span className="w-2 h-2 rounded-full bg-amber-200/85 shadow-[0_0_8px_#fde047] absolute top-3 left-3 sparkle-float pointer-events-none z-10" />
            <Star className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 absolute top-5 right-4 sparkle-float pointer-events-none z-10" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300/85 shadow-[0_0_6px_#fbbf24] absolute bottom-4 right-5 sparkle-float pointer-events-none z-10" />
          </>
        )
      )}

      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={loc.nome}
          className="relative z-10 max-h-[155px] w-auto object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)] transition-transform duration-300 group-hover:scale-105"
          draggable={false}
        />
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center gap-2 h-36">
          <div className="w-8 h-8 border-2 border-amber-400/35 border-t-amber-300 rounded-full animate-spin" />
          <span className="text-[10px] font-black text-amber-200/80 uppercase tracking-wider">
            {tr('Carregando 3D...')}
          </span>
        </div>
      )}
    </div>
  );
};

interface SkinStorePageProps {
  currentUser: User | null;
  onNavigate: (view: 'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop') => void;
  onOpenAuth: () => void;
}

export const SkinStorePage: React.FC<SkinStorePageProps> = ({
  currentUser,
  onNavigate,
  onOpenAuth,
}) => {
  const { lang, intlLocale, tr } = useI18n();
  const [filter, setFilter] = useState<'all' | 'coins' | 'pix' | 'diabo'>('all');
  const [customCoinsInput, setCustomCoinsInput] = useState<string>('');
  const [buyMsg, setBuyMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [checkoutItem, setCheckoutItem] = useState<{
    title: string;
    priceBrl: number;
    tipoItem: 'SKIN' | 'PACOTE_MOEDAS' | 'PASSE_TEMPORADA';
    itemId?: string;
  } | null>(null);
  const [isPixModalOpen, setIsPixModalOpen] = useState(false);

  const rank6Img = useMemo(() => renderProceduralRankEmblem(17), []);
  const rank7Img = useMemo(() => renderProceduralRankEmblem(19), []);

  const [skins, setSkins] = useState<Skin[]>(() => storage.getSkins().filter((s) => s.ativaLoja));
  const [economy, setEconomy] = useState<EconomySettings>(() => storage.getEconomySettings());

  useEffect(() => {
    const refresh = () => {
      setSkins(storage.getSkins().filter((s) => s.ativaLoja));
      setEconomy(storage.getEconomySettings());
    };
    refresh();
    const unsub = storage.subscribe(refresh);
    void storage.syncSkinsFromServer();
    void storage.syncEconomySettingsFromServer();
    return unsub;
  }, []);

  const filteredSkins = skins.filter((skin) => {
    const mapped3D = SKIN_TO_CARAMELO_MAP[skin.id] || skin.id;
    if (filter === 'coins') return !skin.isRealMoneyOnly;
    if (filter === 'pix') return skin.isRealMoneyOnly;
    if (filter === 'diabo') return isDiaboCarameloId(mapped3D);
    return true;
  });

  const diaboCollection = useMemo(
    () =>
      skins.filter((s) => isDiaboCarameloId(SKIN_TO_CARAMELO_MAP[s.id] || s.id)),
    [skins]
  );

  const topRarestSkins = useMemo(() => {
    const preferredIds = ['caramelo_diabo_abissal', 'caramelo_super', 'caramelo_novo2'];
    const found: Array<{ skin: Skin; rankImg: string; label: string }> = [];
    const labels = [
      tr('1º Mais Raro • Mítico'),
      tr('2º Mais Raro • Lendário'),
      tr('3º Mais Raro • Épico'),
    ];
    const imgs = [rank7Img, rank7Img, rank6Img];
    preferredIds.forEach((id, i) => {
      const m = skins.find((s) => s.id === id);
      if (m) found.push({ skin: m, rankImg: imgs[i], label: labels[i] });
    });
    if (found.length < 3) {
      skins
        .filter((s) => !found.some((f) => f.skin.id === s.id))
        .slice(0, 3 - found.length)
        .forEach((extra, idx) => {
          const rarityLabel = RARITY_LABELS[extra.tipo]?.[lang] ?? tr(extra.tipo);
          found.push({
            skin: extra,
            rankImg: idx === 0 ? rank7Img : rank6Img,
            label: `${found.length + 1}º ${tr('Destaque')} • ${rarityLabel}`,
          });
        });
    }
    return found;
  }, [skins, rank6Img, rank7Img, lang, tr]);

  const hasClearedHardcoreForDiabo = () => {
    try {
      if (currentUser?.id && localStorage.getItem(`caramelo_hardcore_cleared_user_${currentUser.id}`) === 'true') {
        return true;
      }
      return (
        localStorage.getItem('caramelo_hardcore_cleared_v1') === 'true' ||
        localStorage.getItem('caramelo_hardcore_cleared_moto_v1') === 'true' ||
        localStorage.getItem('caramelo_hardcore_cleared_caramelo_v1') === 'true'
      );
    } catch {
      return false;
    }
  };

  const handleEquipSkin = (skin: Skin) => {
    const mapped3D = SKIN_TO_CARAMELO_MAP[skin.id] || skin.id;
    const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
    if (isDiaboCarameloId(mapped3D) && !hasClearedHardcoreForDiabo()) {
      sound.playCrash();
      setBuyMsg({
        type: 'error',
        text: tr('🔥 Zere o Modo Hardcore primeiro para usar variações do Caramelo do Mau nos outros modos!'),
      });
      setTimeout(() => setBuyMsg(null), 4500);
      return;
    }
    sound.playUiClick('confirm');
    storage.equipSkin(skin.id);
    saveEquippedCarameloId(mapped3D);
    setBuyMsg({
      type: 'success',
      text: `🐾 ${tr('{name} equipado para a corrida!').replace('{name}', loc.nome)}`,
    });
    setTimeout(() => setBuyMsg(null), 3500);
  };

  const handleBuySkin = (skin: Skin) => {
    sound.playUiClick('tap');
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
    if (skin.isRealMoneyOnly) {
      setCheckoutItem({
        title: `${tr('Skin Exclusiva')}: ${loc.nome}`,
        priceBrl: skin.precoReais || 14.9,
        tipoItem: 'SKIN',
        itemId: skin.id,
      });
      setIsPixModalOpen(true);
      return;
    }

    const res = storage.buySkin(skin.id);
    if (res.success) {
      sound.playWin();
      const mapped3D = SKIN_TO_CARAMELO_MAP[skin.id] || skin.id;
      if (isDiaboCarameloId(mapped3D) && !hasClearedHardcoreForDiabo()) {
        setBuyMsg({
          type: 'success',
          text: `🔥 ${tr('{name} desbloqueado! Já disponível no Modo Hardcore — e nos demais após zerar o Hardcore!').replace('{name}', loc.nome)}`,
        });
      } else {
        saveEquippedCarameloId(mapped3D);
        setBuyMsg({
          type: 'success',
          text: `🎉 ${tr('Parabéns! {name} foi comprado e equipado automaticamente!').replace('{name}', loc.nome)}`,
        });
      }
    } else {
      sound.playCrash();
      setBuyMsg({
        type: 'error',
        text: res.error ? tr(res.error) : tr('Saldo de OssoCoins insuficiente!'),
      });
    }
    setTimeout(() => setBuyMsg(null), 4500);
  };

  const handleBuyCoinPackage = (title: string, priceBrl: number, itemId: string) => {
    sound.playUiClick('tap');
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    setCheckoutItem({
      title,
      priceBrl,
      tipoItem: 'PACOTE_MOEDAS',
      itemId,
    });
    setIsPixModalOpen(true);
  };

  const customCoinsAmount = customCoinsInput
    ? Math.min(9_999_999, Math.max(0, parseInt(customCoinsInput, 10) || 0))
    : 0;
  const customCoinsPriceBrl = ossoCoinsToBrl(customCoinsAmount, economy.ossoCoinBrlValue);
  const canBuyCustomCoins =
    customCoinsAmount >= economy.minCustomCoins && customCoinsPriceBrl >= 0.5;

  const handleBuyCustomCoins = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBuyCustomCoins) return;
    handleBuyCoinPackage(
      `${customCoinsAmount.toLocaleString(intlLocale)} OssoCoins (${tr('Avulso')})`,
      customCoinsPriceBrl,
      `pkg-custom-${customCoinsAmount}`
    );
  };

  const renderSkinCard = (skin: Skin) => {
    const mapped3D = SKIN_TO_CARAMELO_MAP[skin.id] || skin.id;
    const isDiabo = isDiaboCarameloId(mapped3D);
    const isOwned = Boolean(currentUser?.inventarioSkinIds.includes(skin.id));
    const isEquipped = currentUser?.skinEquipadaId === skin.id;
    const styleInfo = getSkinAuraClasses(skin, mapped3D);
    const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
    const rarityLabel = RARITY_LABELS[skin.tipo]?.[lang] ?? tr(skin.tipo);

    const cost = getSkinPurchaseCost(skin);
    const coinImg =
      cost.denom === 'n100'
        ? '/images/coins/coin_100.png'
        : cost.denom === 'n50'
        ? '/images/coins/coin_50.png'
        : '/images/coins/coin_10.png';
    const hasPromo = Boolean(
      skin.emPromocao &&
        skin.descontoPercentual &&
        cost.displayTotalOssoCoins < cost.originalTotalOssoCoins
    );

    return (
      <div
        key={skin.id}
        className={`group rio-emerald-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 border-2 transition-all hover:-translate-y-1 ${
          isEquipped
            ? 'border-amber-300 ring-2 ring-amber-300/75 shadow-[0_0_26px_rgba(250,204,21,0.3)]'
            : styleInfo.cardGlow
        }`}
      >
        {/* Header da Skin (sem nada flutuando sobre botões) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-black uppercase tracking-wider ${styleInfo.badge}`}
            >
              {rarityLabel}
            </span>

            {isDiabo ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-950/90 border border-red-400/60 text-[10px] font-black text-red-200 uppercase">
                <Flame className="w-3 h-3 text-orange-400" />
                <span>{tr('Caramelo do Mau')}</span>
              </span>
            ) : hasPromo ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-stone-950 text-[10px] font-black uppercase">
                <Tag className="w-3 h-3" />
                <span>-{skin.descontoPercentual}% OFF</span>
              </span>
            ) : null}
          </div>

          {/* Retrato 3D com Brilho Atrás */}
          <div className="h-44 rounded-2xl border border-amber-400/35 bg-[#02120a] overflow-hidden shadow-inner">
            <Caramelo3DCardImage skin={skin} />
          </div>

          <div className="space-y-1">
            <h3 className="font-display-rio text-lg sm:text-xl text-amber-200 leading-tight">
              {loc.nome}
            </h3>
            <p className="text-xs text-emerald-100/80 leading-relaxed line-clamp-2 font-medium">
              {loc.descricao}
            </p>
            {isDiabo && (
              <p className="text-[11px] text-orange-300 font-bold pt-0.5 flex items-center gap-1">
                <Flame className="w-3 h-3 flex-shrink-0" />
                <span>{tr('Liberado direto no Hardcore • demais modos ao zerar')}</span>
              </p>
            )}
            {skin.desbloqueioPorConquista && !isDiabo && (
              <p className="text-[11px] text-amber-300 font-bold pt-0.5 flex items-center gap-1">
                <Trophy className="w-3 h-3 flex-shrink-0" />
                <span>{tr(skin.desbloqueioPorConquista)}</span>
              </p>
            )}
            <div className="pt-1 flex items-center gap-1.5 text-[11px] font-black text-amber-200/95">
              {skin.isRealMoneyOnly ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-950/75 border border-emerald-400/40 text-emerald-200">
                  R$ {(skin.precoReais || 14.9).toFixed(2)} (PIX)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-950/70 border border-amber-400/35 text-amber-200">
                  <img src={coinImg} alt="OssoCoin" className="w-3.5 h-3.5 object-contain" />
                  {hasPromo && (
                    <span className="line-through opacity-60 text-[10px]">
                      {cost.originalTotalOssoCoins.toLocaleString(intlLocale)}
                    </span>
                  )}
                  <span>
                    {cost.displayTotalOssoCoins === 0
                      ? tr('Grátis')
                      : `${cost.displayTotalOssoCoins.toLocaleString(intlLocale)} OssoCoins`}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Barra de Ação (Separada em baixo) */}
        <div className="flex items-center gap-2 pt-1">
          {isEquipped ? (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-300 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{tr('EQUIPADO NO JOGO')}</span>
            </button>
          ) : isOwned ? (
            <>
              <button
                type="button"
                onClick={() => handleEquipSkin(skin)}
                className="flex-1 py-2.5 px-3 rounded-xl rio-cta-green font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{tr('EQUIPAR SKIN')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                title={tr('Ver no Guarda-Roupa')}
                className="py-2.5 px-3 rounded-xl rio-cta-dark text-xs font-black flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleBuySkin(skin)}
              className="w-full py-2.5 px-3 rounded-xl rio-cta-gold text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {skin.isRealMoneyOnly ? (
                <span>{tr('COMPRAR')} R$ {(skin.precoReais || 14.9).toFixed(2)} (PIX)</span>
              ) : (
                <span className="flex items-center justify-center gap-1.5 flex-wrap">
                  <span>{tr('COMPRAR')} •</span>
                  <img src={coinImg} alt="OssoCoin" className="w-4 h-4 object-contain" />
                  {hasPromo && (
                    <span className="line-through opacity-65 text-[10px]">
                      {cost.originalTotalOssoCoins.toLocaleString(intlLocale)}
                    </span>
                  )}
                  <span>{cost.displayTotalOssoCoins.toLocaleString(intlLocale)}</span>
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#03140b] text-stone-100 select-none">
      {/* ===================================================================
          BANNER TOPO DA LOJA (MASCOTE RECRIADO + SALDO DE OSSOCOINS)
         =================================================================== */}
      <section className="relative w-full overflow-hidden border-b border-amber-400/35 bg-[#02190c]">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/images/shop/caramelo_rei_loja.jpg"
            alt={tr('Mascote Caramelo Loja')}
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#02190c] via-[#032111]/80 to-[#02180c]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#03140b] via-transparent to-[#02140a]/45" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Título da Loja */}
          <div className="flex items-start gap-4 max-w-xl">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl rio-rustic-plaque flex items-center justify-center flex-shrink-0">
              <ShoppingBag className="w-7 h-7 sm:w-8 sm:h-8 text-amber-200" />
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-amber-300">
                <Crown className="w-3.5 h-3.5" />
                <span>{tr('Garagem & Boutique Oficial')}</span>
              </span>
              <h1 className="font-display-rio text-3xl sm:text-5xl text-white rio-text-stroke leading-none">
                {tr('Skins Exclusivas')} <span className="text-amber-300">{tr('& Pacotes')}</span>
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 font-medium leading-relaxed">
                {tr(
                  'Personalize o Caramelo com visuais lendários, edições do Caramelo do Mau e efeitos brilhantes para dominar a quebrada!'
                )}
              </p>
            </div>
          </div>

          {/* Box Saldo de OssoCoins à Direita */}
          <div className="rio-emerald-board rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 w-full lg:w-auto lg:min-w-[330px]">
            <div className="flex items-center gap-3">
              <img
                src="/images/coins/coin_stack_200.png"
                alt="OssoCoins"
                className="w-12 h-12 object-contain drop-shadow-lg flex-shrink-0"
              />
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-200/80">
                  {tr('Saldo de OssoCoins')}
                </div>
                <div className="font-display-rio text-xl sm:text-2xl text-amber-300 leading-tight">
                  {currentUser
                    ? isInfiniteMoneyUser(currentUser)
                      ? '∞ OssoCoins'
                      : `${currentUser.ossoCoins.toLocaleString(intlLocale)} OssoCoins`
                    : '0 OssoCoins'}
                </div>
                {currentUser ? (
                  <p className="text-[10px] text-emerald-200/75 font-semibold mt-0.5">
                    {tr('Você pode recarregar mais moedas abaixo!')}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="text-xs font-black text-amber-300 hover:underline cursor-pointer mt-0.5"
                  >
                    {tr('Entre na conta para comprar →')}
                  </button>
                )}
              </div>
            </div>

            <a
              href="#pacotes-pix"
              onClick={() => sound.playClick()}
              title={tr('Ir para Pacotes PIX')}
              className="w-10 h-10 rounded-xl rio-cta-gold !shadow-[0_3px_0_#78350f] flex items-center justify-center flex-shrink-0 cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[3]" />
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {buyMsg && (
          <div
            className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-black text-center shadow-lg ${
              buyMsg.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                : 'bg-red-950/90 border-red-400 text-red-200'
            }`}
          >
            {buyMsg.text}
          </div>
        )}

        {/* ===================================================================
            RECARGA DE OSSOCOINS (PIX INSTANTÂNEO)
           =================================================================== */}
        <section id="pacotes-pix" className="rio-emerald-board rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-400/25 pb-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Flame className="w-5 h-5 text-amber-300" />
              <h2 className="font-display-rio text-xl sm:text-2xl text-white">
                {tr('Recarga de OssoCoins')} <span className="text-amber-300">({tr('PIX Instantâneo')})</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/40 text-[11px] font-black text-amber-200">
                1 OssoCoin = {formatBrl(economy.ossoCoinBrlValue)}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-[11px] font-black text-emerald-200 self-start sm:self-auto">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>{tr('Pagamento 100% Seguro')}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {economy.packages
              .filter((pkg) => pkg.ativo)
              .map((pkg) => {
                const amountLabel = `${pkg.ossoCoins.toLocaleString(intlLocale)} OssoCoins`;
                return (
              <div
                key={pkg.id}
                className="rio-emerald-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 border border-amber-400/45 hover:border-amber-300 transition-colors"
              >
                <div className="space-y-3 text-center">
                  <div className="flex justify-start">
                    <span
                      className={`px-3 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shadow ${pkg.tagClass || 'bg-amber-400 text-stone-950'}`}
                    >
                      {tr(pkg.tag)}
                    </span>
                  </div>

                  <div className="h-24 flex items-center justify-center relative">
                    <div className="absolute inset-0 legendary-aura-gold opacity-50 pointer-events-none" />
                    <img
                      src={pkg.imagemUrl || '/images/coins/coin_stack_10.png'}
                      alt={amountLabel}
                      className="relative z-10 h-20 w-auto object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.8)]"
                      draggable={false}
                    />
                  </div>

                  <div>
                    <div className="font-display-rio text-2xl text-amber-300">{amountLabel}</div>
                    <p className="text-xs text-emerald-100/80 mt-1 font-medium">{tr(pkg.descricao)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-emerald-400/20">
                  <span className="font-display-rio text-xl text-white">{formatBrl(pkg.precoReais)}</span>
                  <button
                    type="button"
                    onClick={() => handleBuyCoinPackage(tr(pkg.titulo), pkg.precoReais, pkg.id)}
                    className="px-4 py-2 rounded-xl rio-cta-gold text-xs font-black cursor-pointer flex items-center gap-1.5"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>{tr('COMPRAR PIX')}</span>
                  </button>
                </div>
              </div>
                );
              })}
          </div>

          {/* Compra Avulsa de OssoCoins (quantidade digitada pelo jogador) */}
          <form
            onSubmit={handleBuyCustomCoins}
            className="rio-emerald-card rounded-2xl p-4 sm:p-5 border border-amber-400/45 hover:border-amber-300 transition-colors space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-3 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shadow bg-emerald-500 text-stone-950">
                  {tr('COMPRA AVULSA')}
                </span>
                <h3 className="font-display-rio text-lg text-amber-300">
                  {tr('Escolha quantos OssoCoins quiser')}
                </h3>
              </div>
              <span className="text-xs text-emerald-100/75 font-medium">
                {tr('Digite a quantidade para calcular o valor em reais na hora')} ({tr('mín.')} {economy.minCustomCoins})
              </span>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <label className="flex-1 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#03190c]/90 border border-emerald-500/45 focus-within:border-amber-400 transition-colors shadow-inner cursor-text">
                <img
                  src={
                    customCoinsAmount >= 100
                      ? '/images/coins/coin_stack_100.png'
                      : '/images/coins/coin_stack_10.png'
                  }
                  alt="OssoCoins"
                  className="h-9 w-auto object-contain drop-shadow"
                  draggable={false}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={customCoinsInput}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 7);
                    setCustomCoinsInput(digitsOnly);
                  }}
                  placeholder={tr('Digite a quantidade (ex: 100)')}
                  aria-label={tr('Quantidade de OssoCoins avulso')}
                  className="w-full min-w-0 bg-transparent text-amber-300 font-display-rio text-xl sm:text-2xl placeholder:text-emerald-200/40 placeholder:font-sans placeholder:text-sm outline-none"
                />
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-200/80 whitespace-nowrap">
                  OssoCoins
                </span>
              </label>

              <div className="flex items-center justify-between lg:justify-end gap-4 pt-2 lg:pt-0 border-t lg:border-t-0 border-emerald-400/20">
                <div className="text-left lg:text-right">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-200/70">
                    {tr('Total em Reais')}
                  </span>
                  <span className="font-display-rio text-2xl text-white">
                    {formatBrl(customCoinsPriceBrl)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={!canBuyCustomCoins}
                  className="px-5 py-3 rounded-xl rio-cta-gold text-xs font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>{tr('COMPRAR PIX')}</span>
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* ===================================================================
            TOP 3 CARAMELOS MAIS RAROS (BRILHO ATRÁS DOS LENDÁRIOS)
           =================================================================== */}
        <section className="rio-emerald-board rounded-3xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-400/25 pb-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-300" />
              <h2 className="font-display-rio text-xl sm:text-2xl text-white">
                {tr('Top 3 Caramelos')} <span className="text-amber-300">{tr('Mais Raros da Garagem')}</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setFilter('all');
                document.getElementById('catalogo-skins')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-3.5 py-1.5 rounded-xl rio-cta-gold !shadow-[0_3px_0_#78350f] text-xs font-black flex items-center gap-1 cursor-pointer self-start sm:self-auto"
            >
              <span>{tr('Ver todos os itens')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {topRarestSkins.map(({ skin, rankImg, label }) => {
              const isOwned = Boolean(currentUser?.inventarioSkinIds.includes(skin.id));
              const loc = getLocalizedStoreSkin(skin.id, skin.nome, skin.descricao, lang);
              const cost = getSkinPurchaseCost(skin);
              const priceLabel = skin.isRealMoneyOnly
                ? `R$ ${(skin.precoReais || 14.9).toFixed(2)} (PIX)`
                : `${cost.displayTotalOssoCoins.toLocaleString(intlLocale)} OssoCoins`;
              return (
                <div
                  key={skin.id}
                  className="group rio-emerald-card rounded-2xl p-4 flex flex-col justify-between gap-3 border-2 border-amber-400/50"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/50 border border-amber-400/45 text-[10px] font-black text-amber-200 uppercase">
                        <img src={rankImg} alt="" className="w-4 h-4 object-contain" />
                        <span>{label}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-950/80 border border-amber-400/40 text-[10px] font-black text-amber-200">
                        {priceLabel}
                      </span>
                    </div>

                    <div className="h-44 rounded-2xl border border-amber-400/40 bg-[#02120a] overflow-hidden">
                      <Caramelo3DCardImage skin={skin} />
                    </div>

                    <div>
                      <h3 className="font-display-rio text-xl text-amber-300">{loc.nome}</h3>
                      <p className="text-xs text-emerald-100/80 line-clamp-2 mt-0.5 font-medium">
                        {loc.descricao}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => (isOwned ? handleEquipSkin(skin) : handleBuySkin(skin))}
                    className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      isOwned ? 'rio-cta-green' : 'rio-cta-gold'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isOwned ? tr('Equipar Agora') : `${tr('Garantir Skin')} • ${priceLabel}`}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===================================================================
            COLEÇÃO CARAMELO DO MAU (SKINS INFERNAIS EXCLUSIVAS)
           =================================================================== */}
        {diaboCollection.length > 0 && (
          <section
            className="rounded-3xl p-5 sm:p-7 space-y-5 border-2 border-red-500/60 shadow-[0_14px_34px_rgba(0,0,0,0.6)]"
            style={{
              background:
                'linear-gradient(165deg, rgba(69, 10, 10, 0.86) 0%, rgba(18, 12, 8, 0.96) 55%, rgba(6, 22, 14, 0.98) 100%)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-red-400/30 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-red-500 to-orange-700 border-2 border-amber-300 flex items-center justify-center flex-shrink-0 shadow-lg">
                  <Flame className="w-6 h-6 text-amber-200" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-orange-300">
                    {tr('Edição Especial Hardcore')}
                  </span>
                  <h2 className="font-display-rio text-2xl sm:text-3xl text-white rio-text-stroke">
                    {tr('Coleção Caramelo do Mau')}
                  </h2>
                </div>
              </div>
              <p className="text-xs text-amber-100/80 max-w-sm font-medium">
                {tr(
                  'Inclui apenas Caramelo do Mau e Caramelo Brasa Negra com asas, baforada de fogo e efeitos de partículas pretas. Zere o Hardcore para correr com elas em qualquer mapa!'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-4xl mx-auto">
              {diaboCollection.map(renderSkinCard)}
            </div>
          </section>
        )}

        {/* ===================================================================
            CATÁLOGO COMPLETO DE SKINS COM FILTROS
           =================================================================== */}
        <section id="catalogo-skins" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display-rio text-2xl sm:text-3xl text-white rio-text-stroke">
              {tr('Catálogo Completo da Quebrada')}
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all' as const, label: tr('Todas') },
                { id: 'coins' as const, label: tr('Com OssoCoins') },
                { id: 'pix' as const, label: tr('VIP PIX') },
                { id: 'diabo' as const, label: `🔥 ${tr('Caramelo do Mau')}` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setFilter(tab.id);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    filter === tab.id
                      ? 'rio-cta-gold !shadow-[0_3px_0_#78350f]'
                      : 'rio-cta-dark'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredSkins.map(renderSkinCard)}
          </div>
        </section>
      </div>

      {/* PIX CHECKOUT MODAL */}
      <PixCheckoutModal
        isOpen={isPixModalOpen}
        onClose={() => setIsPixModalOpen(false)}
        item={checkoutItem}
        currentUser={currentUser}
        onSuccess={() => {
          setBuyMsg({
            type: 'success',
            text: tr('🎉 Pagamento PIX aprovado com sucesso via Banco Asaas!'),
          });
          setTimeout(() => setBuyMsg(null), 5000);
        }}
      />
    </div>
  );
};
