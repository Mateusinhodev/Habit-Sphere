import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useAreas, useDeleteHabit, useSaveHabit } from '../api/hooks';
import type { Habit, HabitInput } from '../api/types';
import { ICONS, WEEKDAY_ORDER, WEEKDAY_SHORT } from '../lib/palette';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, IconPicker, inputCls, Modal } from './ui';
import { AreaSelect } from './AreaSelect';

const PRESETS = [15, 30, 45, 60, 120];

export function HabitForm({ habit, onClose, onManageAreas }: { habit?: Pick<Habit, 'id'> & HabitInput; onClose: () => void; onManageAreas?: () => void }) {
  const { data: areaData } = useAreas();
  const areas = areaData?.areas ?? [];
  const [name, setName] = useState(habit?.name ?? '');
  const [areaId, setAreaId] = useState<number | null>(habit?.areaId ?? null);
  const [icon, setIcon] = useState(habit?.icon ?? ICONS[0]);
  const [minMinutes, setMinMinutes] = useState(habit?.minMinutes ?? 30);
  const [weekdays, setWeekdays] = useState<number[]>(habit?.weekdays ?? [1, 2, 3, 4, 5]);
  const [error, setError] = useState('');
  const save = useSaveHabit();
  const del = useDeleteHabit();

  const chosenArea = areaId ?? areas[0]?.id ?? null;
  const toggleDay = (d: number) => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!weekdays.length) return setError('Escolha pelo menos um dia da semana.');
    if (chosenArea === null) return setError('Escolha a área da vida deste hábito.');
    try {
      await save.mutateAsync({
        id: habit?.id,
        input: { name: name.trim(), areaId: chosenArea, icon, minMinutes, weekdays: [...weekdays].sort() },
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

        <Field label="Duração diária mínima" hint="O hábito conta como concluído quando o tempo do dia atinge esse valor.">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((m) => (
              <button type="button" key={m} onClick={() => setMinMinutes(m)} aria-pressed={minMinutes === m} className={`rounded-lg border px-3 py-2 text-sm ${minMinutes === m ? 'border-gold bg-gold/15 text-gold' : 'border-line bg-panel2 text-muted'}`}>
                {m >= 60 ? `${m / 60}h` : `${m}min`}
              </button>
            ))}
            <input type="number" min={1} max={720} value={minMinutes} onChange={(e) => setMinMinutes(Number(e.target.value))} className={`${inputCls} !w-24`} aria-label="Minutos" />
            <span className="text-sm text-muted">min</span>
          </div>
        </Field>

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Dias da semana</legend>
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
