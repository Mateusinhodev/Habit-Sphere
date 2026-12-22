import { useState } from 'react';
import { useReport } from '../api/hooks';
import type { ReportPeriod } from '../api/types';
import { Spinner } from '../components/ui';
import { addDays, formatDuration, pct, shortDate } from '../lib/format';
import { COLORS, WEEKDAY_SHORT } from '../lib/palette';

const PERIODS: { key: ReportPeriod; label: string }[] = [
  { key: 'daily', label: 'Dia' },
  { key: 'weekly', label: 'Semana' },
  { key: 'monthly', label: 'Mês' },
];

function Bars({ items, labelOf }: { items: { key: string; seconds: number }[]; labelOf: (key: string) => string }) {
  const max = Math.max(1, ...items.map((i) => i.seconds));
  const dense = items.length > 10;
  return (
    <div className="flex h-40 items-end gap-1" role="img" aria-label={items.map((i) => `${labelOf(i.key)}: ${formatDuration(i.seconds)}`).join('; ')}>
      {items.map((i) => (
        <div key={i.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${labelOf(i.key)}: ${formatDuration(i.seconds)}`}>
          <div className="w-full rounded-t bg-gold/80" style={{ height: `${(i.seconds / max) * 100}%`, minHeight: i.seconds ? 3 : 0 }} />
          {!dense && <span className="text-[11px] text-dim">{labelOf(i.key)}</span>}
        </div>
      ))}
    </div>
  );
}

export function ReportsPage() {
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [anchor, setAnchor] = useState<string | undefined>();
  const { data, isLoading, error } = useReport(period, anchor);

  const change = (p: ReportPeriod) => (setPeriod(p), setAnchor(undefined));
  const isCurrent = !data || data.to >= data.today;
  const rangeLabel = !data ? '' : data.from === data.to ? shortDate(data.from) : `${shortDate(data.from)} – ${shortDate(data.to)}`;
  const habitById = new Map((data?.habits ?? []).map((h) => [h.id, h]));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Relatórios</h1>
          <p className="text-sm text-muted">Veja em quais áreas seu tempo foi e quais hábitos estão firmes.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1 rounded-xl border border-line bg-panel p-1" role="tablist">
            {PERIODS.map((p) => (
              <button key={p.key} role="tab" aria-selected={period === p.key} onClick={() => change(p.key)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${period === p.key ? 'bg-panel3 text-ink' : 'text-muted'}`}>{p.label}</button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button aria-label="Período anterior" disabled={!data} onClick={() => data && setAnchor(addDays(data.from, -1))} className="h-9 w-9 rounded-lg border border-line bg-panel text-muted hover:text-ink">‹</button>
            <span className="min-w-28 text-center font-mono text-sm">{rangeLabel}</span>
            <button aria-label="Próximo período" disabled={isCurrent} onClick={() => data && setAnchor(addDays(data.to, 1))} className="h-9 w-9 rounded-lg border border-line bg-panel text-muted hover:text-ink">›</button>
          </div>
        </div>
      </div>

      {isLoading && <Spinner />}
      {error && <p className="py-10 text-center text-danger">Não foi possível carregar o relatório.</p>}
      {data && (
        <>
          <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [formatDuration(data.totals.totalSeconds), 'Tempo investido'],
              [pct(data.totals.completionRate), 'Conclusão no período'],
              [String(data.totals.currentStreak), 'Dias seguidos com 100% dos hábitos'],
              [String(data.totals.bestStreak), 'Melhor sequência histórica'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl border border-line bg-panel p-4">
                <div className="font-mono text-2xl font-bold">{v}</div>
                <div className="mt-1 text-xs text-muted">{l}</div>
              </div>
            ))}
          </section>

          {data.totals.totalSeconds === 0 && data.habits.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">Crie hábitos ou atividades e registre tempo para ver seus relatórios.</p>
          ) : (
            <>
              <div className="mb-6 grid gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-line bg-panel p-5">
                  <h2 className="mb-4 font-display text-base font-semibold">{period === 'daily' ? 'Tempo por área' : 'Distribuição por dia da semana'}</h2>
                  {period === 'daily' ? (
                    <Bars items={data.areas.map((a) => ({ key: String(a.id), seconds: a.totalSeconds }))} labelOf={(k) => data.areas.find((a) => a.id === Number(k))?.icon ?? ''} />
                  ) : (
                    <Bars items={data.byWeekday.map((d) => ({ key: String(d.weekday), seconds: d.seconds }))} labelOf={(k) => WEEKDAY_SHORT[Number(k)]} />
                  )}
                </section>
                {period !== 'daily' && (
                  <section className="rounded-2xl border border-line bg-panel p-5">
                    <h2 className="mb-4 font-display text-base font-semibold">Tempo por dia</h2>
                    <Bars items={data.byDay.map((d) => ({ key: d.day, seconds: d.seconds }))} labelOf={(k) => shortDate(k)} />
                  </section>
                )}
              </div>

              <section className="mb-6 rounded-2xl border border-line bg-panel p-5">
                <h2 className="mb-4 font-display text-base font-semibold">Tempo por área</h2>
                {data.areas.some((a) => a.totalSeconds > 0) ? (
                  <ul className="space-y-3">
                    {[...data.areas].filter((a) => a.totalSeconds > 0).sort((a, b) => b.totalSeconds - a.totalSeconds).map((a) => {
                      const max = Math.max(...data.areas.map((x) => x.totalSeconds), 1);
                      return (
                        <li key={a.id}>
                          <div className="mb-1 flex items-center justify-between text-sm">
                            <span><span className="mr-2" aria-hidden>{a.icon}</span>{a.name}</span>
                            <span className="font-mono text-xs text-muted">{formatDuration(a.totalSeconds)}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full" style={{ width: `${(a.totalSeconds / max) * 100}%`, background: COLORS[a.color] }} /></div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-dim">Sem tempo registrado neste período.</p>
                )}
              </section>

              {data.activities.some((a) => a.totalSeconds > 0) && (
                <section className="mb-6 rounded-2xl border border-line bg-panel p-5">
                  <h2 className="mb-3 font-display text-base font-semibold">Atividades</h2>
                  <ul className="space-y-2 text-sm">
                    {data.activities.filter((a) => a.totalSeconds > 0).map((a) => (
                      <li key={a.id} className="flex items-center justify-between">
                        <span><span className="mr-2" aria-hidden>{a.icon}</span>{a.name}</span>
                        <span className="font-mono text-xs text-muted">{formatDuration(a.totalSeconds)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {data.habits.length > 0 && (
              <section className="mb-6 overflow-x-auto rounded-2xl border border-line bg-panel">
                <table className="w-full min-w-[34rem] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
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
                        <td className="px-5 py-3"><span className="mr-2" aria-hidden>{h.icon}</span>{h.name}</td>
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
              </section>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  ['Mais consistentes', data.mostConsistent],
                  ['Menos executados', data.leastExecuted],
                ].map(([title, ids]) => (
                  <section key={title as string} className="rounded-2xl border border-line bg-panel p-5">
                    <h2 className="mb-3 font-display text-base font-semibold">{title as string}</h2>
                    {(ids as number[]).length ? (
                      <ol className="space-y-2 text-sm">
                        {(ids as number[]).map((id) => {
                          const h = habitById.get(id)!;
                          return (
                            <li key={id} className="flex items-center justify-between">
                              <span><span className="mr-2" aria-hidden>{h.icon}</span>{h.name}</span>
                              <span className="font-mono text-xs text-muted">{pct(h.completionRate)}</span>
                            </li>
                          );
                        })}
                      </ol>
                    ) : (
                      <p className="text-sm text-dim">Sem dados agendados neste período.</p>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
