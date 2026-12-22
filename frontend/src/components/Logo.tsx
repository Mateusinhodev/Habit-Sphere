import { useId } from 'react';

/**
 * Marca do Habit Sphere: uma esfera violeta com borda de ouro e um raio no centro.
 * A esfera é o universo de hábitos; o raio é a energia de cada dia cumprido (e o XP).
 */
export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`logo-bolt shrink-0 ${className}`} aria-hidden>
      <defs>
        <radialGradient id={`${id}o`} cx=".35" cy=".28" r=".85">
          <stop offset="0" stopColor="#8b6cff" />
          <stop offset=".55" stopColor="#4a2fb0" />
          <stop offset="1" stopColor="#1d1050" />
        </radialGradient>
        <linearGradient id={`${id}b`} x1=".2" y1="0" x2=".8" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset=".5" stopColor="#ffc247" />
          <stop offset="1" stopColor="#f08a00" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#7c5cff" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill={`url(#${id}o)`} />
      <circle cx="32" cy="32" r="29" fill="none" stroke={`url(#${id}r)`} strokeWidth="2.4" />
      <path className="logo-bolt-shape" d="M38 6 16 35h12l-4 23 24-33H35z" fill={`url(#${id}b)`} stroke="#fff3c4" strokeWidth=".8" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 3px rgb(255 194 71 / 0.6))' }} />
    </svg>
  );
}

/** Marca + nome. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="font-display text-xl font-bold tracking-wide text-ink max-[480px]:sr-only">Habit Sphere</span>
    </span>
  );
}
