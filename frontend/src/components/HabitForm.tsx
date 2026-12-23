import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useAreas, useDeleteHabit, useSaveHabit } from '../api/hooks';
import type { Habit, HabitInput } from '../api/types';
import { perTimeMinutes } from '../lib/format';
import { WEEKDAY_ORDER, WEEKDAY_SHORT } from '../lib/palette';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';
import { AreaSelect } from './AreaSelect';

const PRESETS = [15, 30, 45, 60, 120];
const MAX_TIMES = 6;

/** Próximo horário sugerido ao aumentar as vezes ao dia: 3 h depois do último (no máximo 23:00). */
function nextTime(times: string[]): string {
  if (!times.length) return '08:00';
  const [h, m] = times[times.length - 1].split(':').map(Number);
  return `${String(Math.min(23, h + 3)).padStart(2, '0')}:${String(h + 3 > 23 ? 0 : m).padStart(2, '0')}`;
}

export function HabitForm({ habit, onClose, onManageAreas }: { habit?: Pick<Habit, 'id'> & HabitInput; onClose: () => void; onManageAreas?: () => void }) {
  const { data: areaData } = useAreas();
  const areas = areaData?.areas ?? [];
  const [name, setName] = useState(habit?.name ?? '');
  const [areaId, setAreaId] = useState<number | null>(habit?.areaId ?? null);
  const [icon, setIcon] = useState(habit?.icon ?? 'book');
  // o tempo mínimo vale por vez; a meta do dia é (minutos por vez × vezes ao dia)
  const [perTime, setPerTime] = useState(habit ? perTimeMinutes(habit.minMinutes, habit.times?.length ?? 1) : 30);
  const [weekdays, setWeekdays] = useState<number[]>(habit?.weekdays ?? [1, 2, 3, 4, 5]);
  // novo hábito começa com 1 vez ao dia às 08:00; hábitos antigos começam sem horário
  const [times, setTimes] = useState<string[]>(habit ? habit.times ?? [] : ['08:00']);
  const [error, setError] = useState('');
  const save = useSaveHabit();
  const del = useDeleteHabit();

  const chosenArea = areaId ?? areas[0]?.id ?? null;
  const setCount = (n: number) =>
    setTimes((cur) => {
      const next = cur.slice(0, n);
      while (next.length < n) next.push(nextTime(next));
      return next;
    });
  const setTimeAt = (i: number, v: string) => setTimes((cur) => cur.map((t, j) => (j === i ? v : t)));
  const toggleDay = (d: number) => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!weekdays.length) return setError('Escolha pelo menos um dia da semana.');
    if (chosenArea === null) return setError('Escolha a área da vida deste hábito.');
    if (times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return setError('Preencha todos os horários.');
    if (new Set(times).size !== times.length) return setError('Os horários do dia não podem se repetir.');
    const perDay = perTime * Math.max(1, times.length);
    if (!Number.isInteger(perTime) || perTime < 1) return setError('Informe os minutos de cada vez.');
    if (perDay > 720) return setError('A meta do dia não pode passar de 12 horas (minutos por vez × vezes ao dia).');
    try {
      await save.mutateAsync({
        id: habit?.id,
        input: { name: name.trim(), areaId: chosenArea, icon, minMinutes: perDay, weekdays: [...weekdays].sort(), times: [...times].sort() },
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar. Tente novamente.');
    }
  }

  return (
    <Modal title={habit ? 'Editar hábito' : 'Novo hábito'} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Nome">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="Ex.: Academia" />
        </Field>
        <Field label="Área da vida" hint="É a esfera do universo que este hábito faz crescer.">
          <AreaSelect areas={areas} value={chosenArea} onChange={setAreaId} onManage={onManageAreas} />
        </Field>

        <Field label={times.length > 1 ? 'Duração mínima de cada vez' : 'Duração mínima'} hint={times.length > 1 ? `Meta do dia: ${times.length} × ${perTime} min = ${times.length * perTime} min. O hábito conclui quando o tempo do dia atinge a meta.` : 'O hábito conta como concluído quando o tempo do dia atinge esse valor.'}>
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((m) => (
              <button type="button" key={m} onClick={() => setPerTime(m)} aria-pressed={perTime === m} className={`rounded-lg border px-3 py-2 text-sm ${perTime === m ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {m >= 60 ? `${m / 60}h` : `${m}min`}
              </button>
            ))}
            <input type="number" min={1} max={720} value={perTime} onChange={(e) => setPerTime(Number(e.target.value))} className={`${inputCls} !w-24`} aria-label="Minutos" />
            <span className="text-sm text-muted">min</span>
          </div>
        </Field>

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

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Vezes ao dia e horários</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Vezes ao dia">
            {[0, 1, 2, 3, 4, 5, 6].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={times.length === n} onClick={() => setCount(n)} className={`rounded-lg border px-3 py-2 text-sm ${times.length === n ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {n === 0 ? 'Sem horário' : `${n}×`}
              </button>
            ))}
          </div>
          {times.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {times.map((t, i) => (
                <label key={i} className="text-xs text-muted">
                  {times.length > 1 ? `${i + 1}ª vez` : 'Horário'}
                  <input type="time" required className={`${inputCls} mt-1`} value={t} onChange={(e) => setTimeAt(i, e.target.value)} aria-label={`Horário da ${i + 1}ª vez`} />
                </label>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-dim">
            {times.length === 0
              ? 'Sem horário, o hábito não gera lembretes.'
              : times.length === 1
                ? `Você será lembrado no horário escolhido, enquanto a meta de ${perTime} min do dia não for cumprida.`
                : `Cada vez tem ${perTime} min, então a meta do dia é ${times.length * perTime} min (ex.: ${times.slice(0, 2).sort().join(' e ')}). Cada horário gera um lembrete se você ainda não tiver praticado essa vez.`}
          </p>
        </fieldset>

        <IconPicker value={icon} onChange={setIcon} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          {habit ? (
            <ConfirmDelete
              label="Excluir hábito"
              warning="Isso apaga o hábito e todo o histórico de tempo dele. Não dá para desfazer."
              pending={del.isPending}
              onConfirm={async () => {
                await del.mutateAsync(habit.id);
                onClose();
              }}
            />
          ) : (
            <span />
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
            <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : habit ? 'Salvar hábito' : 'Criar hábito'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
