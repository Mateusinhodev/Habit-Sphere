import { ReactNode, useEffect, useRef, useState } from 'react';
import { Icon, PICKER_ICONS, iconKey, iconLabel } from './Icon';
import { useToasts } from '../store/toast';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input, select, button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-panel p-6 shadow-2xl sm:rounded-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="rounded-lg px-2 py-1 text-muted hover:text-ink"><Icon name="close" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto max-w-md rounded-xl border px-4 py-3 text-left text-sm shadow-xl ${
            t.kind === 'error'
              ? 'border-danger/40 bg-panel2 text-danger'
              : t.kind === 'achievement'
                ? 'border-gold/50 bg-panel2 text-gold'
                : 'border-ok/40 bg-panel2 text-ok'
          }`}
        >
          {t.kind === 'achievement' ? <Icon name="trophy" size={16} className="mr-1.5 inline align-text-bottom" /> : null}
          {t.text}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-xs font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-dim">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full rounded-lg border border-line bg-panel2 px-3 py-2.5 text-sm text-ink placeholder:text-dim focus:border-gold focus:outline-none';

export const btnPrimary =
  'rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-on-gold shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_18px_-10px_var(--color-gold)] transition hover:brightness-110 disabled:opacity-50';
export const btnGhost =
  'rounded-lg border border-line bg-panel2 px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-panel3';

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return <p className="py-16 text-center text-sm text-muted">{label}</p>;
}

/** Relógio que atualiza a cada segundo enquanto `active`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Exclusão em dois passos: o primeiro clique só pede confirmação, explicando o que se perde. */
export function ConfirmDelete({ label, warning, pending, onConfirm }: { label: string; warning: string; pending?: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="text-sm font-semibold text-danger underline" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div role="alert" className="w-full rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm">
      <p className="mb-2 text-danger">{warning}</p>
      <div className="flex gap-2">
        <button type="button" className="rounded-lg bg-danger px-3 py-1.5 font-semibold text-on-danger disabled:opacity-50" disabled={pending} onClick={onConfirm}>
          {pending ? 'Excluindo…' : 'Excluir definitivamente'}
        </button>
        <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-muted" onClick={() => setAsking(false)}>Cancelar</button>
      </div>
    </div>
  );
}

export function IconPicker({ value, onChange, icons = PICKER_ICONS }: { value: string; onChange: (icon: string) => void; icons?: string[] }) {
  return (
    <fieldset className="mb-4">
      <legend className="mb-1.5 text-xs font-semibold text-muted">Ícone</legend>
      <div className="flex flex-wrap gap-1.5">
        {icons.map((i) => (
          <button type="button" key={i} onClick={() => onChange(i)} aria-pressed={iconKey(value) === i} aria-label={iconLabel(i)} title={iconLabel(i)} className={`flex h-10 w-10 items-center justify-center rounded-lg border ${iconKey(value) === i ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted hover:text-ink'}`}>
            <Icon name={i} size={20} />
          </button>
        ))}
      </div>
    </fieldset>
  );
}
