import { useEffect, useRef } from 'react';
import type { DashboardHabit } from '../api/types';
import { useStopTimer } from '../api/hooks';
import { formatClock, formatDuration, perTimeMinutes } from '../lib/format';
import { COLORS } from '../lib/palette';
import { Icon } from './Icon';
import { useNow } from './ui';

const R = 120;
const C = 2 * Math.PI * R;

/**
 * Tela de foco: cobre a página inteira enquanto o cronômetro de um hábito roda.
 * Mostra só o que importa: o tempo desta sessão, o progresso da meta do dia e um botão para encerrar.
 * "Minimizar" (ou Esc) volta ao painel sem parar o cronômetro.
 */
export function FocusScreen({ habit: h, fetchedAt, onClose }: { habit: DashboardHabit; fetchedAt: number; onClose: () => void }) {
  const now = useNow(h.running);
  const stop = useStopTimer();
  const stopBtn = useRef<HTMLButtonElement>(null);
  const sawRunning = useRef(h.running);
  const close = useRef(onClose);
  close.current = onClose;

  const elapsed = Math.max(0, (now - fetchedAt) / 1000);
  const session = h.sessionSeconds + (h.running ? elapsed : 0);
  const today = h.seconds + (h.running ? elapsed : 0);
  const progress = Math.min(1, today / h.goalSeconds);
  const reached = today >= h.goalSeconds;
  const color = COLORS[h.color];
  const n = h.times.length;
  const per = perTimeMinutes(h.minMinutes, n) * 60;

  // se o cronômetro parar por outro caminho (outra aba, outro aparelho), a tela de foco fecha
  useEffect(() => {
    if (h.running) sawRunning.current = true;
    else if (sawRunning.current) close.current();
  }, [h.running]);

  useEffect(() => {
    stopBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // mantém a tela do celular acesa enquanto o foco está aberto (quando o navegador permite)
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      lock?.release().catch(() => {});
    };
  }, []);

  // o relógio também aparece na aba do navegador
  useEffect(() => {
    const prev = document.title;
    document.title = `${formatClock(session)} · ${h.name}`;
    return () => {
      document.title = prev;
    };
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foco em ${h.name}`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto px-6 py-8 text-ink"
      style={{ background: `radial-gradient(ellipse at 50% 30%, ${color}2e, transparent 65%), var(--color-bg)` }}
    >
      <div className="flex w-full max-w-xl items-center justify-between">
        <span className="rounded-full border border-line bg-panel/70 px-3 py-1 text-xs text-muted">{h.areaName}</span>
        <button onClick={onClose} className="flex items-center gap-1.5 rounded-full border border-line bg-panel/70 px-3 py-1.5 text-xs text-muted hover:text-ink" title="Volta ao painel e mantém o cronômetro rodando (Esc)">
          <Icon name="close" size={14} />Minimizar
        </button>
      </div>

      <div className="flex flex-col items-center py-6 text-center">
        <div className="relative flex h-[300px] w-[300px] items-center justify-center">
          <svg viewBox="0 0 300 300" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="150" cy="150" r={R} fill="none" stroke="currentColor" strokeWidth="10" className="text-panel2" />
            <circle cx="150" cy="150" r={R} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: 'stroke-dashoffset 1s linear' }} />
          </svg>
          <div className="flex flex-col items-center">
            <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full" style={{ background: `${color}33`, color }}><Icon name={h.icon} size={24} /></span>
            <span className="font-mono text-5xl font-bold tabular-nums" role="timer" aria-live="off" aria-label={`Tempo desta sessão: ${formatDuration(session)}`}>{formatClock(session)}</span>
            <span className="mt-1 text-xs text-muted">desta sessão</span>
          </div>
        </div>

        <h2 className="mt-6 font-display text-3xl font-semibold">{h.name}</h2>
        <p className="mt-1 text-sm text-muted">
          Hoje {formatDuration(today)} de {formatDuration(h.goalSeconds)}
          {n > 1 && ` · ${n} vezes de ${formatDuration(per)}`}
        </p>
        <p className="mt-3 h-6 text-sm" style={{ color: reached ? 'var(--color-ok)' : 'var(--color-muted)' }} aria-live="polite">
          {reached ? 'Meta de hoje cumprida. Pode continuar ou encerrar quando quiser.' : `Faltam ${formatDuration(h.goalSeconds - today)} para a meta de hoje.`}
        </p>
      </div>

      <button
        ref={stopBtn}
        disabled={stop.isPending}
        onClick={() => stop.mutate({ kind: 'habit', id: h.id, name: h.name }, { onSuccess: onClose })}
        className="flex items-center gap-2 rounded-full px-8 py-3.5 text-base font-bold text-[#0a0a14] disabled:opacity-60"
        style={{ background: color }}
      >
        <Icon name="pause" size={20} />{stop.isPending ? 'Encerrando…' : 'Encerrar sessão'}
      </button>
    </div>
  );
}
