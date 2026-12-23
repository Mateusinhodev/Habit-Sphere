import { useEffect, useState } from 'react';
import { useAuth } from '../store/auth';

function parts(tz: string, d: Date) {
  const fmt = (o: Intl.DateTimeFormatOptions) => {
    try {
      return new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hourCycle: 'h23', ...o }).format(d);
    } catch {
      return new Intl.DateTimeFormat('pt-BR', { hourCycle: 'h23', ...o }).format(d);
    }
  };
  return { hm: fmt({ hour: '2-digit', minute: '2-digit' }), s: fmt({ second: '2-digit' }) };
}

/** Relógio digital com a hora atual no fuso do usuário. */
export function DigitalClock() {
  const tz = useAuth((st) => st.user?.timezone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const { hm, s } = parts(tz, now);
  return (
    <div role="timer" aria-label={`Agora são ${hm}`} className="shrink-0 rounded-xl border border-gold/40 bg-panel px-4 py-2 text-right shadow-[inset_0_-2px_0_var(--color-gold)]">
      <span className="font-mono text-3xl font-bold tabular-nums tracking-wider text-gold sm:text-4xl" aria-hidden>{hm}</span>
      <span className="ml-1 font-mono text-base tabular-nums text-muted sm:text-lg" aria-hidden>:{s}</span>
    </div>
  );
}
