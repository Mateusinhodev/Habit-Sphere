import { Router } from 'express';
import { z } from 'zod';
import { exec, q } from '../db';
import { addDays, localDate } from '../domain/dates';
import { HttpError } from '../errors';
import { AuthUser, userOf } from '../middleware/auth';
import { idOf } from './habits';

export const todosRouter = Router();

export const MAX_OPEN_ITEMS = 100;
const MAX_DUE_AHEAD_DAYS = 3 * 366;

type Kind = 'personal' | 'home' | 'work';
interface ListRow { id: number; kind: Kind; name: string; hidden: number }
interface ItemRow {
  id: number;
  list_id: number;
  title: string;
  due_day: string | null;
  tag: string | null;
  done: number;
  done_day: string | null;
}

/** Listas fixas de cada usuário (criadas na primeira leitura). */
const BASE_LISTS: [Kind, string][] = [
  ['personal', 'Pessoal'],
  ['home', 'Casa'],
  ['work', 'Trabalho'],
];

async function ensureBaseLists(userId: number) {
  await exec(
    `INSERT IGNORE INTO todo_lists (user_id, kind, name) VALUES ${BASE_LISTS.map(() => '(?,?,?)').join(',')}`,
    BASE_LISTS.flatMap(([kind, name]) => [userId, kind, name]),
  );
}

async function ownList(user: AuthUser, id: number): Promise<ListRow> {
  const [l] = await q<ListRow>('SELECT id, kind, name, hidden FROM todo_lists WHERE id=? AND user_id=?', [id, user.id]);
  if (!l) throw new HttpError(404, 'TODO_LIST_NOT_FOUND', 'Lista não encontrada.');
  return l;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * Pendentes: aparecem até serem concluídas (com prazo vencido ficam marcadas como atrasadas).
 * Concluídas: somem da lista; só as concluídas hoje ficam em `doneToday`, para poder desfazer.
 */
async function loadTodos(user: AuthUser) {
  const today = localDate(new Date(), user.tz);
  await ensureBaseLists(user.id);
  const lists = await q<ListRow>(
    `SELECT id, kind, name, hidden FROM todo_lists WHERE user_id=? ORDER BY FIELD(kind,'work','personal','home')`,
    [user.id],
  );
  const items = await q<ItemRow>(
    `SELECT id, list_id, title, due_day, tag, (done_at IS NOT NULL) AS done, done_day
       FROM todo_items
      WHERE user_id=? AND (done_at IS NULL OR done_day = ?)
      ORDER BY (due_day IS NULL), due_day, id`,
    [user.id, today],
  );
  const shape = (i: ItemRow) => {
    const daysUntil = i.due_day ? daysBetween(today, i.due_day) : null;
    return { id: i.id, title: i.title, tag: i.tag, dueDay: i.due_day, daysUntil, overdue: !i.done && daysUntil !== null && daysUntil < 0 };
  };
  return {
    date: today,
    lists: lists.map((l) => {
      const mine = items.filter((i) => i.list_id === l.id);
      const pending = mine.filter((i) => !i.done).map(shape);
      return {
        id: l.id,
        kind: l.kind,
        name: l.name,
        hidden: !!l.hidden,
        items: pending,
        doneToday: mine.filter((i) => i.done).map(shape),
        pending: pending.length,
        overdue: pending.filter((i) => i.overdue).length,
      };
    }),
  };
}

todosRouter.get('/', async (req, res) => {
  res.json(await loadTodos(userOf(req)));
});

/** Fechar/reabrir a lista (some do Painel e dos avisos). */
todosRouter.patch('/lists/:id', async (req, res) => {
  const user = userOf(req);
  const list = await ownList(user, idOf(req));
  const { hidden } = z.object({ hidden: z.boolean() }).parse(req.body);
  await exec('UPDATE todo_lists SET hidden=? WHERE id=?', [hidden ? 1 : 0, list.id]);
  res.json(await loadTodos(user));
});

const dayStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida').refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'data inválida');
const tagStr = z.string().trim().max(40, 'nome do trabalho muito longo');

function checkDue(user: AuthUser, dueDay: string | null | undefined, allowPast: boolean) {
  if (!dueDay) return;
  const today = localDate(new Date(), user.tz);
  if (!allowPast && dueDay < today) throw new HttpError(400, 'TODO_DUE_PAST', 'O prazo não pode ser uma data que já passou.');
  if (dueDay > addDays(today, MAX_DUE_AHEAD_DAYS)) throw new HttpError(400, 'TODO_DUE_FAR', 'Prazo distante demais.');
}

todosRouter.post('/lists/:id/items', async (req, res) => {
  const user = userOf(req);
  const list = await ownList(user, idOf(req));
  const body = z
    .object({ title: z.string().trim().min(1, 'escreva a tarefa').max(120), dueDay: dayStr.nullish(), tag: tagStr.nullish() })
    .parse(req.body);
  checkDue(user, body.dueDay, false);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) n FROM todo_items WHERE list_id=? AND done_at IS NULL', [list.id]);
  if (n >= MAX_OPEN_ITEMS) throw new HttpError(409, 'TODO_LIMIT', `Esta lista já tem ${MAX_OPEN_ITEMS} tarefas pendentes.`);
  const tag = list.kind === 'work' && body.tag ? body.tag : null;
  await exec('INSERT INTO todo_items (list_id, user_id, title, due_day, tag) VALUES (?,?,?,?,?)', [list.id, user.id, body.title, body.dueDay ?? null, tag]);
  if (list.hidden) await exec('UPDATE todo_lists SET hidden=0 WHERE id=?', [list.id]); // não deixa a tarefa nova "sumir"
  res.status(201).json(await loadTodos(user));
});

todosRouter.patch('/items/:id', async (req, res) => {
  const user = userOf(req);
  const body = z
    .object({ title: z.string().trim().min(1).max(120).optional(), done: z.boolean().optional(), dueDay: dayStr.nullable().optional(), tag: tagStr.nullable().optional() })
    .refine((b) => Object.values(b).some((v) => v !== undefined), 'nada para alterar')
    .parse(req.body);
  const id = idOf(req);
  const [item] = await q<{ id: number; kind: Kind; due_day: string | null }>(
    'SELECT i.id, l.kind, i.due_day FROM todo_items i JOIN todo_lists l ON l.id=i.list_id WHERE i.id=? AND i.user_id=?',
    [id, user.id],
  );
  if (!item) throw new HttpError(404, 'TODO_NOT_FOUND', 'Tarefa não encontrada.');
  if (body.dueDay !== undefined && body.dueDay !== item.due_day) checkDue(user, body.dueDay, false);

  const sets: string[] = [];
  const params: unknown[] = [];
  if (body.title !== undefined) (sets.push('title=?'), params.push(body.title));
  if (body.dueDay !== undefined) (sets.push('due_day=?'), params.push(body.dueDay));
  if (body.tag !== undefined && item.kind === 'work') (sets.push('tag=?'), params.push(body.tag || null));
  if (body.done === true) (sets.push('done_at = COALESCE(done_at, UTC_TIMESTAMP(3))', 'done_day = COALESCE(done_day, ?)'), params.push(localDate(new Date(), user.tz)));
  if (body.done === false) sets.push('done_at = NULL', 'done_day = NULL');
  if (sets.length) await exec(`UPDATE todo_items SET ${sets.join(', ')} WHERE id=? AND user_id=?`, [...params, id, user.id]);
  res.json(await loadTodos(user));
});

todosRouter.delete('/items/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM todo_items WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'TODO_NOT_FOUND', 'Tarefa não encontrada.');
  res.json(await loadTodos(user));
});
