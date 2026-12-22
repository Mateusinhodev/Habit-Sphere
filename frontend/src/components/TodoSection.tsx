import { FormEvent, useState } from 'react';
import { useTodoAction, useTodos } from '../api/hooks';
import type { TodoKind, TodoList } from '../api/types';
import { dueInfo, type Tone } from '../lib/todos';
import { inputCls } from './ui';
import { Icon } from './Icon';

const KIND: Record<TodoKind, { icon: string; empty: string; hint: string }> = {
  work: { icon: 'work', empty: 'Nenhuma tarefa de trabalho pendente.', hint: 'Nova tarefa de trabalho' },
  personal: { icon: 'smile', empty: 'Nenhuma tarefa pessoal pendente.', hint: 'Nova tarefa pessoal' },
  home: { icon: 'home', empty: 'Nenhum afazer doméstico pendente.', hint: 'Ex.: lavar o banheiro' },
};

const TONE: Record<Tone, string> = {
  late: 'bg-danger/15 text-danger',
  today: 'bg-gold/15 text-gold',
  soon: 'bg-gold/10 text-gold',
  later: 'bg-panel2 text-muted',
  none: 'hidden',
};

function useActions() {
  return {
    hide: useTodoAction((v: { id: number; hidden: boolean }) => ({ path: `/todos/lists/${v.id}`, method: 'PATCH', body: { hidden: v.hidden } })),
    add: useTodoAction((v: { id: number; title: string; dueDay: string | null; tag: string | null }) => ({
      path: `/todos/lists/${v.id}/items`,
      method: 'POST',
      body: { title: v.title, dueDay: v.dueDay, tag: v.tag },
    })),
    toggle: useTodoAction((v: { id: number; done: boolean }) => ({ path: `/todos/items/${v.id}`, method: 'PATCH', body: { done: v.done } })),
    remove: useTodoAction((v: { id: number }) => ({ path: `/todos/items/${v.id}`, method: 'DELETE' })),
  };
}
type Act = ReturnType<typeof useActions>;

function ListCard({ list, today, act, tags }: { list: TodoList; today: string; act: Act; tags: string[] }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [tag, setTag] = useState('');
  const k = KIND[list.kind];
  const isWork = list.kind === 'work';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    await act.add.mutateAsync({ id: list.id, title: t, dueDay: due || null, tag: isWork ? tag.trim() || null : null }).then(
      () => (setTitle(''), setDue('')), // mantém o nome do trabalho para cadastrar várias tarefas seguidas
      () => {},
    );
  }

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-panel p-4" aria-label={`Lista ${list.name}`}>
      <header className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold">
            <Icon name={k.icon} size={18} className="mr-1.5 inline align-text-bottom" />
            {list.name}
          </h3>
          <p className="font-mono text-xs text-muted">
            {list.pending} {list.pending === 1 ? 'pendente' : 'pendentes'}
            {list.overdue > 0 && <span className="text-danger"> · {list.overdue} {list.overdue === 1 ? 'atrasada' : 'atrasadas'}</span>}
          </p>
        </div>
        <button
          className="h-8 w-8 shrink-0 rounded-full border border-line text-muted hover:text-ink"
          title="Fechar lista (some do Painel e dos avisos até você reabrir)"
          aria-label={`Fechar lista ${list.name}`}
          onClick={() => act.hide.mutate({ id: list.id, hidden: true })}
        >
          <Icon name="close" size={15} />
        </button>
      </header>

      {list.items.length === 0 ? (
        <p className="mb-3 text-sm text-dim">{k.empty}</p>
      ) : (
        <ul className="mb-3 flex flex-col gap-1">
          {list.items.map((i) => {
            const due = dueInfo(i);
            return (
              <li key={i.id} className="group flex items-start gap-2.5 rounded-lg px-1 py-1.5 hover:bg-panel2">
                <button
                  role="checkbox"
                  aria-checked={false}
                  aria-label={`Concluir: ${i.title}`}
                  onClick={() => act.toggle.mutate({ id: i.id, done: true })}
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line bg-panel2 text-xs text-transparent hover:border-ok hover:text-ok"
                >
                  <Icon name="check" size={13} />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="break-words text-sm">{i.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {i.tag && <span className="rounded-full bg-panel3 px-2 py-0.5 text-[11px] font-semibold text-muted">{i.tag}</span>}
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[due.tone]}`}>{due.text}</span>
                  </div>
                </div>
                <button
                  className="h-6 w-6 shrink-0 rounded text-xs text-dim opacity-60 hover:text-danger group-hover:opacity-100 focus:opacity-100"
                  aria-label={`Excluir tarefa: ${i.title}`}
                  title="Excluir tarefa"
                  onClick={() => act.remove.mutate({ id: i.id })}
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={submit} className="mt-auto space-y-2">
        <div className="flex gap-2">
          <input className={`${inputCls} !py-2 text-sm`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={k.hint} aria-label={`Nova tarefa em ${list.name}`} />
          <button className="shrink-0 rounded-lg bg-gold px-3 text-sm font-semibold text-on-gold disabled:opacity-50" disabled={!title.trim() || act.add.isPending} aria-label="Adicionar tarefa">+</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex min-w-0 flex-1 basis-32 items-center gap-2 text-xs text-muted">
            Prazo
            <input type="date" min={today} className={`${inputCls} !py-1.5 text-xs`} value={due} onChange={(e) => setDue(e.target.value)} aria-label={`Prazo da nova tarefa em ${list.name}`} />
          </label>
          {isWork && (
            <label className="flex min-w-0 flex-1 basis-32 items-center gap-2 text-xs text-muted">
              Trabalho
              <input list="work-tags" className={`${inputCls} !py-1.5 text-xs`} value={tag} onChange={(e) => setTag(e.target.value)} maxLength={40} placeholder="Qual trabalho?" aria-label="Qual trabalho" />
              <datalist id="work-tags">{tags.map((t) => <option key={t} value={t} />)}</datalist>
            </label>
          )}
        </div>
      </form>

      {list.doneToday.length > 0 && (
        <details className="mt-3 border-t border-line pt-3 text-xs">
          <summary className="cursor-pointer text-muted">Concluídas hoje ({list.doneToday.length})</summary>
          <ul className="mt-2 space-y-1">
            {list.doneToday.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 break-words text-dim line-through">{i.title}</span>
                <button className="shrink-0 text-muted underline" onClick={() => act.toggle.mutate({ id: i.id, done: false })} aria-label={`Desfazer conclusão: ${i.title}`}>desfazer</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function TodoSection() {
  const { data, isLoading, error } = useTodos();
  const act = useActions();

  if (isLoading) return null;
  if (error || !data) return <p className="mt-10 text-sm text-danger">Não foi possível carregar os afazeres.</p>;

  const open = data.lists.filter((l) => !l.hidden);
  const closed = data.lists.filter((l) => l.hidden);
  const tags = [...new Set(data.lists.filter((l) => l.kind === 'work').flatMap((l) => [...l.items, ...l.doneToday]).map((i) => i.tag).filter((t): t is string => !!t))];

  return (
    <section className="mt-10" aria-label="Afazeres">
      <div className="mb-3">
        <h2 className="font-display text-base font-semibold">Afazeres</h2>
        <p className="text-xs text-muted">Tarefas com prazo: aparecem até você concluir e ficam marcadas quando atrasam. Feche as listas que não quiser ver.</p>
      </div>

      {open.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {open.map((l) => (
            <ListCard key={l.id} list={l} today={data.date} act={act} tags={tags} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line px-6 py-6 text-center text-sm text-muted">Todas as listas estão fechadas.</p>
      )}

      {closed.length > 0 && (
        <details className="mt-4" open={open.length === 0}>
          <summary className="cursor-pointer text-sm text-muted">Listas fechadas ({closed.length})</summary>
          <ul className="mt-2 flex flex-wrap gap-2">
            {closed.map((l) => (
              <li key={l.id}>
                <button className="rounded-full border border-line bg-panel px-3.5 py-1.5 text-sm text-muted hover:text-ink" onClick={() => act.hide.mutate({ id: l.id, hidden: false })} aria-label={`Abrir lista ${l.name}`}>
                  <Icon name={KIND[l.kind].icon} size={15} className="mr-1 inline align-text-bottom" /> {l.name}
                  {l.pending > 0 && <span className="ml-1.5 font-mono text-xs text-dim">{l.pending}</span>}
                  <span className="ml-2 text-xs underline">abrir</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
