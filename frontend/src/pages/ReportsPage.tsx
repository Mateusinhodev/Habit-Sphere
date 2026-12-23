import { useMemo, useState } from 'react';
import { useOverview, useProfile, useReport, useScorecard } from '../api/hooks';
import type { DayPoint, RangeSummary, ReportPeriod, ReportQuery } from '../api/types';
import { Icon } from '../components/Icon';
import { BarChart, Card, DeltaBadge, HabitHeat, HeatCalendar, HeatLegend, ProgressRow, Section, StatCard } from '../components/ReportParts';
import { Spinner } from '../components/ui';
import { addDays, formatDuration, pct, shortDate } from '../lib/format';
import { KINDS, missionXp } from '../lib/goals';
import { COLORS, tone, WEEKDAY_SHORT } from '../lib/palette';
import { formatMinutes, formatMl, offsetLabel, rangeLabel } from '../lib/reports';

const PERIODS: { key: ReportPeriod; label: string }[] = [
  { key: 'daily', label: 'Dia' },
  { key: 'weekly', label: 'Semana' },
  { key: 'monthly', label: 'Mês' },
  { key: 'yearly', label: 'Ano' },
  { key: 'custom', label: 'Livre' },
];
const MAX_DAYS = 366;
/** passos "redondos" do eixo: minutos (15, 30, 1h…) e mililitros */
const MIN_STEPS = [5, 10, 15, 30, 60, 120, 180, 240, 360, 480, 720, 1440];
const ML_STEPS = [100, 250, 500, 1000, 2000, 4000];
const LIST_NAMES: Record<string, string> = { work: 'Trabalho', personal: 'Pessoal', home: 'Casa' };

type Metric = 'rate' | 'time' | 'water' | 'sleep' | 'todos';
const METRICS: { key: Metric; label: string }[] = [
  { key: 'rate', label: 'Conclusão' },
  { key: 'time', label: 'Tempo' },
  { key: 'water', label: 'Água' },
  { key: 'sleep', label: 'Sono' },
  { key: 'todos', label: 'Afazeres' },
];

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;

/** Cartão do placar fixo (hoje / semana / mês). */
function ScoreBox({ title, sub, s }: { title: string; sub: string; s: RangeSummary }) {
  const rows: [string, string][] = [
    ['Hábitos', s.habits.scheduled ? `${s.habits.completed}/${s.habits.scheduled} · ${pct(s.habits.rate)}` : '—'],
    ['Tempo', formatDuration(s.habits.seconds + s.hobbiesSeconds)],
    ['Água', s.water.days > 1 ? `média ${formatMl(s.water.avgMl)}/dia` : `${formatMl(s.water.totalMl)} de ${formatMl(s.water.goalMl)}`],
    ['Sono', s.sleep.nights ? `${formatMinutes(s.sleep.avgMinutes)}${s.sleep.nights > 1 ? ' (média)' : ''}` : 'sem registro'],
    ['Afazeres', `${s.todos.done} concluído${s.todos.done === 1 ? '' : 's'}${s.todos.overdueOpen ? ` · ${s.todos.overdueOpen} atrasado${s.todos.overdueOpen === 1 ? '' : 's'}` : ''}`],
    ['Missões', `${s.missions.done} (+${s.missions.xp} XP)`],
  ];
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="font-display text-base font-semibold">{title}</h3>
        <span className="text-[11px] text-dim">{sub}</span>
      </div>
      <dl className="space-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-mono text-xs">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function WeekdayBars({ items }: { items: { weekday: number; seconds: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.seconds));
  const best = items.some((i) => i.seconds > 0) ? items.reduce((b, i) => (i.seconds > b.seconds ? i : b)).weekday : null;
  return (
    <div>
      <div className="flex h-40 items-end gap-2" role="img" aria-label={items.map((i) => `${WEEKDAY_SHORT[i.weekday]}: ${formatDuration(i.seconds)}`).join('; ')}>
        {items.map((i) => (
          <div key={i.weekday} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${WEEKDAY_SHORT[i.weekday]}: ${formatDuration(i.seconds)}`}>
            <span className={`font-mono text-[10px] ${i.weekday === best ? 'font-bold text-gold' : 'text-dim'}`}>{i.seconds ? formatDuration(i.seconds) : ''}</span>
            <div className={`w-full rounded-t ${i.weekday === best ? 'bg-gold' : 'bg-gold/45'}`} style={{ height: `${(i.seconds / max) * 82}%`, minHeight: i.seconds ? 3 : 0 }} />
            <span className={`text-[11px] ${i.weekday === best ? 'font-semibold text-ink' : 'text-dim'}`}>{WEEKDAY_SHORT[i.weekday]}</span>
          </div>
        ))}
      </div>
      {best !== null && <p className="mt-2 text-xs text-muted">Seu dia mais forte: <strong className="text-ink">{WEEKDAY_SHORT[best]}</strong>.</p>}
    </div>
  );
}

export function ReportsPage() {
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [anchor, setAnchor] = useState<string | undefined>();
  const [compare, setCompare] = useState(true);
  const [metric, setMetric] = useState<Metric>('rate');
  const [draft, setDraft] = useState<{ from: string; to: string }>({ from: '', to: '' });
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);

  const score = useScorecard();
  const customError = useMemo(() => {
    if (period !== 'custom') return null;
    if (!draft.from || !draft.to) return 'Escolha a data inicial e a final.';
    if (draft.from > draft.to) return 'A data inicial precisa ser antes da final.';
    if (daysBetween(draft.from, draft.to) > MAX_DAYS) return `O período pode ter no máximo ${MAX_DAYS} dias.`;
    return null;
  }, [period, draft]);

  const query: ReportQuery = period === 'custom' ? { period, ...(custom ?? {}) } : { period, date: anchor };
  const ready = period !== 'custom' || custom !== null;
  const habitsQ = useReport(query, ready);
  const overviewQ = useOverview(query, ready);
  const data = habitsQ.data;
  const ov = overviewQ.data;

  const change = (p: ReportPeriod) => {
    setPeriod(p);
    setAnchor(undefined);
    if (p === 'custom' && !draft.from) {
      const today = score.data?.today ?? new Date().toISOString().slice(0, 10);
      const d = { from: addDays(today, -29), to: today };
      setDraft(d);
      setCustom(d);
    }
  };
  const move = (dir: -1 | 1) => {
    if (!ov) return;
    if (period === 'custom') {
      const n = daysBetween(ov.from, ov.to);
      const next = dir < 0 ? { from: addDays(ov.from, -n), to: addDays(ov.from, -1) } : { from: addDays(ov.to, 1), to: addDays(ov.to, n) };
      setDraft(next);
      setCustom(next);
    } else setAnchor(dir < 0 ? addDays(ov.from, -1) : addDays(ov.to, 1));
  };
  const isCurrent = !ov || ov.to >= ov.today;
  const prev = compare ? ov?.previousSummary ?? null : null;
  const s = ov?.summary;
  const hasAnything = !!ov && (ov.summary.habits.scheduled > 0 || ov.summary.habits.seconds > 0 || ov.summary.hobbiesSeconds > 0 || ov.summary.water.totalMl > 0 || ov.summary.sleep.nights > 0 || ov.summary.todos.done > 0 || ov.summary.missions.done > 0);
  const profile = useProfile().data;
  const mission = ov ? missionXp(ov.year.byKind) : null;
  const habitById = new Map((data?.habits ?? []).map((h) => [h.id, h]));
  const areaById = new Map((data?.areas ?? []).map((a) => [a.id, a]));

  const chart: Record<Metric, { value: (p: DayPoint) => number | null; color: string; format: (n: number) => string; goal?: number; agg: 'sum' | 'avg'; max?: number; steps?: number[]; title: string }> = {
    rate: { value: (p) => (p.scheduled ? (p.completed / p.scheduled) * 100 : null), color: '#6EE7B7', format: (n) => `${Math.round(n)}%`, agg: 'avg', max: 100, title: 'Hábitos concluídos por dia (% dos agendados)' },
    time: { value: (p) => p.seconds / 60, color: '#F2B84B', format: (n) => formatMinutes(n), agg: 'sum', steps: MIN_STEPS, title: 'Tempo investido por dia' },
    water: { value: (p) => p.waterMl, color: '#60A5FA', format: (n) => formatMl(n), goal: s?.water.goalMl, agg: 'avg', steps: ML_STEPS, title: 'Água por dia' },
    sleep: { value: (p) => p.sleepMinutes, color: '#A78BFA', format: (n) => formatMinutes(n), goal: s?.sleep.goalMinutes, agg: 'avg', steps: MIN_STEPS, title: 'Horas de sono por noite' },
    todos: { value: (p) => p.todosDone, color: '#FB923C', format: (n) => String(Math.round(n * 10) / 10), agg: 'sum', title: 'Afazeres concluídos por dia' },
  };
  const c = chart[metric];
  const long = (ov?.days.length ?? 0) > 45;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Relatórios</h1>
          <p className="text-sm text-muted">Hábitos, rotina, sono, água, afazeres e missões — por dia, semana, mês, ano ou o período que você escolher.</p>
        </div>
      </div>

      <Section title="Placar" subtitle="O que está sendo cumprido hoje, nesta semana e neste mês.">
        {score.isLoading && <Spinner />}
        {score.data && (
          <div className="grid gap-3 md:grid-cols-3">
            <ScoreBox title="Hoje" sub={shortDate(score.data.ranges.day.from)} s={score.data.ranges.day.summary} />
            <ScoreBox title="Esta semana" sub={`${shortDate(score.data.ranges.week.from)} – hoje`} s={score.data.ranges.week.summary} />
            <ScoreBox title="Este mês" sub={`${shortDate(score.data.ranges.month.from)} – hoje`} s={score.data.ranges.month.summary} />
          </div>
        )}
      </Section>

      <div className="sticky top-0 z-10 -mx-1 mb-5 flex flex-wrap items-center gap-3 bg-bg/90 px-1 py-3 backdrop-blur">
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1" role="tablist" aria-label="Período">
          {PERIODS.map((p) => (
            <button key={p.key} role="tab" aria-selected={period === p.key} onClick={() => change(p.key)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${period === p.key ? 'bg-panel3 text-ink' : 'text-muted'}`}>{p.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button aria-label="Período anterior" disabled={!ov} onClick={() => move(-1)} className="h-9 w-9 rounded-lg border border-line bg-panel text-muted hover:text-ink">‹</button>
          <span className="min-w-40 text-center font-mono text-sm">{ov ? rangeLabel(ov.from, ov.to) : '…'}</span>
          <button aria-label="Próximo período" disabled={isCurrent} onClick={() => move(1)} className="h-9 w-9 rounded-lg border border-line bg-panel text-muted hover:text-ink">›</button>
        </div>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="h-4 w-4 accent-[#F2B84B]" />
          Comparar com o período anterior
        </label>
        {period === 'custom' && (
          <form
            className="flex w-full flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!customError) setCustom({ ...draft });
            }}
          >
            <label className="text-xs text-muted">De
              <input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className="mt-1 block rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-ink" />
            </label>
            <label className="text-xs text-muted">Até
              <input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className="mt-1 block rounded-lg border border-line bg-panel px-3 py-1.5 text-sm text-ink" />
            </label>
            <button type="submit" disabled={!!customError} className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-bg disabled:opacity-40">Aplicar</button>
            {customError && <span role="alert" className="pb-2 text-xs text-danger">{customError}</span>}
          </form>
        )}
      </div>

      {(overviewQ.isLoading || habitsQ.isLoading) && ready && <Spinner />}
      {(overviewQ.error || habitsQ.error) && <p className="py-10 text-center text-danger">Não foi possível carregar o relatório.</p>}

      {ov && s && data && (
        <>
          {!hasAnything ? (
            <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">Nada registrado neste período. Registre hábitos, água, sono, afazeres ou missões para ver o relatório.</p>
          ) : (
            <>
              <Section title="Resumo do período" subtitle={prev && ov.previous ? `Comparado com ${rangeLabel(ov.previous.from, ov.previous.to)} (mesmo número de dias).` : undefined}>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard value={pct(s.habits.rate)} label="Hábitos concluídos" hint={`${s.habits.completed} de ${s.habits.scheduled} agendados`}>
                    {prev && <DeltaBadge cur={s.habits.rate} prev={prev.habits.rate} unit="pp" />}
                  </StatCard>
                  <StatCard value={formatDuration(s.habits.seconds + s.hobbiesSeconds)} label="Tempo investido" hint={s.hobbiesSeconds ? `${formatDuration(s.hobbiesSeconds)} em hobbies` : undefined}>
                    {prev && <DeltaBadge cur={s.habits.seconds + s.hobbiesSeconds} prev={prev.habits.seconds + prev.hobbiesSeconds} />}
                  </StatCard>
                  <StatCard value={pct(s.slots.planned ? s.slots.onTime / s.slots.planned : null)} label="Horários cumpridos" hint={s.slots.planned ? `${s.slots.onTime} de ${s.slots.planned} no horário` : 'nenhum horário marcado'}>
                    {prev && <DeltaBadge cur={s.slots.planned ? s.slots.onTime / s.slots.planned : null} prev={prev.slots.planned ? prev.slots.onTime / prev.slots.planned : null} unit="pp" />}
                  </StatCard>
                  <StatCard value={`${data.totals.currentStreak}d`} label="Sequência atual (100% dos hábitos)" hint={`recorde ${data.totals.bestStreak}d`} />
                  <StatCard value={formatMinutes(s.sleep.avgMinutes)} label="Sono médio por noite" hint={s.sleep.nights ? `meta ${formatMinutes(s.sleep.goalMinutes)} · ${s.sleep.nights} noite${s.sleep.nights === 1 ? '' : 's'}` : 'sem registros'}>
                    {prev && <DeltaBadge cur={s.sleep.avgMinutes} prev={prev.sleep.avgMinutes} unit="abs" format={formatMinutes} />}
                  </StatCard>
                  <StatCard value={formatMl(s.water.avgMl)} label="Água média por dia" hint={`meta ${formatMl(s.water.goalMl)} · batida em ${s.water.daysMet} de ${s.water.days} dias`}>
                    {prev && <DeltaBadge cur={s.water.avgMl} prev={prev.water.avgMl} />}
                  </StatCard>
                  <StatCard value={String(s.todos.done)} label="Afazeres concluídos" hint={s.todos.overdueOpen ? `${s.todos.overdueOpen} atrasado${s.todos.overdueOpen === 1 ? '' : 's'} em aberto` : 'nenhum atrasado'}>
                    {prev && <DeltaBadge cur={s.todos.done} prev={prev.todos.done} />}
                  </StatCard>
                  <StatCard value={String(s.missions.done)} label="Missões cumpridas" hint={`+${s.missions.xp} XP`}>
                    {prev && <DeltaBadge cur={s.missions.done} prev={prev.missions.done} />}
                  </StatCard>
                </div>
              </Section>

              <Section title="Evolução" subtitle={long ? 'Período longo: os dias foram agrupados em semanas ou meses (média ou soma).' : undefined}>
                <Card>
                  <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Métrica do gráfico">
                    {METRICS.map((m) => (
                      <button key={m.key} role="tab" aria-selected={metric === m.key} onClick={() => setMetric(m.key)} className={`rounded-lg px-3 py-1 text-sm font-semibold ${metric === m.key ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>{m.label}</button>
                    ))}
                  </div>
                  <h3 className="mb-2 text-xs text-muted">{c.title}</h3>
                  <BarChart days={ov.days} value={c.value} color={c.color} format={c.format} goal={c.goal} agg={c.agg} max={c.max} steps={c.steps} label={c.title} />
                </Card>
                {ov.days.length > 14 && (
                  <Card title="Constância dia a dia" className="mt-4">
                    <HeatCalendar days={ov.days} />
                  </Card>
                )}
              </Section>

              <Section title="Hábitos e áreas da vida">
                <div className="mb-4 grid gap-4 lg:grid-cols-2">
                  <Card title="Tempo por área">
                    {data.areas.some((a) => a.totalSeconds > 0) ? (
                      <ul className="space-y-3">
                        {[...data.areas].filter((a) => a.totalSeconds > 0).sort((a, b) => b.totalSeconds - a.totalSeconds).map((a) => (
                          <ProgressRow key={a.id} label={<><Icon name={a.icon} size={15} className="mr-2 inline align-text-bottom" />{a.name}</>} value={a.totalSeconds} max={Math.max(...data.areas.map((x) => x.totalSeconds), 1)} color={COLORS[a.color]} right={formatDuration(a.totalSeconds)} />
                        ))}
                      </ul>
                    ) : <p className="text-sm text-dim">Sem tempo registrado neste período.</p>}
                  </Card>
                  <Card title="Dias da semana em que você mais investe">
                    <WeekdayBars items={data.byWeekday} />
                  </Card>
                </div>

                {data.activities.some((a) => a.totalSeconds > 0) && (
                  <Card title="Hobbies" className="mb-4">
                    <ul className="space-y-2 text-sm">
                      {data.activities.filter((a) => a.totalSeconds > 0).map((a) => (
                        <li key={a.id} className="flex items-center justify-between">
                          <span><Icon name={a.icon} size={15} className="mr-2 inline align-text-bottom" />{a.name}</span>
                          <span className="font-mono text-xs text-muted">{formatDuration(a.totalSeconds)}</span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

                {data.habits.length > 0 && (
                  <div className="mb-4 overflow-x-auto rounded-2xl border border-line bg-panel">
                    <table className="w-full min-w-[34rem] text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs text-muted">
                          <th className="px-5 py-3 font-semibold">Hábito</th>
                          <th className="px-3 py-3 font-semibold">Tempo</th>
                          <th className="px-3 py-3 font-semibold">Conclusão</th>
                          <th className="px-3 py-3 font-semibold">Sequência</th>
                          <th className="px-5 py-3 font-semibold">Recorde</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.habits.map((h) => (
                          <tr key={h.id} className="border-b border-line/60 last:border-0">
                            <td className="px-5 py-3"><Icon name={h.icon} size={15} className="mr-2 inline align-text-bottom" />{h.name}</td>
                            <td className="px-3 py-3 font-mono">{formatDuration(h.totalSeconds)}</td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full" style={{ width: `${(h.completionRate ?? 0) * 100}%`, background: COLORS[h.color] }} /></div>
                                <span className="font-mono text-xs text-muted">{pct(h.completionRate)} <span className="text-dim">({h.completedDays}/{h.scheduledDays})</span></span>
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono">{h.currentStreak}d</td>
                            <td className="px-5 py-3 font-mono">{h.bestStreak}d</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {data.habits.length > 0 && (
                  <Card title="Constância de cada hábito" className="mb-4">
                    <p className="mb-3 text-xs text-muted">Cada quadrado é um dia, da esquerda (mais antigo) para a direita (mais recente): na cor do hábito quando concluído, com contorno vermelho quando perdido e tracejado nos dias sem agenda.</p>
                    <ul className="space-y-5">
                      {data.habits.map((h) => (
                        <li key={h.id}>
                          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                            <span><Icon name={h.icon} size={15} className="mr-2 inline align-text-bottom" />{h.name}</span>
                            <span className="font-mono text-xs text-muted">{h.completedDays}/{h.scheduledDays} dias · {pct(h.completionRate)} · sequência {h.currentStreak}d</span>
                          </div>
                          <HabitHeat calendar={h.calendar} from={data.from} color={COLORS[h.color]} name={h.name} size={data.habits.length > 4 || data.to > data.from && daysBetween(data.from, data.to) > 100 ? 11 : 14} />
                        </li>
                      ))}
                    </ul>
                    <HeatLegend scale={false} extra={<><span className="ml-3 inline-flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] bg-ok" /> concluído (cor do hábito)</span><span className="ml-3 inline-flex items-center gap-1"><span className="h-3 w-3 rounded-[3px]" style={{ background: '#2b1530', border: '2px solid #ff7391' }} /> perdido</span></>} />
                  </Card>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {([['Mais consistentes', data.mostConsistent], ['Menos executados', data.leastExecuted]] as const).map(([title, ids]) => (
                    <Card key={title} title={title}>
                      {ids.length ? (
                        <ol className="space-y-2 text-sm">
                          {ids.map((id) => {
                            const h = habitById.get(id);
                            return h ? (
                              <li key={id} className="flex items-center justify-between">
                                <span><Icon name={h.icon} size={15} className="mr-2 inline align-text-bottom" />{h.name}</span>
                                <span className="font-mono text-xs text-muted">{pct(h.completionRate)}</span>
                              </li>
                            ) : null;
                          })}
                        </ol>
                      ) : <p className="text-sm text-dim">Sem dados agendados neste período.</p>}
                    </Card>
                  ))}
                </div>
              </Section>

              <Section title="Rotina e horários" subtitle={`Um horário conta como cumprido quando você começa até ${30} min depois da hora marcada. Usa os horários atuais de cada hábito.`}>
                {ov.slotsByHabit.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-sm text-muted">Nenhum hábito com horário marcado neste período. Defina horários ao editar um hábito.</p>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card title="Pontualidade por hábito">
                      <ul className="space-y-3">
                        {ov.slotsByHabit.map((h) => (
                          <ProgressRow key={h.id} label={<><Icon name={h.icon} size={15} className="mr-2 inline align-text-bottom" />{h.name}</>} value={h.onTime} max={h.planned} color={COLORS[h.color]} right={`${h.onTime}/${h.planned} no horário`} />
                        ))}
                      </ul>
                    </Card>
                    <Card title="Como foi a rotina">
                      <dl className="space-y-2 text-sm">
                        {([
                          ['Horários marcados', String(s.slots.planned)],
                          ['Feitos', `${s.slots.done} (${pct(s.slots.planned ? s.slots.done / s.slots.planned : null)})`],
                          ['Feitos no horário', `${s.slots.onTime} (${pct(s.slots.planned ? s.slots.onTime / s.slots.planned : null)})`],
                          ['Atraso médio ao começar', offsetLabel(s.slots.avgDelayMinutes)],
                        ] as const).map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="font-mono text-xs">{v}</dd></div>
                        ))}
                      </dl>
                    </Card>
                  </div>
                )}
              </Section>

              <Section title="Sono e água">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card title="Sono">
                    {s.sleep.nights === 0 ? <p className="text-sm text-dim">Sem noites registradas neste período.</p> : (
                      <>
                        <BarChart days={ov.days} value={chart.sleep.value} color={chart.sleep.color} format={chart.sleep.format} goal={s.sleep.goalMinutes} agg="avg" steps={MIN_STEPS} label="Sono por noite" />
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                          {([
                            ['Média', formatMinutes(s.sleep.avgMinutes)],
                            ['Meta batida', `${s.sleep.metGoal} de ${s.sleep.nights} noites`],
                            ['Dívida de sono', formatMinutes(s.sleep.debtMinutes)],
                            ['Dormiu', offsetLabel(s.sleep.avgBedDelta, 'depois da meta', 'antes da meta')],
                            ['Acordou', offsetLabel(s.sleep.avgWakeDelta, 'depois da meta', 'antes da meta')],
                          ] as const).map(([k, v]) => (
                            <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-mono text-xs">{v}</dd></div>
                          ))}
                        </dl>
                      </>
                    )}
                  </Card>
                  <Card title="Água">
                    <BarChart days={ov.days} value={chart.water.value} color={chart.water.color} format={chart.water.format} goal={s.water.goalMl} agg="avg" steps={ML_STEPS} label="Água por dia" />
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      {([
                        ['Média por dia', formatMl(s.water.avgMl)],
                        ['Total', formatMl(s.water.totalMl)],
                        ['Meta batida', `${s.water.daysMet} de ${s.water.days} dias`],
                        ['Dias com registro', String(s.water.loggedDays)],
                      ] as const).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{k}</dt><dd className="font-mono text-xs">{v}</dd></div>
                      ))}
                    </dl>
                  </Card>
                </div>
              </Section>

              <Section title="Missões de 2027">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card title="Progresso do ano">
                    {ov.year.total === 0 ? <p className="text-sm text-dim">Você ainda não criou missões.</p> : (
                      <>
                        <div className="mb-3 flex items-baseline justify-between">
                          <span className="font-display text-lg font-semibold">{profile ? `Nível ${profile.level} · ${profile.title}` : 'Seu nível'}</span>
                          <span className="font-mono text-xs text-muted" title="XP das missões cumpridas, do máximo possível com as missões criadas">{mission!.xp} / {mission!.maxXp} XP em missões</span>
                        </div>
                        <ul className="space-y-3">
                          {(['main', 'side'] as const).map((k) => (
                            <ProgressRow key={k} label={<><Icon name={KINDS[k].icon} size={15} className="mr-2 inline align-text-bottom" />{KINDS[k].plural}</>} value={ov.year.byKind[k].done} max={ov.year.byKind[k].total} color={KINDS[k].color} right={`${ov.year.byKind[k].done}/${ov.year.byKind[k].total}`} />
                          ))}
                        </ul>
                        <p className="mt-3 text-xs text-muted">{ov.year.done} de {ov.year.total} missões cumpridas no ano.</p>
                      </>
                    )}
                  </Card>
                  <Card title="Cumpridas neste período">
                    {ov.doneMissions.length === 0 ? <p className="text-sm text-dim">Nenhuma missão cumprida neste período.</p> : (
                      <ul className="space-y-2 text-sm">
                        {ov.doneMissions.map((m) => {
                          const a = areaById.get(m.areaId);
                          return (
                            <li key={m.id} className="flex items-center justify-between gap-3">
                              <span className="min-w-0 truncate"><span className="mr-2 inline-block align-text-bottom" style={{ color: tone(KINDS[m.kind].color) }}><Icon name={KINDS[m.kind].icon} size={15} /></span>{m.title}{a && <span className="ml-2 text-xs text-dim">{a.name}</span>}</span>
                              <span className="shrink-0 font-mono text-xs text-muted">{shortDate(m.day)} · +{KINDS[m.kind].xp} XP</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Card>
                </div>
              </Section>

              <Section title="Afazeres">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card title="Como foram concluídos">
                    {s.todos.done === 0 && s.todos.overdueOpen === 0 ? <p className="text-sm text-dim">Nenhum afazer concluído ou vencido neste período.</p> : (
                      <ul className="space-y-3">
                        <ProgressRow label="Concluídos no prazo (ou sem prazo)" value={s.todos.onTime} max={Math.max(s.todos.done, 1)} color="#6EE7B7" right={String(s.todos.onTime)} />
                        <ProgressRow label="Concluídos com atraso" value={s.todos.late} max={Math.max(s.todos.done, 1)} color="#FB923C" right={String(s.todos.late)} />
                        <ProgressRow label="Vencidos e ainda em aberto" value={s.todos.overdueOpen} max={Math.max(s.todos.done + s.todos.overdueOpen, 1)} color="#FF7A7A" right={String(s.todos.overdueOpen)} />
                      </ul>
                    )}
                  </Card>
                  <Card title="Por lista">
                    {s.todos.byList.length === 0 ? <p className="text-sm text-dim">Sem afazeres concluídos.</p> : (
                      <ul className="space-y-3">
                        {s.todos.byList.map((l) => (
                          <ProgressRow key={l.kind} label={LIST_NAMES[l.kind] ?? l.kind} value={l.done} max={s.todos.done} color="#60A5FA" right={String(l.done)} />
                        ))}
                      </ul>
                    )}
                  </Card>
                </div>
              </Section>
            </>
          )}
        </>
      )}
    </>
  );
}
