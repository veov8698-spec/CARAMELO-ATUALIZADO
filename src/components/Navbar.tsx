import React from 'react';
import {
  Shield,
  LogOut,
  Coins,
  User as UserIcon,
} from 'lucide-react';
import {
  NavHomeCartoonIcon,
  NavShopCartoonIcon,
  NavTrophyCartoonIcon,
  NavDownloadCartoonIcon,
  NavMegaphoneCartoonIcon,
  NavGamepadCartoonIcon,
  NavSoundCartoonIcon,
  NavLoginCartoonIcon,
} from './common/BrazilianCartoonIcons';
import { User } from '../types';
import { sound } from '../services/soundEffects';
import { storage, isInfiniteMoneyUser } from '../services/storageService';
import { ProfilePhotoSelectorModal } from './player/ProfilePhotoSelectorModal';
import { LANGUAGE_OPTIONS, type AppLanguage, useI18n } from '../i18n';

interface NavbarProps {
  currentUser: User | null;
  activeView: string;
  onNavigate: (view: 'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop' | 'developers') => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenMarketing?: () => void;
  onOpenPWAInstall?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  activeView,
  onNavigate,
  onOpenAuth,
  onLogout,
  onOpenMarketing,
  onOpenPWAInstall,
}) => {
  const { lang, setLang, intlLocale, tr } = useI18n();
  const [soundEnabled, setSoundEnabled] = React.useState(sound.enabled);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = React.useState(false);
  const [logoImgError, setLogoImgError] = React.useState(false);

  const toggleSound = () => {
    const next = sound.toggleMute();
    setSoundEnabled(next);
    if (next) sound.playUiClick('confirm');
  };

  const isStaff = Boolean(
    currentUser && (currentUser.role === 'admin' || currentUser.role === 'root')
  );
  const hasInfiniteCoins = isInfiniteMoneyUser(currentUser);
  const resolvedAvatarUrl = currentUser ? storage.getResolvedProfilePhoto(currentUser) : null;

  return (
    <>
      <header
        className="sticky top-0 z-40 rio-pill-dock text-stone-100 select-none"
        style={{ transform: 'translateZ(0)' }}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 relative">
          {/* Marca (Lado Esquerdo — isolada e sem transbordamento para nunca sobrepor botões) */}
          <button
            type="button"
            onClick={() => {
              sound.playBark();
              onNavigate('home');
            }}
            className="flex items-center gap-2 cursor-pointer group flex-shrink-0 text-left overflow-hidden max-w-[180px] sm:max-w-[220px]"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 p-0.5 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.55)] group-hover:scale-105 transition-transform overflow-hidden border-2 border-amber-200 flex-shrink-0">
              {!logoImgError ? (
                <img
                  src="/menu/caramelo_dog.png"
                  alt="Caramelo Run"
                  className="w-full h-full object-contain drop-shadow"
                  onError={() => setLogoImgError(true)}
                />
              ) : (
                <span className="text-lg">🐕</span>
              )}
            </div>
            <div className="min-w-0 flex flex-col justify-center">
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span className="font-display-rio text-sm sm:text-base text-amber-300 tracking-wide rio-text-stroke">
                  CARAMELO
                </span>
                <span className="font-display-rio text-sm sm:text-base text-white tracking-wide rio-text-stroke">
                  RUN
                </span>
                <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-black text-emerald-300 leading-none">
                  3D
                </span>
              </div>
              <span className="hidden xl:block text-[9px] font-bold uppercase tracking-widest text-emerald-200/75 leading-none mt-0.5">
                {tr('Quebrada Edition')}
              </span>
            </div>
          </button>

          {/* Navegação Principal (Desktop Pill Verde-Ouro) */}
          <nav
            aria-label={tr('Navegação principal')}
            className="hidden md:flex items-center gap-1 bg-[#03190d]/90 p-1 rounded-2xl border border-amber-400/30 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)] flex-shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('home');
              }}
              className={`px-2.5 lg:px-3.5 py-1.5 rounded-xl text-xs font-black border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === 'home'
                  ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                  : 'border-transparent bg-transparent text-emerald-100 hover:text-white hover:bg-emerald-900/60'
              }`}
            >
              <NavHomeCartoonIcon className="w-4 h-4 flex-shrink-0" />
              <span>{tr('Início')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('shop');
              }}
              className={`px-2.5 lg:px-3.5 py-1.5 rounded-xl text-xs font-black border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === 'shop'
                  ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                  : 'border-transparent bg-transparent text-emerald-100 hover:text-white hover:bg-emerald-900/60'
              }`}
            >
              <NavShopCartoonIcon className="w-4 h-4 flex-shrink-0" />
              <span>{tr('Loja')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('leaderboard');
              }}
              className={`px-2.5 lg:px-3.5 py-1.5 rounded-xl text-xs font-black border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === 'leaderboard'
                  ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                  : 'border-transparent bg-transparent text-emerald-100 hover:text-white hover:bg-emerald-900/60'
              }`}
            >
              <NavTrophyCartoonIcon className="w-4 h-4 flex-shrink-0" />
              <span>{tr('Ranking')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('developers');
              }}
              className={`px-2.5 lg:px-3.5 py-1.5 rounded-xl text-xs font-black border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === 'developers'
                  ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                  : 'border-transparent bg-transparent text-emerald-100 hover:text-white hover:bg-emerald-900/60'
              }`}
            >
              <span>{tr('Desenvolvedores')}</span>
            </button>

            {onOpenPWAInstall && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenPWAInstall();
                }}
                title={tr('Instalar App')}
                className="px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-black rio-cta-green !shadow-[0_2px_0_#052e16] cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <NavDownloadCartoonIcon className="w-4 h-4 flex-shrink-0" />
                <span className="hidden xl:inline">{tr('Baixar App')}</span>
              </button>
            )}

            {onOpenMarketing && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenMarketing();
                }}
                title={tr('Anuncie no Jogo')}
                className="px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-black text-amber-200 bg-amber-950/60 hover:bg-amber-900/70 border border-amber-400/35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <NavMegaphoneCartoonIcon className="w-4 h-4 flex-shrink-0" />
                <span className="hidden xl:inline">{tr('Anuncie')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('game');
              }}
              className={`px-3 xl:px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === 'game'
                  ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                  : 'bg-gradient-to-b from-amber-400 to-amber-600 text-stone-950 border-2 border-amber-200 hover:brightness-105 shadow-md transition-transform'
              }`}
            >
              <NavGamepadCartoonIcon className="w-4 h-4 flex-shrink-0" />
              <span>{tr('Jogar')}</span>
            </button>

            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onNavigate('admin');
                }}
                title={tr('Painel Root / Admin')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                  activeView === 'admin'
                    ? 'bg-red-600 text-white border-red-300'
                    : 'text-red-300 hover:bg-red-950/60 border-red-500/30'
                }`}
              >
                <Shield className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="hidden xl:inline">Root</span>
              </button>
            )}
          </nav>

          {/* Ações Direita: Idioma, Áudio, Saldo OssoCoins e Perfil/Login */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {/* Pílula compacta de 4 idiomas (Desktop) + Seletor compacto (Mobile) */}
            <div
              className="hidden sm:flex items-center bg-[#03190d]/90 border border-amber-400/35 rounded-xl p-0.5 gap-0.5 flex-shrink-0"
              role="group"
              aria-label={tr('Idioma do Jogo')}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`navbar-lang-${opt.id}`}
                  onClick={() => {
                    sound.playUiClick('tap');
                    setLang(opt.id);
                  }}
                  title={opt.nativeLabel}
                  className={`px-1.5 py-1 rounded-lg text-[10px] font-black leading-none cursor-pointer transition-all ${
                    lang === opt.id
                      ? 'bg-amber-400 text-stone-950 shadow-sm'
                      : 'text-emerald-100/80 hover:text-white hover:bg-emerald-900/60'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <select
              aria-label={tr('Idioma do Jogo')}
              data-testid="navbar-lang-select-mobile"
              value={lang}
              onChange={(e) => {
                sound.playUiClick('tap');
                setLang(e.target.value as AppLanguage);
              }}
              className="sm:hidden h-9 px-1.5 rounded-xl rio-cta-dark text-[11px] font-black text-amber-200 border border-amber-400/40 cursor-pointer flex-shrink-0"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#03190d] text-white">
                  {opt.flag} {opt.shortLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? tr('Silenciar áudio') : tr('Ativar áudio')}
              title={soundEnabled ? tr('Som ligado') : tr('Som desligado')}
              className="w-9 h-9 rounded-xl rio-cta-dark flex items-center justify-center cursor-pointer flex-shrink-0"
            >
              <NavSoundCartoonIcon enabled={soundEnabled} className="w-5 h-5" />
            </button>

            {currentUser ? (
              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onNavigate('shop');
                  }}
                  title={tr('Ir para Loja e Recarga de OssoCoins')}
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#041d10] border border-amber-400/50 hover:border-amber-300 text-xs font-black text-amber-300 shadow-inner cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                  <span className="font-mono">
                    {hasInfiniteCoins ? '∞' : currentUser.ossoCoins.toLocaleString(intlLocale)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setIsPhotoModalOpen(true);
                  }}
                  title={tr('Alterar foto de perfil')}
                  className="w-9 h-9 rounded-xl overflow-hidden border-2 border-amber-400/80 bg-[#052314] flex items-center justify-center shadow hover:scale-105 transition-transform cursor-pointer flex-shrink-0"
                >
                  {resolvedAvatarUrl ? (
                    <img
                      src={resolvedAvatarUrl}
                      alt={currentUser.nickname}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-amber-300" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onNavigate('profile');
                  }}
                  title={`${tr('Perfil de')} @${currentUser.nickname}`}
                  className={`hidden xl:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap ${
                    activeView === 'profile'
                      ? 'rio-cta-gold !shadow-[0_2px_0_#78350f]'
                      : 'rio-cta-dark'
                  }`}
                >
                  <span className="max-w-[96px] truncate">@{currentUser.nickname}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onLogout();
                  }}
                  title={tr('Sair da conta')}
                  aria-label={tr('Sair da conta')}
                  className="w-9 h-9 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-400/35 text-red-200 flex items-center justify-center cursor-pointer flex-shrink-0 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenAuth();
                }}
                className="px-3 sm:px-4 py-1.5 rounded-xl text-xs font-black rio-cta-gold !shadow-[0_3px_0_#78350f] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <NavLoginCartoonIcon className="w-4 h-4 flex-shrink-0" />
                <span>{tr('Entrar')}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Dock Mobile Inferior */}
      <nav
        aria-label={tr('Navegação mobile')}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 rio-pill-dock border-t-2 border-amber-400/40 border-b-0 px-2 py-1.5"
      >
        <div className="max-w-md mx-auto flex items-center justify-around gap-1">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onNavigate('home');
            }}
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-all ${
              activeView === 'home' ? 'text-amber-300 bg-emerald-900/50' : 'text-emerald-100/70'
            }`}
          >
            <NavHomeCartoonIcon className="w-6 h-6 mb-0.5" />
            <span className="text-[10px] font-black">{tr('Início')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onNavigate('shop');
            }}
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-all ${
              activeView === 'shop' ? 'text-amber-300 bg-emerald-900/50' : 'text-emerald-100/70'
            }`}
          >
            <NavShopCartoonIcon className="w-6 h-6 mb-0.5" />
            <span className="text-[10px] font-black">{tr('Loja')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onNavigate('game');
            }}
            className="flex flex-col items-center py-1.5 px-4 rounded-2xl rio-cta-gold !shadow-[0_3px_0_#78350f] -mt-3"
          >
            <NavGamepadCartoonIcon className="w-6 h-6 mb-0.5" />
            <span className="text-[10px] font-black uppercase">{tr('Jogar')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onNavigate('leaderboard');
            }}
            className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-all ${
              activeView === 'leaderboard'
                ? 'text-amber-300 bg-emerald-900/50'
                : 'text-emerald-100/70'
            }`}
          >
            <NavTrophyCartoonIcon className="w-6 h-6 mb-0.5" />
            <span className="text-[10px] font-black">{tr('Ranking')}</span>
          </button>

          {isStaff ? (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigate('admin');
              }}
              className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-all ${
                activeView === 'admin' ? 'text-red-300 bg-red-950/60' : 'text-red-300/80'
              }`}
            >
              <Shield className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-black">Root</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (currentUser) onNavigate('profile');
                else onOpenAuth();
              }}
              className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition-all ${
                activeView === 'profile'
                  ? 'text-amber-300 bg-emerald-900/50'
                  : 'text-emerald-100/70'
              }`}
            >
              <UserIcon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-black">
                {currentUser ? tr('Perfil') : tr('Entrar')}
              </span>
            </button>
          )}
        </div>
      </nav>

      {/* Seletor de Foto de Perfil */}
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
    </>
  );
};
