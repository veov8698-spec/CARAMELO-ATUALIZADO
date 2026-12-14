import React, { useEffect, useState } from 'react';
import { Dices, Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { storage } from '../../services/storageService';
import { sound } from '../../services/soundEffects';
import { API_BASE_URL, apiService } from '../../services/apiService';
import { generateRandomNickname } from '../../data/initialData';
import { UserRole } from '../../types';
import { SteelCornerBrackets, OctagonCloseButton, SteelRivet } from '../common/CartoonWoodUI';
import { getLanguage, tr as translateFn, useI18n } from '../../i18n';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialTab?: 'login' | 'register' | 'guest';
  requireAccount?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialTab = 'guest',
  requireAccount = false,
}) => {
  const { tr } = useI18n();
  const resolvedDefaultTab = requireAccount && initialTab === 'guest' ? 'register' : initialTab;
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'guest'>(resolvedDefaultTab);
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isBiting, setIsBiting] = useState(false);
  const [boneMasked, setBoneMasked] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setActiveTab(requireAccount && initialTab === 'guest' ? 'register' : initialTab);
  }, [isOpen, initialTab, requireAccount]);

  if (!isOpen) return null;

  const handleRandomizeNick = () => {
    sound.playClick();
    const random = generateRandomNickname();
    setNickname(random);
  };

  const handleGuestLogin = () => {
    sound.playBark();
    setIsBiting(true);
    setTimeout(() => {
      setIsBiting(false);
      storage.loginAsGuest(nickname);
      onSuccess();
      onClose();
    }, 400);
  };

  const handleSocialLogin = (provider: 'google' | 'apple') => {
    sound.playClick();
    setIsBiting(true);
    setTimeout(() => {
      setIsBiting(false);
      const randomNick = nickname || `${provider === 'google' ? 'Google' : 'Apple'}Caramelo${Math.floor(Math.random() * 900 + 100)}`;
      storage.registerUser(randomNick, `${randomNick.toLowerCase()}@${provider}.com`);
      onSuccess();
      onClose();
    }, 300);
  };

  const handleRoleQuickLogin = (role: UserRole) => {
    sound.playClick();
    storage.loginWithRole(role);
    onSuccess();
    onClose();
  };

  const handleCustomRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!nickname.trim()) {
      setErrorMsg(translateFn('Preencha seu apelido de vira-lata!', getLanguage()));
      return;
    }
    if (password.length < 6) {
      setErrorMsg(translateFn('A senha deve ter pelo menos 6 caracteres.', getLanguage()));
      return;
    }

    const res = await apiService.register(nickname.trim(), email.trim() || undefined, password);
    if (res.success && res.user) {
      storage.setCurrentUser(res.user);
      sound.playWin();
      onSuccess();
      onClose();
      return;
    }

    if (res.error === 'Servidor de banco de dados offline') {
      setErrorMsg(translateFn('Servidor offline no momento. Tente novamente em instantes.', getLanguage()));
      return;
    }

    setErrorMsg(res.error || translateFn('Erro ao registrar.', getLanguage()));
  };

  const handleCustomLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const ident = nickname.trim();
    if (!ident) {
      setErrorMsg(translateFn('Informe seu Nickname ou Email!', getLanguage()));
      return;
    }
    if (!password) {
      setErrorMsg(translateFn('Informe sua senha!', getLanguage()));
      return;
    }

    const res = await apiService.login(ident, ident, password);
    if (res.success && res.user) {
      storage.setCurrentUser(res.user);
      sound.playBark();
      onSuccess();
      onClose();
      return;
    }

    if (res.error === 'Servidor de banco de dados offline') {
      const localUser = storage
        .getUsers()
        .find(
          (u) =>
            u.nickname.toLowerCase() === ident.toLowerCase() ||
            u.email.toLowerCase() === ident.toLowerCase(),
        );
      if (localUser && Boolean(localUser.senha) && localUser.senha === password) {
        storage.setCurrentUser(localUser);
        sound.playBark();
        onSuccess();
        onClose();
        return;
      }
      setErrorMsg(translateFn('Servidor offline. Conecte-se para validar esta conta.', getLanguage()));
      sound.playClick();
      return;
    }

    setErrorMsg(res.error || translateFn('Conta não encontrada ou senha incorreta!', getLanguage()));
    sound.playClick();
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5 bg-black/85 overflow-y-auto overscroll-contain animate-in fade-in select-none">
      <div className="relative w-full max-w-lg cartoon-wood-board p-4 sm:p-7 shadow-[0_24px_55px_rgba(0,0,0,0.92)] text-stone-100 overflow-hidden my-auto border-[3px] border-[#fbbf24]/85">
        <SteelCornerBrackets size="lg" />

        {/* Faixa superior temática do Portal + Botão Fechar */}
        <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-[#47220a] relative z-10">
          <div className="cartoon-wood-inset px-3 py-1 rounded-xl border border-amber-400/55 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span className="text-[10px] sm:text-xs font-fun font-black uppercase tracking-wider text-[#fde047]">
              CARAMELO RUN • QUEBRADA 3D
            </span>
          </div>
          <OctagonCloseButton onClick={onClose} className="w-9 h-9 sm:w-10 sm:h-10" />
        </div>

        {/* Mascote Real com Emblema Dourado */}
        <div className="flex flex-col items-center text-center mb-4 z-10 relative">
          <div className={`relative transition-transform duration-300 ${isBiting ? 'scale-110 -rotate-3' : ''}`}>
            <div className="w-20 h-20 rounded-2xl overflow-hidden border-[3px] border-[#fde047] shadow-[0_0_24px_rgba(251,191,36,0.45)] bg-[#1b0c04]">
              <img
                src="/profile_photos/image_20261007_113048.jpg"
                alt={tr('Portal do Caramelo')}
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute -bottom-2 -right-2 w-7 h-7 rounded-xl bg-gradient-to-b from-amber-300 to-amber-600 border-2 border-[#3d1e07] flex items-center justify-center text-sm shadow-md">
              🐾
            </span>
            {isBiting && (
              <span className="absolute -top-3 -right-7 px-2.5 py-0.5 cartoon-btn-red text-white font-black text-xs rounded-full animate-bounce shadow-lg">
                {tr('NHAAC! 🦷')}
              </span>
            )}
          </div>
          <h3 className="text-2xl sm:text-[26px] font-black text-[#ffea85] cartoon-title-gold-3d mt-3 tracking-wide leading-none">
            {tr('PORTAL DO CARAMELO')}
          </h3>
          <p className="text-xs sm:text-[13px] text-amber-100/95 max-w-sm font-semibold mt-1 cartoon-text-outline">
            {tr('Jogue agora sem cadastro como Convidado, ou conecte sua conta para salvar recordes e skins!')}
          </p>
        </div>

        {/* Abas estilizadas em Madeira & Aço */}
        <div className={`grid ${requireAccount ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5 cartoon-wood-inset p-1.5 rounded-2xl mb-4 text-xs font-black z-10 relative border-2 border-[#6e3b17]`}>
          {!requireAccount && (
            <button
              type="button"
              onClick={() => { sound.playClick(); setActiveTab('guest'); setErrorMsg(''); }}
              className={`py-2.5 px-1.5 rounded-xl transition-all cursor-pointer text-center truncate flex items-center justify-center gap-1 relative ${
                activeTab === 'guest' ? 'cartoon-btn-gold text-[#3d2002] shadow-md' : 'text-amber-100/80 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>{tr('🐕 Convidado')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => { sound.playClick(); setActiveTab('register'); setErrorMsg(''); }}
            className={`py-2.5 px-1.5 rounded-xl transition-all cursor-pointer text-center truncate flex items-center justify-center gap-1 relative ${
              activeTab === 'register' ? 'cartoon-btn-gold text-[#3d2002] shadow-md' : 'text-amber-100/80 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{tr('✨ Cadastrar')}</span>
          </button>
          <button
            type="button"
            onClick={() => { sound.playClick(); setActiveTab('login'); setErrorMsg(''); }}
            className={`py-2.5 px-1.5 rounded-xl transition-all cursor-pointer text-center truncate flex items-center justify-center gap-1 relative ${
              activeTab === 'login' ? 'cartoon-btn-gold text-[#3d2002] shadow-md' : 'text-amber-100/80 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>{tr('🔑 Entrar')}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-red-950/90 border-2 border-red-400 rounded-xl text-xs text-red-100 text-center font-black z-10 relative shadow-lg">
            🐕 {tr('Au au!')} {errorMsg}
          </div>
        )}

        {/* TAB 1: GUEST / VIRA-LATA SEM DONO */}
        {activeTab === 'guest' && (
          <div className="space-y-3.5 z-10 relative">
            <div className="cartoon-wood-plank p-3 rounded-2xl border border-[#8a4d22]">
              <label className="block text-xs font-black text-amber-200 mb-1.5 flex items-center justify-between">
                <span>{tr('Seu Nickname no Jogo')}</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-300 uppercase">{tr('Memes BR')}</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={tr('Ex: CarameloVeloz, Chinelada...')}
                    className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] font-bold shadow-inner"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRandomizeNick}
                  title={tr('Gerar Nickname Meme Aleatório')}
                  className="px-3.5 py-2.5 cartoon-btn-steel text-white rounded-xl flex items-center gap-1.5 text-xs font-black shadow-md cursor-pointer hover:scale-105 transition-transform"
                >
                  <Dices className="w-4 h-4 text-amber-300" />
                  <span className="hidden sm:inline">{tr('Gerar')}</span>
                </button>
              </div>
            </div>

            {/* Botão Principal Guest */}
            <button
              type="button"
              onClick={handleGuestLogin}
              onMouseEnter={() => setIsBiting(true)}
              onMouseLeave={() => setIsBiting(false)}
              className="w-full py-3.5 sm:py-4 cartoon-btn-gold text-[#3d2002] font-black text-sm sm:text-base rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer group hover:scale-[1.01] active:scale-95 relative"
            >
              <SteelRivet className="top-1.5 left-2 w-1.5 h-1.5" />
              <SteelRivet className="top-1.5 right-2 w-1.5 h-1.5" />
              <span className="text-xl group-hover:scale-125 transition-transform">🐕</span>
              <span>{tr('ENTRAR COMO CONVIDADO (SEM CADASTRO)')}</span>
            </button>

            {/* Social Logins */}
            <div className="relative my-3">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#543015]"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="cartoon-wood-plank px-3 py-0.5 rounded-full text-amber-200 font-black text-[10px]">{tr('Ou conecte sua conta')}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSocialLogin('google')}
                className="py-2.5 px-4 cartoon-btn-steel text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md hover:brightness-110 active:scale-95"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <span>Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialLogin('apple')}
                className="py-2.5 px-4 cartoon-btn-steel text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md hover:brightness-110 active:scale-95"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.85c.66-.8 1.1-1.92.98-3.05-1 .04-2.19.67-2.88 1.47-.61.7-1.14 1.9-.98 3.05.99-.03 2.18-.67 2.88-1.47z"/>
                </svg>
                <span>Apple</span>
              </button>
            </div>

            {import.meta.env.DEV && (
              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRoleQuickLogin('admin')}
                  className="text-[10.5px] font-black text-amber-300/75 hover:text-amber-200 underline decoration-dotted cursor-pointer flex items-center gap-1"
                >
                  <Shield className="w-3 h-3" /> {tr('Acesso Rápido Dev/VIP')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LOGIN */}
        {activeTab === 'login' && (
          <form onSubmit={handleCustomLogin} className="space-y-3.5 z-10 relative">
            <div className="cartoon-wood-plank p-3.5 rounded-2xl border border-[#8a4d22] space-y-3">
              <div>
                <label className="block text-xs font-black text-amber-200 mb-1">{tr('Nickname ou Email')}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 w-4 h-4 text-amber-300/70" />
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={tr('Ex: kelvin_01 ou seu nick')}
                    required
                    className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] font-bold shadow-inner"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-black text-amber-200">{tr('Senha')}</label>
                  <button
                    type="button"
                    onClick={() => setBoneMasked(!boneMasked)}
                    className="text-[11px] text-amber-300 hover:underline font-bold cursor-pointer"
                  >
                    {boneMasked ? tr('🦴 Ocultar') : tr('👁️ Mostrar')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 w-4 h-4 text-amber-300/70" />
                  <input
                    type={boneMasked ? 'password' : 'text'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] tracking-widest font-bold shadow-inner"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 cartoon-btn-gold text-[#3d2002] font-black rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer text-sm md:text-base hover:scale-[1.01] active:scale-95"
            >
              <span>{tr('ENTRAR NA MATILHA')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {!requireAccount && (
              <button
                type="button"
                onClick={handleGuestLogin}
                className="w-full py-2.5 cartoon-btn-steel text-amber-100 font-black rounded-xl shadow transition-all flex items-center justify-center gap-2 cursor-pointer text-xs hover:brightness-110 active:scale-95"
              >
                <span>🐕</span>
                <span>{tr('JOGAR SEM CADASTRAR (ENTRAR COMO CONVIDADO)')}</span>
              </button>
            )}
          </form>
        )}

        {/* TAB 3: REGISTER */}
        {activeTab === 'register' && (
          <form onSubmit={handleCustomRegister} className="space-y-3.5 z-10 relative">
            <div className="cartoon-wood-plank p-3.5 rounded-2xl border border-[#8a4d22] space-y-3">
              <div>
                <label className="block text-xs font-black text-amber-200 mb-1 flex items-center justify-between">
                  <span>{tr('Nickname Gamer')}</span>
                  <button
                    type="button"
                    onClick={handleRandomizeNick}
                    className="text-[11px] text-amber-300 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Dices className="w-3 h-3" /> {tr('Gerar Meme')}
                  </button>
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={tr('Ex: ReyDoLatido, MordeCanela')}
                  required
                  className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] font-bold shadow-inner"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-amber-200 mb-1">{tr('Email (opcional)')}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tr('seu.email@exemplo.com')}
                  className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] font-bold shadow-inner"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-amber-200 mb-1">{tr('Senha (mín. 6 caracteres)')}</label>
                <input
                  type={boneMasked ? 'password' : 'text'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  required
                  className="w-full bg-[#190c05] border-2 border-[#78471f] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-amber-200/45 focus:outline-none focus:border-[#fde047] tracking-widest font-bold shadow-inner"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 cartoon-btn-green text-white font-black rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer text-sm md:text-base hover:scale-[1.01] active:scale-95"
            >
              <span>{tr('CRIAR CONTA & JOGAR')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {!requireAccount && (
              <button
                type="button"
                onClick={handleGuestLogin}
                className="w-full py-2.5 cartoon-btn-steel text-amber-100 font-black rounded-xl shadow transition-all flex items-center justify-center gap-2 cursor-pointer text-xs hover:brightness-110 active:scale-95"
              >
                <span>🐕</span>
                <span>{tr('JOGAR SEM CADASTRAR (ENTRAR COMO CONVIDADO)')}</span>
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
