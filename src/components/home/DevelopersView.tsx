import React from 'react';
import { Star, Award, ArrowRight, PawPrint } from 'lucide-react';
import { sound } from '../../services/soundEffects';
import { useI18n } from '../../i18n';

interface DevelopersViewProps {
  onNavigate: (view: 'home' | 'leaderboard' | 'profile' | 'admin' | 'game' | 'shop' | 'developers') => void;
}

export const DevelopersView: React.FC<DevelopersViewProps> = ({ onNavigate }) => {
  const { tr } = useI18n();

  return (
    <section
      className="w-full min-h-[75vh] py-10 sm:py-16 flex items-center"
      style={{
        background:
          'radial-gradient(circle at 22% 50%, rgba(124, 58, 237, 0.22), transparent 54%), radial-gradient(circle at 82% 45%, rgba(245, 158, 11, 0.14), transparent 50%), linear-gradient(180deg, #060913 0%, #091510 100%)',
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 w-full">
        <div className="rio-emerald-board rounded-3xl overflow-hidden border-2 border-purple-400/55 shadow-[0_18px_45px_rgba(0,0,0,0.65)] grid grid-cols-1 lg:grid-cols-12 items-center">
          {/* Moldura Preta Perfeita 3:2 para não cortar nenhum rosto/pata dos colaboradores Gamefy */}
          <div className="lg:col-span-6 bg-black flex items-center justify-center p-2 sm:p-3 border-b lg:border-b-0 lg:border-r border-purple-400/35">
            <div className="w-full aspect-[3/2] rounded-2xl overflow-hidden bg-black border border-purple-500/35 shadow-[0_0_30px_rgba(147,51,234,0.28)] flex items-center justify-center">
              <img
                src="/images/home/gamefy_colaboradores.jpg"
                alt="Colaboradores Oficiais Gamefy — Kelvin, Guilherme, Valdir e Caramelo"
                className="w-full h-full object-contain object-center"
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>
          </div>

          {/* Créditos e História do Estúdio */}
          <div className="lg:col-span-6 p-6 sm:p-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-purple-950/80 border border-purple-400/55 text-[11px] font-black uppercase tracking-wider text-purple-200">
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>{tr('Colaboradores & Criadores Oficiais')}</span>
            </div>

            <div>
              <h2 className="font-display-rio text-2xl sm:text-4xl text-white rio-text-stroke leading-tight">
                {tr('Time Gamefy • Os Criadores do Caramelo Run')}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/85 mt-2 leading-relaxed font-medium">
                {tr('Com')}{' '}
                <span className="text-amber-300 font-black">Kelvin, Guilherme &amp; Valdir</span> —{' '}
                {tr('humor raiz brasileiro em cada rua, moto e latido da nossa quebrada!')}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { name: 'Kelvin', role: tr('Time Gamefy') },
                { name: 'Guilherme', role: tr('Time Gamefy') },
                { name: 'Valdir', role: tr('Time Gamefy') },
              ].map((member) => (
                <div
                  key={member.name}
                  className="rounded-2xl bg-[#0b101d]/90 border border-purple-400/40 px-3 py-2.5 flex items-center gap-2"
                >
                  <Award className="w-4 h-4 text-amber-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display-rio text-sm text-white leading-tight truncate">
                      {member.name}
                    </div>
                    <div className="text-[10px] font-bold text-purple-200/80 truncate">
                      {member.role}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://gamefy.net.br"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playClick()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border border-purple-300/75 text-white text-xs font-black uppercase tracking-wider shadow-[0_4px_0_#3b0764] flex items-center gap-1.5 transition-all"
              >
                <span>{tr('Estúdio Gamefy Oficial')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onNavigate('game');
                }}
                className="px-5 py-2.5 rounded-xl rio-cta-gold !shadow-[0_4px_0_#78350f] text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <PawPrint className="w-3.5 h-3.5" />
                <span>{tr('Correr na Quebrada')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
