import { tone } from '../lib/palette';
import { FormEvent, useState } from 'react';
import { ApiError } from '../api/client';
import { useActivities, useAreas, useDeleteGoal, useGoals, useSaveGoal } from '../api/hooks';
import type { Goal, GoalInput, MissionKind } from '../api/types';
import { childrenOf, GOAL_YEAR, KIND_KEYS, KINDS } from '../lib/goals';
import { AreaSelect } from './AreaSelect';
import { Icon } from './Icon';
import { btnGhost, btnPrimary, ConfirmDelete, ErrorNote, Field, inputCls, Modal } from './ui';

const KIND_HINT: Record<MissionKind, string> = {
  main: 'Os grandes objetivos do ano. Valem mais XP.',
  side: 'Conquistas menores que ajudam no caminho.',
};

type Link = 'year' | 'main' | 'hobby';

export function GoalForm({ goal, defaults, onClose, onManageAreas, onAddChild }: { goal?: Goal; defaults?: Partial<GoalInput>; onClose: () => void; onManageAreas?: () => void; onAddChild?: (parent: Goal) => void }) {
  const { data } = useAreas();
  const areas = data?.areas ?? [];
  const all = useGoals().data?.goals ?? [];
  const hobbies = useActivities().data?.activities ?? [];
  const mains = all.filter((g) => g.kind === 'main' && g.id !== goal?.id);
  const [title, setTitle] = useState(goal?.title ?? '');
  const [notes, setNotes] = useState(goal?.notes ?? '');
  const [areaId, setAreaId] = useState<number | null>(goal?.areaId ?? defaults?.areaId ?? null);
  const [kind, setKind] = useState<MissionKind>(goal?.kind ?? defaults?.kind ?? 'main');
  const initialLink: Link = (goal?.parentId ?? defaults?.parentId) ? 'main' : (goal?.activityId ?? defaults?.activityId) ? 'hobby' : 'year';
  const [link, setLink] = useState<Link>(initialLink);
  const [parentId, setParentId] = useState<number | null>(goal?.parentId ?? defaults?.parentId ?? null);
  const [activityId, setActivityId] = useState<number | null>(goal?.activityId ?? defaults?.activityId ?? null);
  const [dueDay, setDueDay] = useState(goal?.dueDay ?? '');
  const [error, setError] = useState('');
  const save = useSaveGoal();
  const del = useDeleteGoal();
  const parent = link === 'main' ? mains.find((m) => m.id === (parentId ?? mains[0]?.id)) ?? null : null;
  const chosen = parent ? parent.areaId : areaId ?? areas[0]?.id ?? null;
  const kids = goal?.kind === 'main' ? childrenOf(all, goal.id) : [];

  async function run(input: Parameters<typeof save.mutateAsync>[0]['input']) {
    setError('');
    try {
      await save.mutateAsync({ id: goal?.id, input });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar. Tente novamente.');
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (chosen === null) return setError('Escolha a área da vida desta missão.');
    if (kind === 'side' && link === 'main' && !parent) return setError('Crie antes uma missão principal para ligar esta missão a ela.');
    const hobby = link === 'hobby' ? activityId ?? hobbies[0]?.id ?? null : null;
    if (kind === 'side' && link === 'hobby' && !hobby) return setError('Crie antes um hobby para ligar esta missão a ele.');
    void run({ title: title.trim(), areaId: chosen, kind, notes: notes.trim() || null, dueDay: dueDay || null, parentId: kind === 'side' && parent ? parent.id : null, activityId: kind === 'side' ? hobby : null });
  }

  return (
    <Modal title={goal ? 'Editar missão' : `Nova missão de ${GOAL_YEAR}`} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <ErrorNote>{error}</ErrorNote>}
        {goal?.done && (
          <p className="mb-4 flex items-center gap-2 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">
            <Icon name="done" size={16} /> Missão cumprida em {new Date(goal.doneAt!).toLocaleDateString('pt-BR')} · +{KINDS[goal.kind].xp} XP
          </p>
        )}
        <Field label="Missão">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus={!goal} placeholder="Ex.: Passar no concurso" />
        </Field>
        <fieldset className="mb-4">
          <legend className="mb-1.5 text-xs font-semibold text-muted">Tipo de missão</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {KIND_KEYS.map((k) => {
              const on = kind === k;
              const { label, color, xp, icon } = KINDS[k];
              return (
                <button
                  type="button"
                  key={k}
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(k)}
                  className="rounded-lg border border-line px-3 py-2.5 text-left"
                  style={on ? { borderColor: color, background: `${color}22` } : undefined}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold" style={{ color: on ? tone(color) : undefined }}>
                    <Icon name={icon} size={16} />
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{KIND_HINT[k]}</span>
                  <span className="mt-1 block font-mono text-xs" style={{ color: tone(color) }}>+{xp} XP</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        {kind === 'side' && (
          <fieldset className="mb-4">
            <legend className="mb-1.5 text-xs font-semibold text-muted">Ligada a</legend>
            <div className="grid grid-cols-3 gap-2" role="radiogroup">
              {([['year', `Só ao ano de ${GOAL_YEAR}`], ['main', 'Missão principal'], ['hobby', 'Hobby']] as const).map(([k, label]) => (
                <button type="button" key={k} role="radio" aria-checked={link === k} onClick={() => setLink(k)} className={`rounded-lg border px-2 py-2 text-sm font-semibold ${link === k ? 'border-gold bg-gold/15 text-gold' : 'border-line text-muted hover:text-ink'}`}>
                  {label}
                </button>
              ))}
            </div>
            {link === 'main' && (
              mains.length ? (
                <select className={`${inputCls} mt-2`} aria-label="Missão principal" value={parent?.id ?? ''} onChange={(e) => setParentId(Number(e.target.value))}>
                  {mains.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
              ) : (
                <p className="mt-2 text-xs text-gold">Você ainda não tem missões principais. Crie uma primeiro.</p>
              )
            )}
            {link === 'hobby' && (
              hobbies.length ? (
                <select className={`${inputCls} mt-2`} aria-label="Hobby" value={activityId ?? hobbies[0].id} onChange={(e) => setActivityId(Number(e.target.value))}>
                  {hobbies.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              ) : (
                <p className="mt-2 text-xs text-gold">Você ainda não tem hobbies. Crie um no Painel (ex.: Futebol).</p>
              )
            )}
            {link === 'year' && <p className="mt-2 text-xs text-muted">Missão solta, ligada apenas ao ano.</p>}
          </fieldset>
        )}
        <Field label="Área da vida">
          {parent ? (
            <p className="rounded-lg border border-line bg-panel2 px-3 py-2 text-sm text-muted">Segue a área da missão principal: <strong className="text-ink">{areas.find((a) => a.id === parent.areaId)?.name}</strong></p>
          ) : (
            <AreaSelect areas={areas} value={chosen} onChange={setAreaId} onManage={onManageAreas} />
          )}
        </Field>
        <Field label="Prazo (opcional)" hint={`Uma data dentro de ${GOAL_YEAR}.`}>
          <input type="date" className={inputCls} value={dueDay} min={`${GOAL_YEAR}-01-01`} max={`${GOAL_YEAR}-12-31`} onChange={(e) => setDueDay(e.target.value)} />
        </Field>
        <Field label="Anotações (opcional)">
          <textarea className={`${inputCls} min-h-20`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Qual é o plano para cumprir essa missão?" />
        </Field>
        {goal && goal.kind === 'main' && (
          <section className="mb-5 rounded-xl border border-line bg-panel2 p-3" aria-label="Missões secundárias ligadas">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-muted">Missões secundárias ligadas · {kids.filter((k) => k.done).length}/{kids.length}</h3>
              {onAddChild && (
                <button type="button" className="text-sm font-semibold text-gold underline" onClick={() => onAddChild(goal)}>+ Adicionar</button>
              )}
            </div>
            {kids.length === 0 ? (
              <p className="text-xs text-dim">Nenhuma ainda. Ex.: cada livro de “Ler 12 livros” ou cada concurso de “Passar no concurso”.</p>
            ) : (
              <ul className="space-y-1.5">
                {kids.map((k) => (
                  <li key={k.id} className="flex items-center gap-2.5 rounded-lg bg-panel px-2.5 py-1.5">
                    <button type="button" aria-label={k.done ? `Reabrir ${k.title}` : `Cumprir ${k.title}`} aria-pressed={k.done} disabled={save.isPending} onClick={() => save.mutate({ id: k.id, input: { done: !k.done } })} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#4ECDC4] text-[#0a0a14]" style={{ background: k.done ? '#4ECDC4' : 'transparent' }}>
                      {k.done && <Icon name="check" size={12} />}
                    </button>
                    <span className={`min-w-0 flex-1 truncate text-sm ${k.done ? 'text-dim line-through' : ''}`}>{k.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {goal ? (
            <ConfirmDelete
              label="Excluir missão"
              warning={kids.length ? `Isso apaga a missão do mapa. As ${kids.length} missões secundárias ligadas continuam, mas passam a ficar ligadas só ao ano. Não dá para desfazer.` : 'Isso apaga a missão do mapa. Não dá para desfazer.'}
              pending={del.isPending}
              onConfirm={async () => {
                await del.mutateAsync(goal.id);
                onClose();
              }}
            />
          ) : (
            <span />
          )}
          <div className="ml-auto flex flex-wrap gap-2">
            {goal && (
              <button type="button" className={goal.done ? btnGhost : 'rounded-lg border border-ok/50 bg-ok/15 px-4 py-2 text-sm font-semibold text-ok hover:bg-ok/25'} disabled={save.isPending} onClick={() => run({ done: !goal.done })}>
                {goal.done ? 'Reabrir missão' : 'Marcar como cumprida'}
              </button>
            )}
            <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
            <button className={btnPrimary} disabled={save.isPending}>{save.isPending ? 'Salvando…' : goal ? 'Salvar' : 'Criar missão'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
