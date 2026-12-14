import React from 'react';

const BLACK_ASH_PARTICLES: ReadonlyArray<string> = [
  'top-4 left-5 w-3 h-3 [animation-delay:0s]',
  'top-10 left-12 w-2.5 h-2.5 [animation-delay:0.45s]',
  'bottom-8 left-7 w-3.5 h-3.5 [animation-delay:0.85s]',
  'bottom-14 left-16 w-2.5 h-2.5 [animation-delay:1.35s]',
  'top-7 right-9 w-3 h-3 [animation-delay:0.25s]',
  'top-16 right-6 w-2.5 h-2.5 [animation-delay:1.1s]',
  'bottom-7 right-8 w-3.5 h-3.5 [animation-delay:0.65s]',
  'bottom-4 right-16 w-2 h-2 [animation-delay:1.65s]',
  'top-1/2 left-4 w-3 h-3 [animation-delay:0.95s]',
  'top-1/2 right-4 w-3 h-3 [animation-delay:1.5s]',
];

/**
 * Efeito visual de partículas pretas e fumaça vulcânica sombria para o Caramelo Brasa Negra.
 */
export const BlackParticleEffects: React.FC = () => (
  <>
    <div
      className="absolute inset-0 pointer-events-none z-0"
      style={{
        background:
          'radial-gradient(circle at 22% 72%, rgba(0,0,0,0.85) 0%, transparent 45%), radial-gradient(circle at 78% 74%, rgba(0,0,0,0.85) 0%, transparent 45%)',
      }}
    />
    {BLACK_ASH_PARTICLES.map((posCls, idx) => (
      <span
        key={idx}
        className={`rounded-full bg-[#030305] border border-red-500/60 shadow-[0_0_10px_rgba(0,0,0,0.98),0_0_6px_rgba(220,38,38,0.48)] absolute black-particle-float pointer-events-none z-10 ${posCls}`}
      />
    ))}
  </>
);
