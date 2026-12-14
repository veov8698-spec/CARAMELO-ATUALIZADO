import React, { useEffect, useState } from 'react';
import { X, Check, Lock } from 'lucide-react';
import {
  MAX_REVIVE_STOCK,
  POWER_UPS_CATALOG,
  getPowerMaxStock,
  type PowerInventoryMap,
  type PowerUpId,
  type PowerUpSpec,
} from '../../game/powersCatalog';
import { PowerUpArtwork } from './PowerUpArtwork';
import { sound } from '../../services/soundEffects';
import { getLocalizedPower, useI18n } from '../../i18n';

interface PowersShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  userCoins: number;
  isInfiniteCoins: boolean;
  inventory: PowerInventoryMap;
  onBuyPower: (powerId: PowerUpId) => boolean;
}

/**
 * Loja de Poderes Especiais do Menu Principal.
 * Permite comprar cargas consumíveis (máximo de 5 ativações por gameplay) de Imunidade, Ímã de Moedas e Resgate de Helicóptero.
 */
export const PowersShopModal: React.FC<PowersShopModalProps> = ({
  isOpen,
  onClose,
  userCoins,
  isInfiniteCoins,
  inventory,
  onBuyPower,
}) => {
  const { lang, intlLocale, tr } = useI18n();
  const [justBoughtId, setJustBoughtId] = useState<PowerUpId | null>(null);
  const [deniedId, setDeniedId] = useState<PowerUpId | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playUiClick('back');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePurchase = (spec: PowerUpSpec) => {
    const ok = onBuyPower(spec.id);
    if (ok) {
      sound.playPowerActivateSfx(spec.id);
      setJustBoughtId(spec.id);
      window.setTimeout(() => {
        setJustBoughtId((cur) => (cur === spec.id ? null : cur));
      }, 950);
    } else {
      sound.playCrash();
      setDeniedId(spec.id);
      window.setTimeout(() => {
        setDeniedId((cur) => (cur === spec.id ? null : cur));
      }, 950);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          sound.playUiClick('back');
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label={tr('Loja de Poderes Especiais')}
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[26px] p-1.5 bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] border-[3.5px] border-[#1f0901] shadow-[0_18px_48px_rgba(0,0,0,0.92)]">
        <div className="relative rounded-[20px] bg-gradient-to-b from-[#fffbeb] via-[#fef3c7] to-[#fde68a] border-[2.5px] border-[#1f0901] p-3.5 sm:p-6">
          {/* Header Vibrante Super Caramelo */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b-[2.5px] border-[#d97706]/40">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#0ea5e9] border-[3px] border-[#1f0901] shadow-[0_4px_0_#1f0901] flex items-center justify-center flex-shrink-0">
                <img
                  src="/images/powers/shop_icon.jpg"
                  alt=""
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              </div>
              <div>
                <h2
                  className="font-fun font-black text-xl sm:text-3xl text-[#f97316] uppercase tracking-wide leading-none"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3.5px #1f0901',
                    textShadow: '0 2.5px 0 #1f0901',
                  }}
                >
                  {tr('LOJA DE PODERES')}
                </h2>
                <p className="text-[11px] sm:text-xs font-extrabold text-[#78350f] mt-1">
                  {tr('Poderes consumíveis para virar o jogo • Limite de 5 poderes no total na gameplay!')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              {/* Saldo Atual de OssoCoins */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#fff7ed] to-[#fed7aa] border-[2.5px] border-[#1f0901] shadow-[0_3px_0_#1f0901]">
                <img
                  src="/images/coins/coin_50.png"
                  alt="OssoCoin"
                  className="w-7 h-7 object-contain drop-shadow"
                  draggable={false}
                />
                <span
                  className="font-fun font-black text-base sm:text-xl text-[#fde047] tabular-nums"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3px #1f0901',
                  }}
                >
                  {isInfiniteCoins ? '∞' : userCoins.toLocaleString(intlLocale)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playUiClick('back');
                  onClose();
                }}
                aria-label={tr('Fechar Loja de Poderes')}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-b from-[#fb7185] via-[#ef4444] to-[#b91c1c] border-[2.5px] border-[#1f0901] shadow-[0_4px_0_#1f0901] flex items-center justify-center text-white hover:scale-105 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[3]" />
              </button>
            </div>
          </div>

          {/* Grid dos Poderes Especiais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 mt-4">
            {POWER_UPS_CATALOG.map((spec) => {
              const locSpec = getLocalizedPower(spec, lang);
              const ownedCount = inventory[spec.id] ?? 0;
              const maxAllowedStock = getPowerMaxStock(spec.id);
              const isAtMaxStock = ownedCount >= maxAllowedStock;
              const canAfford = isInfiniteCoins || userCoins >= spec.price;
              const isJustBought = justBoughtId === spec.id;
              const isDenied = deniedId === spec.id;

              return (
                <div
                  key={spec.id}
                  className={`relative rounded-2xl p-[3px] border-[3px] border-[#1f0901] bg-gradient-to-b ${spec.accentGradient} shadow-[0_6px_0_#1f0901] flex flex-col transition-transform duration-200 ${
                    isJustBought ? 'scale-[1.03]' : isDenied ? 'animate-bounce' : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div className="relative h-full rounded-[13px] bg-gradient-to-b from-white via-[#fffbeb] to-[#fef3c7] border-2 border-[#1f0901] p-3.5 sm:p-4 flex flex-col justify-between">
                    {/* Topo: Badge de Duração + Indicação Clara de Disponibilidade / Estoque */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#0284c7] to-[#2563eb] border-2 border-[#1f0901] font-fun font-black text-[10px] text-white uppercase tracking-wider shadow-sm">
                        {locSpec.badgeText}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border-2 border-[#1f0901] font-fun font-black text-[10px] uppercase tracking-wider shadow-sm ${
                          ownedCount > 0
                            ? 'bg-gradient-to-r from-[#fde047] to-[#f59e0b] text-[#1f0901]'
                            : 'bg-[#e7e5e4] text-[#57534e]'
                        }`}
                      >
                        {spec.id === 'revive'
                          ? `${tr('ESTOQUE')} ${ownedCount}/${MAX_REVIVE_STOCK}`
                          : ownedCount > 0
                          ? `${tr('DISPONÍVEL')} ×${ownedCount}`
                          : tr('SEM CARGAS')}
                      </span>
                    </div>

                    {/* Ilustração Cartoon Centralizada */}
                    <div className="my-3.5 flex items-center justify-center">
                      <div
                        className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl flex items-center justify-center border-[3px] border-[#1f0901] shadow-[inset_0_4px_0_rgba(255,255,255,0.65),0_5px_0_#1f0901] bg-gradient-to-b from-[#e0f2fe] via-[#bae6fd] to-[#fde68a]"
                      >
                        <PowerUpArtwork powerId={spec.id} className="w-20 h-20 sm:w-24 sm:h-24 cartoon-icon-float drop-shadow-[0_4px_4px_rgba(0,0,0,0.45)]" />
                      </div>
                    </div>

                    {/* Nome + Descrição */}
                    <div className="text-center mb-3.5">
                      <h3
                        className="font-fun font-black text-base sm:text-lg text-white uppercase tracking-wide leading-tight"
                        style={{
                          paintOrder: 'stroke fill',
                          WebkitTextStroke: '3px #1f0901',
                        }}
                      >
                        {locSpec.name}
                      </h3>
                      <p className="text-xs font-bold text-[#451a03] leading-snug mt-1.5">
                        {locSpec.description}
                      </p>
                      <span className="inline-block mt-1.5 text-[10px] font-black uppercase text-[#9a3412] bg-[#ffedd5] border border-[#fdba74] px-2 py-0.5 rounded-md">
                        {spec.id === 'revive'
                          ? `${tr('Uso automático ao morrer • Máx')} ${MAX_REVIVE_STOCK}`
                          : spec.id === 'helicopter'
                          ? `${tr('Apenas Moto • Fora do Inferno • Limite 5/gameplay • Tecla')} ${spec.hotkey}`
                          : spec.id === 'magnet'
                          ? `${tr('Apenas Moto • Limite 5 usos na gameplay • Tecla')} ${spec.hotkey}`
                          : `${tr('Moto & Caramelo • Limite 5 usos na gameplay • Tecla')} ${spec.hotkey}`}
                      </span>
                    </div>

                    {/* Botão de Compra Cartoon */}
                    <button
                      type="button"
                      onClick={() => handlePurchase(spec)}
                      className={`w-full py-2.5 px-3 rounded-xl border-[3px] border-[#1f0901] font-fun font-black text-sm uppercase tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer active:translate-y-0.5 ${
                        isAtMaxStock
                          ? 'bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-white shadow-[0_4px_0_#1f0901]'
                          : isJustBought
                          ? 'bg-gradient-to-b from-[#60a5fa] to-[#2563eb] text-white shadow-[0_4px_0_#1f0901]'
                          : canAfford
                          ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] text-[#1f0901] shadow-[0_4px_0_#1f0901] hover:brightness-105'
                          : 'bg-gradient-to-b from-[#d6d3d1] to-[#a8a29e] text-[#44403c] shadow-[0_3px_0_#1f0901]'
                      }`}
                    >
                      {isAtMaxStock ? (
                        <>
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>{tr('LIMITE MÁXIMO')} ({maxAllowedStock}/{maxAllowedStock})</span>
                        </>
                      ) : isJustBought ? (
                        <>
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>{tr('COMPRADO! (+1)')}</span>
                        </>
                      ) : canAfford ? (
                        <>
                          <img
                            src="/images/coins/coin_50.png"
                            alt=""
                            className="w-5 h-5 object-contain"
                            draggable={false}
                          />
                          <span>
                            {tr('COMPRAR')} • {spec.price}
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>{tr('FALTAM OSSO COINS')} ({spec.price})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
