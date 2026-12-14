import React, { useState, useEffect, Suspense } from 'react';
import { storage } from './services/storageService';
import { sound } from './services/soundEffects';
import { User, Skin } from './types';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/auth/AuthModal';
import { PublicGamerProfileModal } from './components/player/PublicGamerProfileModal';
import { DeviceFrameWrapper } from './components/layout/DeviceFrameWrapper';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PWAInstallModal } from './components/common/PWAInstallModal';
import { DailyMissionBanner } from './components/common/DailyMissionBanner';
import { LegalModal, LegalTab } from './components/legal/LegalModal';
import { CookieBanner } from './components/legal/CookieBanner';
import { Footer } from './components/layout/Footer';
import { CartoonSpiralTransition } from './components/common/CartoonSpiralTransition';
import { useI18n } from './i18n';

const HomePage = React.lazy(() =>
  import('./components/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const DevelopersView = React.lazy(() =>
  import('./components/home/DevelopersView').then((m) => ({ default: m.DevelopersView }))
);
const LeaderboardView = React.lazy(() =>
  import('./components/leaderboard/LeaderboardView').then((m) => ({ default: m.LeaderboardView }))
);
const PlayerProfileView = React.lazy(() =>
  import('./components/player/PlayerProfileView').then((m) => ({ default: m.PlayerProfileView }))
);
const SkinStorePage = React.lazy(() =>
  import('./components/shop/SkinStorePage').then((m) => ({ default: m.SkinStorePage }))
);
const AdminDashboard = React.lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const Caramelo3DRunner = React.lazy(() =>
  import('./components/game3d/Caramelo3DRunner').then((m) => ({ default: m.Caramelo3DRunner }))
);
const MarketingPortalModal = React.lazy(() =>
  import('./components/game/MarketingPortalModal').then((m) => ({ default: m.MarketingPortalModal }))
);

export default function App() {
  const { tr } = useI18n();
  const [currentUser, setCurrentUser] = useState<User | null>(storage.getCurrentUser());
  const [skins, setSkins] = useState<Skin[]>(() => storage.getSkins());
  const [activeView, setActiveView] = useState<'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop' | 'developers'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const view = params.get('view');
        if (view && ['home', 'leaderboard', 'profile', 'game', 'shop', 'developers'].includes(view)) {
          return view as any;
        }
        if (params.get('autostart') === '1') {
          return 'game';
        }
      }
    } catch {}
    return 'home';
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showMarketingModal, setShowMarketingModal] = useState(false);
  const [showPWAInstallModal, setShowPWAInstallModal] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('terms');
  const [inspectedPlayer, setInspectedPlayer] = useState<User | null>(null);
  const [openSettingsInGame, setOpenSettingsInGame] = useState(false);
  const [portalTransition, setPortalTransition] = useState<{
    active: boolean;
    phase: 'out' | 'in';
    direction: 'to-game' | 'to-portal';
  }>({ active: false, phase: 'in', direction: 'to-game' });
  const navSwapTimerRef = React.useRef<number | null>(null);
  const navDoneTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (navSwapTimerRef.current !== null) window.clearTimeout(navSwapTimerRef.current);
      if (navDoneTimerRef.current !== null) window.clearTimeout(navDoneTimerRef.current);
    };
  }, []);

  const handleOpenLegalModal = (tab: LegalTab) => {
    setLegalTab(tab);
    setShowLegalModal(true);
  };

  // Subscribe to reactive storage changes
  useEffect(() => {
    const unsubscribe = storage.subscribe(() => {
      setCurrentUser(storage.getCurrentUser());
      setSkins(storage.getSkins());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const shouldMuffle =
      activeView === 'shop' ||
      activeView === 'profile' ||
      activeView === 'leaderboard' ||
      showMarketingModal ||
      showAuthModal ||
      showPWAInstallModal ||
      showLegalModal;
    sound.setDynamicOverlayMuffle(shouldMuffle);
  }, [
    activeView,
    showMarketingModal,
    showAuthModal,
    showPWAInstallModal,
    showLegalModal,
  ]);

  // Check URL params and routes on mount
  useEffect(() => {
    // Secret Admin Route
    if (window.location.pathname === '/adminosso' || window.location.pathname === '/adminosso/') {
      window.history.replaceState({}, '', '/');
      const user = storage.getCurrentUser();
      if (user && (user.role === 'admin' || user.role === 'root')) {
        setActiveView('admin');
      } else {
        setShowAuthModal(true);
      }
    }

    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam && ['home', 'leaderboard', 'profile', 'game', 'shop'].includes(viewParam)) {
      setActiveView(viewParam as any);
    }
    const playerParam = params.get('player');
    if (playerParam) {
      const found = storage.getUsers().find(
        (u) => u.nickname.toLowerCase() === playerParam.toLowerCase()
      );
      if (found) {
        setInspectedPlayer(found);
      }
    }
  }, []);

  const handleLogout = () => {
    sound.playClick();
    storage.logout();
    setCurrentUser(null);
    setActiveView('home');
  };

  const handleNavigate = (view: 'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop' | 'developers') => {
    // If trying to access admin without permission, redirect to auth or warn
    if (view === 'admin') {
      if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'root')) {
        sound.playBark();
        setShowAuthModal(true);
        return;
      }
    }
    // If trying to access profile without login, show auth modal
    if (view === 'profile' && !currentUser) {
      sound.playClick();
      setShowAuthModal(true);
      return;
    }
    if (view === activeView) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (navSwapTimerRef.current !== null) window.clearTimeout(navSwapTimerRef.current);
    if (navDoneTimerRef.current !== null) window.clearTimeout(navDoneTimerRef.current);

    const direction: 'to-game' | 'to-portal' = view === 'game' ? 'to-game' : 'to-portal';
    if (view === 'game') {
      let launchMap: string | null = null;
      let savedDiff: string | null = null;
      try {
        launchMap = localStorage.getItem('caramelo_home_launch_map');
        savedDiff = localStorage.getItem('caramelo_difficulty_v2');
      } catch {}
      const willBeExtreme =
        launchMap === 'inferno' ||
        (savedDiff === 'extreme' && launchMap !== 'favela' && launchMap !== 'praia');
      if (willBeExtreme) {
        sound.setMenuExtremeMode(true);
      } else {
        sound.startMenuMusic(true);
      }
    }
    setPortalTransition({ active: true, phase: 'out', direction });

    navSwapTimerRef.current = window.setTimeout(() => {
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setPortalTransition({ active: true, phase: 'in', direction });
      navSwapTimerRef.current = null;
    }, 260);

    navDoneTimerRef.current = window.setTimeout(() => {
      setPortalTransition((prev) => ({ ...prev, active: false }));
      navDoneTimerRef.current = null;
    }, 620);
  };

  const handleSelectPlayer = (player: User) => {
    setInspectedPlayer(player);
  };

  const equippedSkin = currentUser
    ? skins.find((s) => s.id === currentUser.skinEquipadaId) || skins[0]
    : skins[0];

  return (
    <DeviceFrameWrapper activeView={activeView}>
      <ErrorBoundary fallbackTitle={tr('O Caramelo Tropeçou!')}>
      <Suspense
        fallback={
          <div className="min-h-full w-full flex-1 bg-stone-950 flex flex-col items-center justify-center gap-3 text-amber-300">
            <div className="w-10 h-10 border-4 border-amber-400/25 border-t-amber-400 rounded-full animate-spin" />
            <span className="text-xs font-black uppercase tracking-widest">{tr('Carregando...')}</span>
          </div>
        }
      >
      {activeView === 'admin' && currentUser && (currentUser.role === 'admin' || currentUser.role === 'root') ? (
        <div className="min-h-full bg-stone-950 font-sans flex-1">
          <AdminDashboard
            currentUser={currentUser}
            onLogout={handleLogout}
            onGoToPortal={() => handleNavigate('home')}
            onInspectUser={(u) => setInspectedPlayer(u)}
          />
        </div>
      ) : (
        <div className={`relative min-h-full bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-stone-950 flex-1 ${activeView === 'game' ? 'overflow-hidden' : 'overflow-x-clip'}`}>
          {/* Transição em Espiral Cartoon (Redemoinho HQ Verde e Amarelo) entre Entrada e Menu Principal */}
          <CartoonSpiralTransition
            active={portalTransition.active}
            phase={portalTransition.phase}
          />

          {/* Global Portal Navbar */}
          {activeView !== 'game' && (
            <div
              style={
                portalTransition.active
                  ? {
                      transition: 'opacity 320ms ease, transform 380ms cubic-bezier(0.4, 0, 0.2, 1)',
                      opacity: portalTransition.phase === 'out' ? 0 : 1,
                      transform:
                        portalTransition.phase === 'out'
                          ? 'scale(0.86) rotate(-8deg)'
                          : undefined,
                    }
                  : undefined
              }
            >
              <Navbar
                currentUser={currentUser}
                activeView={activeView}
                onNavigate={handleNavigate}
                onOpenAuth={() => setShowAuthModal(true)}
                onLogout={handleLogout}
                onOpenMarketing={() => setShowMarketingModal(true)}
                onOpenPWAInstall={() => setShowPWAInstallModal(true)}
              />
            </div>
          )}

          {/* Main Content Views com Deformação Suave de Redemoinho na Entrada para o Menu */}
          <main
            style={
              portalTransition.active
                ? {
                    transition:
                      portalTransition.phase === 'out'
                        ? 'opacity 390ms ease-in, transform 420ms cubic-bezier(0.55, 0.055, 0.675, 0.19), filter 380ms ease-in'
                        : 'opacity 380ms ease-out, transform 460ms cubic-bezier(0.16, 1, 0.3, 1), filter 340ms ease-out',
                    opacity: portalTransition.phase === 'out' ? 0 : 1,
                    transform:
                      portalTransition.phase === 'out'
                        ? portalTransition.direction === 'to-game'
                          ? 'scale(0.58) rotate(24deg)'
                          : 'scale(0.68) rotate(-18deg)'
                        : undefined,
                    filter:
                      portalTransition.phase === 'out'
                        ? 'blur(5px) saturate(1.3)'
                        : undefined,
                    willChange: 'transform, opacity, filter',
                  }
                : undefined
            }
            className={`flex-1 w-full max-w-full flex flex-col ${activeView === 'game' ? 'h-full overflow-hidden' : 'min-h-0 overflow-x-clip'}`}
          >
            {activeView === 'home' && (
              <HomePage
                currentUser={currentUser}
                onNavigate={(v) => {
                  setOpenSettingsInGame(false);
                  handleNavigate(v);
                }}
                onOpenAuth={() => setShowAuthModal(true)}
                onSelectPlayer={handleSelectPlayer}
                onOpenMarketing={() => setShowMarketingModal(true)}
                onOpenSettings={() => {
                  setOpenSettingsInGame(true);
                  handleNavigate('game');
                }}
                onOpenPWAInstall={() => setShowPWAInstallModal(true)}
                onOpenLegalModal={handleOpenLegalModal}
              />
            )}

            {activeView === 'shop' && (
              <SkinStorePage
                currentUser={currentUser}
                onNavigate={handleNavigate}
                onOpenAuth={() => setShowAuthModal(true)}
              />
            )}

            {activeView === 'leaderboard' && (
              <LeaderboardView onSelectPlayer={handleSelectPlayer} />
            )}

            {activeView === 'developers' && (
              <DevelopersView onNavigate={handleNavigate} />
            )}

            {activeView === 'profile' && currentUser && (
              <PlayerProfileView
                user={currentUser}
                onOpenAuth={() => setShowAuthModal(true)}
                onShareProfile={(u) => setInspectedPlayer(u)}
                onNavigate={handleNavigate}
                onLogout={handleLogout}
              />
            )}

            {activeView === 'game' && (
              <div
                className="w-full h-full sm:max-w-7xl sm:mx-auto p-0 sm:px-2 sm:py-1 flex flex-col items-center justify-center flex-1 overflow-hidden"
                style={{ touchAction: 'none', overscrollBehavior: 'none' }}
              >
                <ErrorBoundary
                  fallbackTitle={tr('Opa! Falha ao iniciar o 3D')}
                  onReset={() => handleNavigate('home')}
                >
                  <Caramelo3DRunner
                    equippedSkin={equippedSkin}
                    onBackToMenu={() => handleNavigate('home')}
                    onOpenShop={() => handleNavigate('shop')}
                    startInSettings={openSettingsInGame}
                  />
                </ErrorBoundary>
              </div>
            )}
          </main>

          {/* Corporate Transparency & Legal Footer */}
          {activeView !== 'game' && (
            <Footer
              onOpenLegalModal={handleOpenLegalModal}
              onOpenMarketing={() => setShowMarketingModal(true)}
              onOpenPWAInstall={() => setShowPWAInstallModal(true)}
              onNavigate={handleNavigate}
            />
          )}
        </div>
      )}

      {/* Authentication Modal */}
      <AuthModal
        isOpen={showAuthModal}
        initialTab="login"
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setShowAuthModal(false);
          const user = storage.getCurrentUser();
          if (user && (user.role === 'admin' || user.role === 'root')) {
            setActiveView('admin');
          }
        }}
      />

      {/* Public Gamer Profile Modal */}
      <PublicGamerProfileModal
        user={inspectedPlayer}
        onClose={() => setInspectedPlayer(null)}
      />

      {/* 📢 Global Ads Manager 3D Marketing Portal Modal */}
      <MarketingPortalModal
        isOpen={showMarketingModal}
        onClose={() => setShowMarketingModal(false)}
      />

      {/* 📱 Global PWA Application Installer Modal */}
      <PWAInstallModal
        isOpen={showPWAInstallModal}
        onClose={() => setShowPWAInstallModal(false)}
      />

      {/* 📜 Global Legal Documentation Modal (LGPD, Terms, Cookies) */}
      <LegalModal
        isOpen={showLegalModal}
        initialTab={legalTab}
        onClose={() => setShowLegalModal(false)}
      />

      {/* 🍪 LGPD Cookie Banner */}
      <CookieBanner onOpenLegalModal={handleOpenLegalModal} />

      {/* 🐾 Notificação Diária Mobile (Desce do topo com foto do Caramelo + latido suave) */}
      <DailyMissionBanner onPlayMission={() => handleNavigate('game')} />
      </Suspense>
      </ErrorBoundary>
    </DeviceFrameWrapper>
  );
}
