import { useMemo, useState } from 'react';
import { useDashboard, useHabits, useSettings } from '../api/hooks';
import type { Habit } from '../api/types';
import { GoalsCard } from '../components/GoalsCard';
import { HabitForm } from '../components/HabitForm';
import { SleepCard } from '../components/SleepCard';
import { Spinner } from '../components/ui';
import { WaterCard } from '../components/WaterCard';
import { formatDuration } from '../lib/format';
import { COLORS, WEEKDAY_ORDER, WEEKDAY_SHORT } from '../lib/palette';
import { buildRoutine, type RoutineHabit, type SlotStatus } from '../lib/routine';
import { nowHHMM } from '../lib/habitAlerts';
import { useAuth } from '../store/auth';
import { Icon } from '../components/Icon';

const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const dur = (min: number) => formatDuration(min * 60);

const STATUS: Record<SlotStatus, { label: string; cls: string } | null> = {
  done: { label: 'feita', cls: 'bg-ok/15 text-ok' },
  due: { label: 'na hora', cls: 'bg-gold/20 text-gold' },
  upcoming: null,
  planned: null,
};

function HabitSlot({ s, onEdit }: { s: RoutineHabit; onEdit: () => void }) {
  const color = COLORS[s.habit.color];
  const st = STATUS[s.status];
  return (
    <div className={`rounded-xl border bg-panel px-3.5 py-3 ${s.status === 'due' ? 'border-gold/60' : 'border-line'} ${s.status === 'done' ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}33`, color }} aria-hidden><Icon name={s.habit.icon} size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{s.habit.name}</span>
            {st && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.cls}`}>{st.label}</span>}
          </div>
          <div className="mt-0.5 font-mono text-xs text-muted">
            {s.habit.areaName} · ≈ {dur(s.minutes)}
            {s.of > 1 && ` · vez ${s.slot} de ${s.of}`}
          </div>
          {s.warnings.map((w) => (
            <p key={w} className="mt-1.5 flex items-start gap-1.5 text-xs text-gold"><Icon name="warning" size={13} className="mt-0.5 shrink-0" />{w}</p>
          ))}
        </div>
        <button onClick={onEdit} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:text-ink" aria-label={`Editar horário de ${s.habit.name}`} title="Editar hábito"><Icon name="edit" size={15} /></button>
      </div>
    </div>
  );
}

export function RoutinePage() {
  const { data: dash } = useDashboard();
  const { data: habitList } = useHabits();
  const { data: settings } = useSettings();
  const tz = useAuth((s) => s.user?.timezone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [picked, setPicked] = useState<number | null>(null);
  const [editing, setEditing] = useState<Habit | null>(null);

  const todayWd = dash ? weekdayOf(dash.date) : null;
  const wd = picked ?? todayWd;
  const isToday = wd !== null && wd === todayWd;

  const routine = useMemo(() => {
    if (!habitList || !settings || wd === null) return null;
    return buildRoutine({
      habits: habitList.habits,
      wakeTime: settings.wakeTime,
      bedTime: settings.bedTime,
      weekday: wd,
      today: isToday && dash ? { habits: dash.habits, now: nowHHMM(tz) } : undefined,
    });
  }, [habitList, settings, wd, isToday, dash, tz]);

  if (!routine || !settings || wd === null) return <Spinner />;
  const withSlots = routine.items.some((i) => i.kind === 'habit');

  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Rotina</h1>
      <p className="mb-5 text-sm text-muted">Seu dia organizado pelos horários dos hábitos, entre a hora de acordar e a de dormir.</p>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0">
          <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1" role="tablist" aria-label="Dia da semana">
            {WEEKDAY_ORDER.map((d) => (
              <button key={d} role="tab" aria-selected={wd === d} onClick={() => setPicked(d)} className={`relative flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${wd === d ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>
                {WEEKDAY_SHORT[d]}
                {d === todayWd && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-gold" title="Hoje" aria-label="hoje" />}
              </button>
            ))}
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2 text-center">
            {[
              [dur(routine.awakeMinutes), 'acordado'],
              [dur(routine.plannedMinutes), 'em hábitos'],
              [dur(routine.freeMinutes), 'livre'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl border border-line bg-panel p-3">
                <div className="font-mono text-lg font-bold">{v}</div>
                <div className="text-[11px] text-muted">{l}</div>
              </div>
            ))}
          </div>
          {routine.conflicts > 0 && (
            <p role="status" className="mb-4 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-sm text-gold">
              {routine.conflicts} {routine.conflicts === 1 ? 'horário se sobrepõe' : 'horários se sobrepõem'} a outro hábito. Ajuste tocando no lápis do hábito.
            </p>
          )}

          <ol className="relative ml-2 border-l border-line pl-6" aria-label="Linha do tempo do dia">
            {routine.items.map((it) => {
              const key = it.kind === 'habit' ? `h${it.habit.id}-${it.slot}` : it.kind;
              return (
                <li key={key} className="relative pb-4 last:pb-0">
                  <span
                    className={`absolute -left-[31px] top-3 h-3 w-3 rounded-full border-2 border-bg ${it.kind === 'habit' ? '' : it.kind === 'now' ? 'bg-danger' : 'bg-gold'}`}
                    style={it.kind === 'habit' ? { background: COLORS[it.habit.color] } : undefined}
                    aria-hidden
                  />
                  <div className="flex items-start gap-3">
                    <span className={`w-12 shrink-0 pt-2.5 font-mono text-sm ${it.kind === 'now' ? 'font-bold text-danger' : 'text-muted'}`}>{it.time}</span>
                    <div className="min-w-0 flex-1">
                      {it.kind === 'habit' && <HabitSlot s={it} onEdit={() => setEditing(it.habit)} />}
                      {it.kind === 'wake' && <div className="pt-2 text-sm font-semibold"><Icon name="sunrise" size={16} className="mr-1.5 inline align-text-bottom text-gold" />Acordar <span className="font-normal text-muted">· início do dia</span></div>}
                      {it.kind === 'bed' && <div className="pt-2 text-sm font-semibold"><Icon name="sleep" size={16} className="mr-1.5 inline align-text-bottom text-violet" />Dormir <span className="font-normal text-muted">· {dur(routine.sleepMinutes)} até acordar</span></div>}
                      {it.kind === 'now' && <div className="pt-2 text-xs font-semibold text-danger">agora</div>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {!withSlots && (
            <p className="mt-4 rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">
              Nenhum hábito com horário neste dia. Defina horários ao criar ou editar um hábito e ele aparece aqui.
            </p>
          )}

          {routine.unscheduled.length > 0 && (
            <section className="mt-5 rounded-2xl border border-line bg-panel p-4">
              <h2 className="mb-2 text-sm font-semibold">Sem horário definido</h2>
              <ul className="flex flex-wrap gap-2">
                {routine.unscheduled.map((h) => (
                  <li key={h.id}>
                    <button className="rounded-full border border-line bg-panel2 px-3.5 py-1.5 text-sm text-muted hover:text-ink" onClick={() => setEditing(h)} aria-label={`Definir horário de ${h.name}`}>
                      <Icon name={h.icon} size={14} className="mr-1.5 inline align-text-bottom" />{h.name} <span className="ml-1 text-xs underline">definir horário</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          <GoalsCard />
          <SleepCard />
          <WaterCard />
        </div>
      </div>

      {editing && <HabitForm habit={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
