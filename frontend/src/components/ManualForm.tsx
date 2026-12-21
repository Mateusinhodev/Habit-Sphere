import { FormEvent, useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { useAddManual } from '../api/hooks';
import type { Target } from '../api/types';
import { formatDuration } from '../lib/format';
import { btnGhost, btnPrimary, ErrorNote, Field, inputCls, Modal } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** `goalSeconds` e `seconds` só existem para hábitos (atividades avulsas não têm meta). */
export type ManualTarget = Target & { name: string; goalSeconds?: number; seconds?: number };

export function ManualForm({ target, onClose }: { target: ManualTarget; onClose: () => void }) {
  const [date, setDate] = useState(toDateInput(new Date()));
  const [start, setStart] = useState('07:00');
  const [end, setEnd] = useState('08:00');
  const [error, setError] = useState('');
  const add = useAddManual();

  const range = useMemo(() => {
    const s = new Date(`${date}T${start}`);
    const e = new Date(`${date}T${end}`);
    return { s, e, seconds: Math.round((e.getTime() - s.getTime()) / 1000) };
  }, [date, start, end]);

  const valid = Number.isFinite(range.seconds) && range.seconds >= 60;
  const hasGoal = target.goalSeconds !== undefined;
  const missing = hasGoal ? target.goalSeconds! - (target.seconds ?? 0) - Math.max(0, range.seconds) : 0;
  const isToday = date === toDateInput(new Date());

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await add.mutateAsync({ kind: target.kind, id: target.id, name: target.name, startedAt: range.s.toISOString(), endedAt: range.e.toISOString() });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível registrar. Tente novamente.');
    }
  }

  return (
    <Modal title={`Registrar tempo — ${target.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Data">
          <input type="date" className={inputCls} value={date} max={toDateInput(new Date())} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Início">
            <input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} required />
          </Field>
          <Field label="Término">
            <input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} required />
          </Field>
        </div>
        <p className="mb-5 rounded-lg bg-panel2 px-3 py-2 text-sm text-muted" aria-live="polite">
          {!valid
            ? 'O término precisa ser depois do início.'
            : !hasGoal || !isToday
              ? `Período de ${formatDuration(range.seconds)}.`
              : missing <= 0
                ? `Período de ${formatDuration(range.seconds)} — atinge a meta de hoje.`
                : `Período de ${formatDuration(range.seconds)} — ainda faltam ${formatDuration(missing)} para a meta de hoje.`}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
          <button className={btnPrimary} disabled={!valid || add.isPending}>{add.isPending ? 'Registrando…' : 'Registrar tempo'}</button>
        </div>
      </form>
    </Modal>
  );
}
