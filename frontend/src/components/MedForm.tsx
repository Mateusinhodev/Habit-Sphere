import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useDeleteMed, useSaveMed } from '../api/hooks';
import type { Med, MedKind } from '../api/types';
import { KIND_LABEL } from '../lib/health';
import { COLOR_KEYS, COLOR_NAMES, COLORS, WEEKDAY_ORDER, WEEKDAY_SHORT } from '../lib/palette';
import { MED_ICONS } from './Icon';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';

const MAX_TIMES = 8;
const KINDS: MedKind[] = ['medicine', 'vitamin', 'supplement'];

function nextTime(times: string[]): string {
  if (!times.length) return '08:00';
  const [h, m] = times[times.length - 1].split(':').map(Number);
  return `${String(Math.min(23, h + 4)).padStart(2, '0')}:${String(h + 4 > 23 ? 0 : m).padStart(2, '0')}`;
}

export function MedForm({ med, today, onClose }: { med?: Med; today: string; onClose: () => void }) {
  const [name, setName] = useState(med?.name ?? '');
  const [kind, setKind] = useState<MedKind>(med?.kind ?? 'medicine');
  const [dose, setDose] = useState(med?.dose ?? '');
  const [times, setTimes] = useState<string[]>(med?.times ?? ['08:00']);
  const [weekdays, setWeekdays] = useState<number[]>(med?.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);
  const [startDay, setStartDay] = useState(med?.startDay ?? today);
  const [continuous, setContinuous] = useState(med ? med.endDay === null : true);
  const [endDay, setEndDay] = useState(med?.endDay ?? '');
  const [stock, setStock] = useState(med?.stock === null || med?.stock === undefined ? '' : String(med.stock));
  const [notes, setNotes] = useState(med?.notes ?? '');
  const [icon, setIcon] = useState(med?.icon ?? 'pill');
  const [color, setColor] = useState(med?.color ?? 'violet');
  const [error, setError] = useState('');
  const save = useSaveMed();
  const del = useDeleteMed();

  const setCount = (n: number) =>
    setTimes((cur) => {
      const next = cur.slice(0, n);
      while (next.length < n) next.push(nextTime(next));
      return next;
    });
  const setTimeAt = (i: number, v: string) => setTimes((cur) => cur.map((t, j) => (j === i ? v : t)));
  const toggleDay = (d: number) => setWeekdays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!weekdays.length) return setError('Escolha pelo menos um dia da semana.');
    if (new Set(times).size !== times.length) return setError('Os horários do dia não podem se repetir.');
    if (!continuous && (!endDay || endDay < startDay)) return setError('O fim do tratamento precisa ser no mesmo dia do início ou depois.');
    try {
      await save.mutateAsync({
        id: med?.id,
        input: {
          name: name.trim(), kind, dose: dose.trim() || null, times: [...times].sort(), weekdays: [...weekdays].sort(),
          startDay, endDay: continuous ? null : endDay, stock: stock === '' ? null : Math.max(0, Math.round(Number(stock))),
          notes: notes.trim() || null, icon, color,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar.');
    }
  }

  return (
    <Modal title={med ? 'Editar medicamento' : 'Novo medicamento ou vitamina'} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="Ex.: Vitamina D" />
        </Field>

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Tipo</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Tipo">
            {KINDS.map((k) => (
              <button type="button" key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`rounded-lg border px-3 py-2 text-sm ${kind === k ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Dose por vez (opcional)" hint="Texto livre, só para você lembrar. Ex.: 1 comprimido, 500 mg, 10 gotas.">
          <input className={inputCls} value={dose} onChange={(e) => setDose(e.target.value)} maxLength={60} placeholder="1 comprimido" />
        </Field>

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Vezes ao dia e horários</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Vezes ao dia">
            {Array.from({ length: MAX_TIMES }, (_, i) => i + 1).map((n) => (
              <button type="button" key={n} role="radio" aria-checked={times.length === n} onClick={() => setCount(n)} className={`rounded-lg border px-3 py-2 text-sm ${times.length === n ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {n}×
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {times.map((t, i) => (
              <label key={i} className="text-xs text-muted">
                {times.length > 1 ? `${i + 1}ª dose` : 'Horário'}
                <input type="time" required className={`${inputCls} mt-1`} value={t} onChange={(e) => setTimeAt(i, e.target.value)} aria-label={`Horário da ${i + 1}ª dose`} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Dias da semana</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_ORDER.map((d) => (
              <button type="button" key={d} onClick={() => toggleDay(d)} aria-pressed={weekdays.includes(d)} className={`h-10 w-12 rounded-lg border text-sm ${weekdays.includes(d) ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {WEEKDAY_SHORT[d]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-xs text-muted">
            <button type="button" className="underline" onClick={() => setWeekdays([0, 1, 2, 3, 4, 5, 6])}>Todos os dias</button>
            <button type="button" className="underline" onClick={() => setWeekdays([1, 2, 3, 4, 5])}>Dias úteis</button>
          </div>
        </fieldset>

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Início do tratamento">
            <input type="date" required className={inputCls} value={startDay} onChange={(e) => setStartDay(e.target.value)} />
          </Field>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-muted">Duração</span>
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} /> Uso contínuo (sem data final)
            </label>
            {!continuous && <input type="date" required min={startDay} className={inputCls} value={endDay} onChange={(e) => setEndDay(e.target.value)} aria-label="Último dia do tratamento" />}
          </div>
        </div>

        <Field label="Estoque (opcional)" hint="Quantas unidades você tem. Cada dose tomada gasta uma, e o app avisa quando estiver acabando.">
          <input type="number" min={0} max={9999} inputMode="numeric" className={`${inputCls} !w-32`} value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Ex.: 30" />
        </Field>

        <Field label="Observação (opcional)">
          <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="Ex.: tomar depois do almoço" />
        </Field>

        <IconPicker value={icon} onChange={setIcon} icons={MED_ICONS} />

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Cor</legend>
          <div className="flex flex-wrap gap-2">
            {COLOR_KEYS.map((c) => (
              <button type="button" key={c} onClick={() => setColor(c)} aria-pressed={color === c} aria-label={COLOR_NAMES[c]} title={COLOR_NAMES[c]} className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-ink' : 'border-transparent'}`} style={{ background: COLORS[c] }} />
            ))}
          </div>
        </fieldset>

        <p className="mb-4 text-xs text-dim">O Habit Sphere é um lembrete e um diário. Ele não substitui orientação médica: siga sempre a receita e o que seu médico ou farmacêutico indicou.</p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {med ? (
            <ConfirmDelete
              label="Excluir"
              warning="Isso apaga o cadastro e todo o histórico de doses dele. Se o tratamento terminou, prefira definir uma data final. Não dá para desfazer."
              pending={del.isPending}
              onConfirm={async () => {
                await del.mutateAsync(med.id);
                onClose();
              }}
            />
          ) : (
            <span />
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
            <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
