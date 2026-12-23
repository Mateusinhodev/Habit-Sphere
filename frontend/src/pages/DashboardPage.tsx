import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDashboard, useHabits, useStartTimer, useStopTimer } from '../api/hooks';
import type { DashboardActivity, DashboardHabit } from '../api/types';
import { ActivityForm } from '../components/ActivityForm';
import { AreaManager } from '../components/AreaManager';
import { FocusScreen } from '../components/FocusScreen';
import { HabitDots } from '../components/ReportParts';
import { HabitForm } from '../components/HabitForm';
import { HealthSection } from '../components/HealthSection';
import { TodoSection } from '../components/TodoSection';
import { ManualForm, type ManualTarget } from '../components/ManualForm';
import { btnGhost, btnPrimary, Spinner, useNow } from '../components/ui';
import { nextSlot } from '../lib/habitAlerts';
import { DigitalClock } from '../components/DigitalClock';
import { byTime, formatClock, formatDuration, longDate, perTimeMinutes } from '../lib/format';
import { COLORS } from '../lib/palette';
import { useAuth } from '../store/auth';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '../components/Icon';

const MAX_HABITS = 10;
const MAX_ACTIVITIES = 40;

function StatCard({ icon, value, label }: { icon: string; value: string | number; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <Icon name={icon} size={20} className="text-gold" />
      <div className="mt-2 font-mono text-2xl font-bold">{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  );
}

function HabitRow({ h, fetchedAt, onManual, onEdit, onFocus }: { h: DashboardHabit; fetchedAt: number; onManual: () => void; onEdit: () => void; onFocus: () => void }) {
  const now = useNow(h.running);
  const start = useStartTimer();
  const stop = useStopTimer();
  const seconds = h.seconds + (h.running ? Math.max(0, (now - fetchedAt) / 1000) : 0);
  const progress = Math.min(1, seconds / h.goalSeconds);
  const color = COLORS[h.color];
  const done = seconds >= h.goalSeconds;
  const busy = start.isPending || stop.isPending;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-panel px-4 py-3.5 sm:flex-nowrap">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}33`, color }} aria-hidden><Icon name={h.icon} size={20} /></div>
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold">{h.name}</span>
          {done && <span className="rounded-full bg-ok/15 px-2 py-0.5 text-xs font-semibold text-ok">Concluído</span>}
        </div>
        <div className="mt-0.5 font-mono text-xs text-muted">
          {h.areaName} · meta {h.times.length > 1 ? `${h.times.length} × ${formatDuration(perTimeMinutes(h.minMinutes, h.times.length) * 60)} = ${formatDuration(h.goalSeconds)}` : formatDuration(h.goalSeconds)} · {h.streak > 0 ? `${h.streak} ${h.streak === 1 ? 'dia seguido' : 'dias seguidos'}` : 'sem sequência'}
          {!h.scheduledToday && ' · folga hoje'}
        </div>
        <div className="mt-1.5"><HabitDots recent={h.recent} color={color} name={h.name} /></div>
        {h.times.length > 0 && (
          <div className="mt-0.5 font-mono text-xs text-muted">
            <Icon name="alarm" size={13} className="mr-1 inline align-text-bottom" />
            {h.times.join(' · ')}
            {h.scheduledToday && ` · ${Math.min(h.timesDone, h.times.length)}/${h.times.length} ${h.times.length === 1 ? 'vez' : 'vezes'} hoje`}
            {nextSlot(h) && <span className="text-gold"> · próxima {nextSlot(h)}</span>}
          </div>
        )}
      </div>
      <div className="w-full sm:w-44">
        <div className="h-1.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${h.name}`}>
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${progress * 100}%`, background: color }} />
        </div>
        <div className="mt-1 font-mono text-xs text-dim">{formatDuration(seconds)} de {formatDuration(h.goalSeconds)}</div>
      </div>
      <div className="w-20 text-right font-mono text-lg tabular-nums" aria-live="off">{h.running || seconds > 0 ? formatClock(seconds) : '--:--'}</div>
      <div className="flex gap-2">
        <button onClick={onManual} title="Registrar tempo manualmente" aria-label={`Registrar tempo de ${h.name} manualmente`} className="h-10 w-10 rounded-full border border-line bg-panel2 flex items-center justify-center text-muted hover:text-ink"><Icon name="manual" size={18} /></button>
        <button onClick={onEdit} title="Editar hábito" aria-label={`Editar ${h.name}`} className="h-10 w-10 rounded-full border border-line bg-panel2 flex items-center justify-center text-muted hover:text-ink"><Icon name="edit" size={17} /></button>
        {h.running && (
          <button onClick={onFocus} title="Abrir tela de foco" aria-label={`Abrir tela de foco de ${h.name}`} className="h-10 w-10 rounded-full border border-line bg-panel2 flex items-center justify-center text-muted hover:text-ink"><Icon name="focus" size={17} /></button>
        )}
        <button
          disabled={busy}
          onClick={() => (h.running ? stop.mutate({ kind: 'habit', id: h.id, name: h.name }) : start.mutate({ kind: 'habit', id: h.id }, { onSuccess: onFocus }))}
          aria-label={h.running ? `Pausar ${h.name}` : `Iniciar ${h.name}`}
          title={h.running ? 'Pausar' : 'Iniciar cronômetro'}
          className="flex h-10 w-10 items-center justify-center rounded-full font-bold text-[#0a0a14]"
          style={{ background: color }}
        >
          {h.running ? <Icon name="pause" size={18} /> : <Icon name="play" size={18} />}
        </button>
      </div>
    </li>
  );
}

function ActivityRow({ a, fetchedAt, onManual, onEdit }: { a: DashboardActivity; fetchedAt: number; onManual: () => void; onEdit: () => void }) {
  const now = useNow(a.running);
  const start = useStartTimer();
  const stop = useStopTimer();
  const seconds = a.seconds + (a.running ? Math.max(0, (now - fetchedAt) / 1000) : 0);
  const color = COLORS[a.color];
  const busy = start.isPending || stop.isPending;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-panel px-4 py-3.5 sm:flex-nowrap">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}33`, color }} aria-hidden><Icon name={a.icon} size={20} /></div>
      <div className="min-w-0 flex-1 basis-40">
        <div className="truncate font-semibold">{a.name}</div>
        <div className="mt-0.5 font-mono text-xs text-muted">{a.areaName} · hoje {seconds > 0 ? formatDuration(seconds) : 'sem registro'}</div>
      </div>
      <div className="w-20 text-right font-mono text-lg tabular-nums" aria-live="off">{a.running || seconds > 0 ? formatClock(seconds) : '--:--'}</div>
      <div className="flex gap-2">
        <button onClick={onManual} title="Registrar tempo manualmente" aria-label={`Registrar tempo de ${a.name} manualmente`} className="h-10 w-10 rounded-full border border-line bg-panel2 flex items-center justify-center text-muted hover:text-ink"><Icon name="manual" size={18} /></button>
        <button onClick={onEdit} title="Editar hobby" aria-label={`Editar ${a.name}`} className="h-10 w-10 rounded-full border border-line bg-panel2 flex items-center justify-center text-muted hover:text-ink"><Icon name="edit" size={17} /></button>
        <button
          disabled={busy}
          onClick={() => (a.running ? stop.mutate({ kind: 'activity', id: a.id, name: a.name }) : start.mutate({ kind: 'activity', id: a.id }))}
          aria-label={a.running ? `Pausar ${a.name}` : `Iniciar ${a.name}`}
          title={a.running ? 'Pausar' : 'Iniciar cronômetro'}
          className="flex h-10 w-10 items-center justify-center rounded-full font-bold text-[#0a0a14]"
          style={{ background: color }}
        >
          {a.running ? <Icon name="pause" size={18} /> : <Icon name="play" size={18} />}
        </button>
      </div>
    </li>
  );
}

export function DashboardPage() {
  const { data, isLoading, dataUpdatedAt, error } = useDashboard();
  const { data: habitList } = useHabits();
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.get('novo') === '1');
  useEffect(() => {
    if (params.get('novo') === '1') {
      setCreating(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);
  const [editing, setEditing] = useState<number | null>(null);
  const [manual, setManual] = useState<ManualTarget | null>(null);
  const [creatingActivity, setCreatingActivity] = useState(false);
  const [editingActivity, setEditingActivity] = useState<number | null>(null);
  const [areasOpen, setAreasOpen] = useState(false);
  const [focusId, setFocusId] = useState<number | null>(null);

  if (isLoading) return <Spinner />;
  if (error || !data) return <p className="py-16 text-center text-danger">Não foi possível carregar o painel. <button className="underline" onClick={() => qc.invalidateQueries({ queryKey: ['dashboard'] })}>Tentar de novo</button></p>;

  // em ordem de horário (sem horário no fim)
  const scheduled = byTime(data.habits.filter((h) => h.scheduledToday || h.status !== 'rest'));
  const resting = byTime(data.habits.filter((h) => !h.scheduledToday && h.status === 'rest'));
  const s = data.summary;
  const editingHabit = habitList?.habits.find((h) => h.id === editing);
  const focusHabit = data.habits.find((h) => h.id === focusId);
  const editingAct = data.activities.find((a) => a.id === editingActivity);
  const atLimit = data.habits.length >= MAX_HABITS;

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Olá, {user?.name.split(' ')[0]}</h1>
          <p className="text-sm text-muted first-letter:uppercase">{longDate(data.date)}</p>
        </div>
        <DigitalClock />
      </div>

      <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6" aria-label="Resumo do dia">
        <StatCard icon="done" value={`${s.completed}/${s.scheduled}`} label="Concluídos hoje" />
        <StatCard icon="hourglass" value={s.pending} label="Pendentes" />
        <StatCard icon="play" value={s.inProgress} label="Em andamento" />
        <StatCard icon="timer" value={formatDuration(s.totalSeconds)} label="Tempo investido" />
        <StatCard icon="chart" value={`${s.completionPercent}%`} label="Conclusão do dia" />
        <StatCard icon="flame" value={data.streak.current} label={`Dias seguidos com 100% dos hábitos · recorde ${data.streak.best}`} />
      </section>


      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base font-semibold">Hábitos de hoje</h2>
        <div className="flex gap-2">
        <button className={btnGhost} onClick={() => setAreasOpen(true)}>Áreas</button>
        <button className={btnPrimary} onClick={() => setCreating(true)} disabled={atLimit} title={atLimit ? 'Você chegou ao limite de 10 hábitos ativos' : undefined}>
          + Novo hábito <span className="font-mono text-xs opacity-70">{data.habits.length}/{MAX_HABITS}</span>
        </button>
        </div>
      </div>

      {data.habits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-panel/50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold">Seu universo está vazio</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Crie um hábito (ex.: academia, 1h) ou registre um hobby (ex.: futebol) para ver a esfera da sua área da vida nascer.</p>
          <button className={`${btnPrimary} mt-5`} onClick={() => setCreating(true)}>Criar primeiro hábito</button>
        </div>
      ) : (
        <>
          {scheduled.length === 0 && <p className="mb-3 text-sm text-muted">Nenhum hábito agendado para hoje.</p>}
          <ul className="flex flex-col gap-2.5">
            {scheduled.map((h) => (
              <HabitRow key={h.id} h={h} fetchedAt={dataUpdatedAt} onManual={() => setManual({ kind: 'habit', id: h.id, name: h.name, goalSeconds: h.goalSeconds, seconds: h.seconds })} onEdit={() => setEditing(h.id)} onFocus={() => setFocusId(h.id)} />
            ))}
          </ul>
          {resting.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-sm text-muted">Folga hoje ({resting.length})</summary>
              <ul className="mt-3 flex flex-col gap-2.5">
                {resting.map((h) => (
                  <HabitRow key={h.id} h={h} fetchedAt={dataUpdatedAt} onManual={() => setManual({ kind: 'habit', id: h.id, name: h.name, goalSeconds: h.goalSeconds, seconds: h.seconds })} onEdit={() => setEditing(h.id)} onFocus={() => setFocusId(h.id)} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <div className="mb-3 mt-10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-base font-semibold">Hobbies</h2>
          <p className="text-xs text-muted">Avulsas, sem meta: jogar bola, videogame, vôlei…</p>
        </div>
        <button className={btnGhost} onClick={() => setCreatingActivity(true)} disabled={data.activities.length >= MAX_ACTIVITIES}>+ Novo hobby</button>
      </div>
      {data.activities.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-sm text-muted">Nenhum hobby ainda. Crie um para cronometrar o que você faz fora da rotina.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {data.activities.map((a) => (
            <ActivityRow key={a.id} a={a} fetchedAt={dataUpdatedAt} onManual={() => setManual({ kind: 'activity', id: a.id, name: a.name })} onEdit={() => setEditingActivity(a.id)} />
          ))}
        </ul>
      )}

      <TodoSection />

      <HealthSection />

      {creating && <HabitForm onClose={() => setCreating(false)} onManageAreas={() => setAreasOpen(true)} />}
      {focusHabit && <FocusScreen habit={focusHabit} fetchedAt={dataUpdatedAt} onClose={() => setFocusId(null)} />}
      {editingHabit && <HabitForm habit={editingHabit} onClose={() => setEditing(null)} onManageAreas={() => setAreasOpen(true)} />}
      {manual && <ManualForm target={manual} onClose={() => setManual(null)} />}
      {creatingActivity && <ActivityForm onClose={() => setCreatingActivity(false)} onManageAreas={() => setAreasOpen(true)} />}
      {editingAct && <ActivityForm activity={{ id: editingAct.id, name: editingAct.name, areaId: editingAct.areaId, icon: editingAct.icon }} onClose={() => setEditingActivity(null)} onManageAreas={() => setAreasOpen(true)} />}
      {areasOpen && <AreaManager onClose={() => setAreasOpen(false)} />}
    </>
  );
}

