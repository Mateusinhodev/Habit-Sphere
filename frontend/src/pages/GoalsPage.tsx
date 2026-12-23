import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useActivities, useAreas, useGoals, useProfile } from '../api/hooks';
import type { Goal, GoalInput, MissionKind } from '../api/types';
import { AreaManager } from '../components/AreaManager';
import { GoalForm } from '../components/GoalForm';
import { GoalMap } from '../components/GoalMap';
import { Icon } from '../components/Icon';
import { ErrorNote, Spinner, btnPrimary } from '../components/ui';
import { childrenOf, dueLabel, KIND_KEYS, KINDS, missionXp, sortGoals } from '../lib/goals';
import { COLORS, tone } from '../lib/palette';

type View = 'map' | 'list';
type Filter = 'open' | 'all' | 'done';

export function GoalsPage() {
  const goalsQ = useGoals();
  const areasQ = useAreas();
  const [view, setView] = useState<View>(() => (typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'map'));
  const [filter, setFilter] = useState<Filter>('all');
  const [only, setOnly] = useState<MissionKind | null>(null);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [creating, setCreating] = useState<Partial<GoalInput> | null>(null);
  const hobbies = useActivities().data?.activities ?? [];
  const [areasOpen, setAreasOpen] = useState(false);

  const profile = useProfile().data;
  const data = goalsQ.data;
  const areas = areasQ.data?.areas ?? [];
  const shown = useMemo(
    () => (data?.goals ?? []).filter((g) => (filter === 'all' || (filter === 'done') === g.done) && (!only || g.kind === only)),
    [data, filter, only],
  );

  if (goalsQ.isError) return <ErrorNote>Não foi possível carregar as missões.</ErrorNote>;
  if (!data || !areasQ.data) return <Spinner />;
  const { summary } = data;
  const mission = missionXp(summary.byKind);
  const areaById = new Map(areas.map((a) => [a.id, a]));
  const hobbyById = new Map(hobbies.map((h) => [h.id, h]));
  const shownIds = new Set(shown.map((g) => g.id));
  const isLoose = (g: Goal) => !(g.parentId && shownIds.has(g.parentId));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Missões {data.year}</h1>
          <p className="text-sm text-muted">O mapa do seu ano: cada área da vida é um ramo e cada missão, um ponto no caminho. Cumpra missões para ganhar XP e subir de nível.</p>
        </div>
        <button className={btnPrimary} onClick={() => setCreating({})}>+ Nova missão</button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 rounded-2xl border border-gold/30 bg-panel p-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-lg font-semibold text-gold">
              <Icon name="shield" size={20} />
              {profile ? `Nível ${profile.level} · ${profile.title}` : 'Seu nível'}
            </div>
            <Link to="/nivel" className="font-mono text-xs text-muted underline hover:text-ink">{profile ? `${profile.xp} XP` : 'ver nível'}</Link>
          </div>
          <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={profile?.into ?? 0} aria-valuemin={0} aria-valuemax={profile?.span ?? 1} aria-label="Progresso para o próximo nível">
            <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${profile ? (profile.into / profile.span) * 100 : 0}%` }} />
          </div>
          <div className="mt-1.5 text-xs text-muted">
            {profile ? `${profile.span - profile.into} XP para o nível ${profile.level + 1} · ` : ''}{summary.done}/{summary.total} missões cumpridas ({summary.percent}%), que já renderam {mission.xp} de {mission.maxXp} XP
          </div>
        </div>
        {KIND_KEYS.map((k) => {
          const s = summary.byKind[k];
          const on = only === k;
          const { color, plural, icon, xp } = KINDS[k];
          return (
            <button key={k} aria-pressed={on} onClick={() => setOnly(on ? null : k)} className="rounded-2xl border border-line bg-panel p-3 text-left sm:p-4" style={on ? { borderColor: color } : undefined}>
              <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: tone(color) }}>
                <Icon name={icon} size={16} />
                {plural}
              </div>
              <div className="mt-1 font-mono text-xl font-bold">{s.done}/{s.total}</div>
              <div className="text-xs text-muted">+{xp} XP cada{on ? ' · filtrando' : ''}</div>
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1" role="tablist" aria-label="Visualização">
          {([['map', 'Mapa'], ['list', 'Lista']] as const).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${view === v ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1" role="group" aria-label="Situação">
          {([['all', 'Todas'], ['open', 'Em aberto'], ['done', 'Cumpridas']] as const).map(([v, l]) => (
            <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${filter === v ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>{l}</button>
          ))}
        </div>
      </div>

      {data.goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
          <p className="mb-1 font-display text-lg font-semibold">Seu mapa de {data.year} está vazio</p>
          <p className="mb-5 text-sm text-muted">Crie a primeira missão, escolha se é principal ou secundária e a área da vida, e ela aparece aqui.</p>
          <button className={btnPrimary} onClick={() => setCreating({})}>+ Nova missão</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-muted">Nenhuma missão com esses filtros.</p>
      ) : view === 'map' ? (
        <div className="space-panel overflow-hidden rounded-2xl p-2 sm:p-4">
          <GoalMap areas={areas} goals={shown} year={data.year} percent={summary.percent} onSelect={setEditing} />
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 px-2 pb-1 text-xs text-muted" aria-label="Legenda">
            {KIND_KEYS.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="rounded-full" style={{ background: KINDS[k].color, width: KINDS[k].radius * 0.7, height: KINDS[k].radius * 0.7 }} aria-hidden />
                {KINDS[k].label}
              </li>
            ))}
            <li className="flex items-center gap-1.5"><Icon name="check" size={14} className="text-ok" /> cumprida</li>
          </ul>
          <p className="px-2 pb-1 pt-1 text-center text-xs text-dim">Toque em uma missão para ver, editar ou marcar como cumprida.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {KIND_KEYS.map((k) => {
            const list = sortGoals(shown.filter((g) => g.kind === k && isLoose(g)));
            if (!list.length) return null;
            const { color, plural, icon } = KINDS[k];
            const count = shown.filter((g) => g.kind === k);
            const Row = ({ g, nested }: { g: Goal; nested?: boolean }) => {
              const area = areaById.get(g.areaId);
              const hobby = g.activityId ? hobbyById.get(g.activityId) : undefined;
              const kids = g.kind === 'main' ? childrenOf(shown, g.id) : [];
              const all = g.kind === 'main' ? childrenOf(data.goals, g.id) : [];
              return (
                <li>
                  <button onClick={() => setEditing(g)} className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-panel3 ${nested ? 'bg-panel' : 'bg-panel2'}`}>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2" style={{ borderColor: KINDS[g.kind].color, background: g.done ? KINDS[g.kind].color : 'transparent', color: '#0a0a14' }} aria-hidden>
                      {g.done && <Icon name="check" size={12} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm font-semibold ${g.done ? 'text-dim line-through' : ''}`}>{g.title}</span>
                      <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        {area && !nested && (
                          <span className="inline-flex items-center gap-1" style={{ color: tone(COLORS[area.color]) }}>
                            <Icon name={area.icon} size={12} />
                            {area.name}
                          </span>
                        )}
                        {all.length > 0 && <span>{all.filter((c) => c.done).length}/{all.length} secundárias cumpridas</span>}
                        {hobby && (
                          <span className="inline-flex items-center gap-1">
                            <Icon name={hobby.icon} size={12} />
                            hobby {hobby.name}
                          </span>
                        )}
                        {g.kind === 'side' && !g.parentId && !g.activityId && <span>só ao ano</span>}
                        {g.dueDay && <span>prazo {dueLabel(g.dueDay)}</span>}
                        {g.done && <span className="text-ok">cumprida</span>}
                      </span>
                    </span>
                  </button>
                  {kids.length > 0 && (
                    <ul className="ml-6 mt-1.5 space-y-1.5 border-l-2 pl-3" style={{ borderColor: `${KINDS.side.color}55` }}>
                      {kids.map((c) => <Row key={c.id} g={c} nested />)}
                    </ul>
                  )}
                </li>
              );
            };
            return (
              <section key={k} className="rounded-2xl border border-line bg-panel p-4" aria-label={plural}>
                <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold" style={{ color: tone(color) }}>
                  <Icon name={icon} size={18} />
                  {plural}
                  <span className="font-mono text-xs font-normal text-muted">{count.filter((g) => g.done).length}/{count.length}</span>
                </h2>
                <ul className="space-y-2">
                  {list.map((g) => <Row key={g.id} g={g} />)}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {creating && <GoalForm defaults={creating} onClose={() => setCreating(null)} onManageAreas={() => setAreasOpen(true)} />}
      {editing && (
        <GoalForm
          key={editing.id}
          goal={data.goals.find((g) => g.id === editing.id) ?? editing}
          onClose={() => setEditing(null)}
          onManageAreas={() => setAreasOpen(true)}
          onAddChild={(parent) => {
            setEditing(null);
            setCreating({ kind: 'side', parentId: parent.id, areaId: parent.areaId });
          }}
        />
      )}
      {areasOpen && <AreaManager onClose={() => setAreasOpen(false)} />}
    </>
  );
}
