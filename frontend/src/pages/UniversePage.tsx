import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUniverse } from '../api/hooks';
import { AreaManager } from '../components/AreaManager';
import { Spinner } from '../components/ui';
import { UniverseCanvas } from '../components/UniverseCanvas';
import { formatDuration, pct } from '../lib/format';
import { COLORS, tone } from '../lib/palette';
import { Icon } from '../components/Icon';

const TREND = { growing: 'Crescendo', steady: 'Estável', shrinking: 'Encolhendo — retome para recuperar' } as const;

export function UniversePage() {
  const { data, isLoading, error } = useUniverse();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [managing, setManaging] = useState(false);

  if (isLoading) return <Spinner />;
  if (error || !data) return <p className="py-16 text-center text-danger">Não foi possível carregar o universo.</p>;
  if (!data.areas.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-16 text-center">
        <p className="font-display text-lg font-semibold">Nenhuma esfera por aqui ainda</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">Cada área da vida (estudo, saúde, esportes…) vira uma esfera assim que ganha um hábito ou um hobby, e cresce conforme você investe tempo.</p>
        <Link to="/" className="mt-5 inline-block rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-on-gold">Criar hábito ou hobby</Link>
      </div>
    );
  }

  const selected = data.areas.find((h) => h.id === selectedId) ?? null;
  const ranked = [...data.areas].sort((a, b) => b.share - a.share);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Seu universo</h1>
          <p className="mb-5 text-sm text-muted">Cada esfera é uma área da vida. Hábitos e hobbies dentro dela a fazem crescer; o anel é o progresso de hoje.</p>
        </div>
        <button className="rounded-lg border border-line bg-panel px-3.5 py-2 text-sm font-semibold text-muted hover:text-ink" onClick={() => setManaging(true)}>Gerenciar áreas</button>
      </div>

      <UniverseCanvas areas={data.areas} selectedId={selectedId} onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))} />

      {selected ? (
        <section className="mt-5 rounded-2xl border border-line bg-panel p-5" aria-live="polite">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: `${COLORS[selected.color]}33`, color: tone(COLORS[selected.color]) }} aria-hidden><Icon name={selected.icon} size={22} /></div>
            <div>
              <div className="font-display text-lg font-semibold">{selected.name}</div>
              <div className="text-xs text-muted">{selected.habits.length} {selected.habits.length === 1 ? 'hábito' : 'hábitos'} · {selected.activities.length} {selected.activities.length === 1 ? 'hobby' : 'hobbies'} · {TREND[selected.trend]}</div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              [`${selected.streak}`, 'Dias seguidos na área'],
              [`${selected.bestStreak}`, 'Melhor sequência'],
              [formatDuration(selected.totalSeconds), 'Tempo acumulado'],
              [`${selected.activeDays}`, 'Dias ativos'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-xl bg-panel2 p-3.5">
                <dd className="font-mono text-xl font-bold" style={{ color: l.startsWith('Dias seguidos') ? tone(COLORS[selected.color]) : undefined }}>{v}</dd>
                <dt className="mt-0.5 text-xs text-muted">{l}</dt>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              ['Hábitos', selected.habits.map((x) => ({ ...x, extra: x.streak > 0 ? `${x.streak}d seguidos` : '' }))],
              ['Hobbies', selected.activities.map((x) => ({ ...x, extra: '' }))],
            ].map(([title, items]) => (
              <div key={title as string} className="rounded-xl bg-panel2 p-3.5">
                <h3 className="mb-2 text-xs font-semibold text-muted">{title as string}</h3>
                {(items as { id: number; name: string; icon: string; totalSeconds: number; extra: string }[]).length ? (
                  <ul className="space-y-1.5 text-sm">
                    {(items as { id: number; name: string; icon: string; totalSeconds: number; extra: string }[]).map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-2">
                        <span className="truncate"><Icon name={x.icon} size={15} className="mr-2 inline align-text-bottom" />{x.name}</span>
                        <span className="shrink-0 font-mono text-xs text-muted">{formatDuration(x.totalSeconds)}{x.extra && ` · ${x.extra}`}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-dim">Nenhum{title === 'Hábitos' ? '' : 'a'} nesta área.</p>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <p className="mt-4 text-center text-sm text-dim">Toque em uma esfera para ver os detalhes.</p>
      )}

      <section className="mt-8">
        <h2 className="mb-1 font-display text-base font-semibold">Equilíbrio do seu tempo</h2>
        <p className="mb-3 text-sm text-muted">Como o tempo acumulado se divide entre as áreas.</p>
        {ranked.some((h) => h.share > 0) ? (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-panel2" role="img" aria-label={ranked.map((h) => `${h.name} ${pct(h.share)}`).join(', ')}>
              {ranked.map((h) => (
                <div key={h.id} style={{ width: `${h.share * 100}%`, background: COLORS[h.color] }} title={`${h.name}: ${pct(h.share)}`} />
              ))}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
              {ranked.map((h) => (
                <li key={h.id} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[h.color] }} aria-hidden />
                  {h.name} <span className="font-mono text-xs text-dim">{pct(h.share)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-dim">Registre tempo em alguma área para ver a distribuição.</p>
        )}
      </section>
      {managing && <AreaManager onClose={() => setManaging(false)} />}
    </>
  );
}
