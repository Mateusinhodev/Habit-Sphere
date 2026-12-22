import { useMemo, useState } from 'react';
import { useAchievements } from '../api/hooks';
import type { Achievement } from '../api/types';
import { Spinner } from '../components/ui';
import { Icon } from '../components/Icon';
import { groupAchievements, nextUp } from '../lib/achievements';

function Card({ a }: { a: Achievement }) {
  return (
    <li className={`rounded-2xl border p-4 ${a.unlocked ? 'border-gold/40 bg-panel' : 'border-line bg-panel/60'}`}>
      <div className="flex items-start gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${a.unlocked ? 'bg-gold/15 text-gold' : 'bg-panel2 text-dim'}`} aria-hidden><Icon name={a.icon} size={22} /></div>
        <div className="min-w-0">
          <h3 className="font-display font-semibold leading-tight">{a.title}</h3>
          <p className="mt-1 text-sm text-muted">{a.description}</p>
        </div>
      </div>
      <div className="mt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.target} aria-label={a.title}>
          <div className="h-full rounded-full bg-gold" style={{ width: `${(a.value / a.target) * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between gap-2 font-mono text-xs text-dim">
          <span>{a.value.toLocaleString('pt-BR')}/{a.target.toLocaleString('pt-BR')} {a.unit}</span>
          {a.unlockedAt && <span className="text-gold">Desbloqueada em {new Date(a.unlockedAt).toLocaleDateString('pt-BR')}</span>}
        </div>
      </div>
    </li>
  );
}

type Filter = 'all' | 'open' | 'done';

export function AchievementsPage() {
  const { data, isLoading, error } = useAchievements();
  const [filter, setFilter] = useState<Filter>('all');
  const list = data?.achievements ?? [];
  const groups = useMemo(() => groupAchievements(list), [list]);
  if (isLoading) return <Spinner />;
  if (error || !data) return <p className="py-16 text-center text-danger">Não foi possível carregar as conquistas.</p>;

  const unlocked = list.filter((a) => a.unlocked).length;
  const next = nextUp(list);
  const shown = (items: Achievement[]) => items.filter((a) => (filter === 'all' ? true : filter === 'done' ? a.unlocked : !a.unlocked));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold">Conquistas</h1>
          <p className="text-sm text-muted">{unlocked} de {list.length} desbloqueadas — {Math.round((unlocked / Math.max(list.length, 1)) * 100)}% do caminho.</p>
        </div>
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1" role="tablist" aria-label="Filtro">
          {([['all', 'Todas'], ['open', 'A conquistar'], ['done', 'Conquistadas']] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${filter === k ? 'bg-panel3 text-ink' : 'text-muted'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="mb-6 h-2 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-label="Conquistas desbloqueadas" aria-valuenow={unlocked} aria-valuemin={0} aria-valuemax={list.length}>
        <div className="h-full rounded-full bg-gold" style={{ width: `${(unlocked / Math.max(list.length, 1)) * 100}%` }} />
      </div>

      {next.length > 0 && filter !== 'done' && (
        <section className="mb-8" aria-label="Próximas conquistas">
          <h2 className="mb-3 font-display text-lg font-semibold">Quase lá</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{next.map((a) => <Card key={a.code} a={a} />)}</ul>
        </section>
      )}

      {groups.map((g) => {
        const items = shown(g.items);
        if (items.length === 0) return null;
        return (
          <section key={g.key} className="mb-8" aria-label={g.label}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><span className="text-gold"><Icon name={g.icon} size={18} /></span>{g.label}</h2>
              <span className="font-mono text-xs text-muted">{g.unlocked}/{g.items.length} · <span className="font-sans text-dim">{g.hint}</span></span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((a) => <Card key={a.code} a={a} />)}</ul>
          </section>
        );
      })}
    </>
  );
}
