import { Router } from 'express';
import { z } from 'zod';
import { exec, q } from '../db';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { idOf } from './habits';

/** Mapa de metas do ano. */
export const goalsRouter = Router();

export const GOAL_YEAR = 2027;
export const MAX_GOALS = 120;

const KINDS = ['main', 'side'] as const;

interface GoalRow {
  id: number; area_id: number; parent_id: number | null; activity_id: number | null; title: string; notes: string | null; kind: (typeof KINDS)[number];
  due_day: string | null; done_at: Date | null; created_at: Date;
}

const view = (g: GoalRow) => ({
  id: g.id,
  areaId: g.area_id,
  parentId: g.parent_id,
  activityId: g.activity_id,
  title: g.title,
  notes: g.notes,
  kind: g.kind,
  dueDay: g.due_day,
  done: g.done_at !== null,
  doneAt: g.done_at ? g.done_at.toISOString() : null,
  createdAt: g.created_at.toISOString(),
});

async function loadGoals(userId: number) {
  const rows = await q<GoalRow>('SELECT id, area_id, parent_id, activity_id, title, notes, kind, due_day, done_at, created_at FROM goals WHERE user_id=? ORDER BY id', [userId]);
  const goals = rows.map(view);
  const done = goals.filter((g) => g.done).length;
  const byKind = Object.fromEntries(KINDS.map((k) => [k, { total: goals.filter((g) => g.kind === k).length, done: goals.filter((g) => g.kind === k && g.done).length }]));
  return { year: GOAL_YEAR, goals, summary: { total: goals.length, done, percent: goals.length ? Math.round((done / goals.length) * 100) : 0, byKind } };
}

const dueDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && d.startsWith(`${GOAL_YEAR}-`), `o prazo precisa ser em ${GOAL_YEAR}`);

const links = {
  parentId: z.number().int().positive().nullish(),
  activityId: z.number().int().positive().nullish(),
};

const base = {
  title: z.string().trim().min(1, 'informe a missão').max(120),
  notes: z.string().trim().max(500).nullish().transform((v) => v || null),
  areaId: z.number().int().positive(),
  kind: z.enum(KINDS),
  dueDay: dueDay.nullish().transform((v) => v ?? null),
  ...links,
};

async function ensureArea(userId: number, areaId: number) {
  const [a] = await q('SELECT id FROM areas WHERE id=? AND user_id=?', [areaId, userId]);
  if (!a) throw new HttpError(404, 'AREA_NOT_FOUND', 'Área não encontrada.');
}

const bad = (message: string) => new HttpError(400, 'GOAL_LINK_INVALID', message);

/** Valida a ligação da missão e devolve a área final (a de uma missão secundária segue a da principal). */
async function resolveLinks(userId: number, kind: (typeof KINDS)[number], areaId: number, parentId: number | null, activityId: number | null) {
  if (parentId && activityId) throw bad('Ligue a missão a uma missão principal ou a um hobby, não aos dois.');
  if (kind === 'main' && (parentId || activityId)) throw bad('Uma missão principal não pode ser ligada a outra missão ou a um hobby.');
  if (parentId) {
    const [p] = await q<{ area_id: number; kind: string }>('SELECT area_id, kind FROM goals WHERE id=? AND user_id=?', [parentId, userId]);
    if (!p) throw new HttpError(404, 'GOAL_NOT_FOUND', 'Missão principal não encontrada.');
    if (p.kind !== 'main') throw bad('Só dá para ligar a uma missão principal.');
    return p.area_id;
  }
  if (activityId) {
    const [a] = await q('SELECT id FROM activities WHERE id=? AND user_id=?', [activityId, userId]);
    if (!a) throw new HttpError(404, 'ACTIVITY_NOT_FOUND', 'Hobby não encontrado.');
  }
  await ensureArea(userId, areaId);
  return areaId;
}

goalsRouter.get('/', async (req, res) => {
  res.json(await loadGoals(userOf(req).id));
});

goalsRouter.post('/', async (req, res) => {
  const user = userOf(req);
  const body = z.object(base).parse(req.body);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) n FROM goals WHERE user_id=?', [user.id]);
  if (n >= MAX_GOALS) throw new HttpError(409, 'GOAL_LIMIT', `Limite de ${MAX_GOALS} missões. Exclua alguma para criar outra.`);
  const parentId = body.parentId ?? null;
  const activityId = body.activityId ?? null;
  const areaId = await resolveLinks(user.id, body.kind, body.areaId, parentId, activityId);
  await exec('INSERT INTO goals (user_id, area_id, parent_id, activity_id, title, notes, kind, due_day) VALUES (?,?,?,?,?,?,?,?)', [user.id, areaId, parentId, activityId, body.title, body.notes, body.kind, body.dueDay]);
  res.status(201).json(await loadGoals(user.id));
});

goalsRouter.patch('/:id', async (req, res) => {
  const user = userOf(req);
  const id = idOf(req);
  const body = z
    .object({ ...Object.fromEntries(Object.entries(base).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])), done: z.boolean().optional() })
    .refine((b) => Object.values(b).some((v) => v !== undefined), 'nada para alterar')
    .parse(req.body) as Partial<{ title: string; notes: string | null; areaId: number; kind: (typeof KINDS)[number]; dueDay: string | null; done: boolean; parentId: number | null; activityId: number | null }>;
  const [cur] = await q<GoalRow>('SELECT id, area_id, parent_id, activity_id, kind FROM goals WHERE id=? AND user_id=?', [id, user.id]);
  if (!cur) throw new HttpError(404, 'GOAL_NOT_FOUND', 'Missão não encontrada.');

  // estado final depois da alteração
  const kind = body.kind ?? cur.kind;
  let parentId = body.parentId !== undefined ? body.parentId : cur.parent_id;
  let activityId = body.activityId !== undefined ? body.activityId : cur.activity_id;
  if (body.parentId) activityId = null; // escolher um dos vínculos desfaz o outro
  if (body.activityId) parentId = null;
  if (body.parentId && body.activityId) throw bad('Ligue a missão a uma missão principal ou a um hobby, não aos dois.');
  if (kind === 'main') {
    if (body.parentId || body.activityId) throw bad('Uma missão principal não pode ser ligada a outra missão ou a um hobby.');
    parentId = null;
    activityId = null;
  }
  if (parentId === id) throw bad('Uma missão não pode ser ligada a ela mesma.');
  const [{ kids }] = await q<{ kids: number }>('SELECT COUNT(*) kids FROM goals WHERE parent_id=? AND user_id=?', [id, user.id]);
  if (kind === 'side' && cur.kind === 'main' && kids > 0) throw new HttpError(409, 'GOAL_HAS_CHILDREN', `Esta missão principal tem ${kids} missão${kids > 1 ? 'ões' : ''} secundária${kids > 1 ? 's' : ''} ligada${kids > 1 ? 's' : ''}. Desligue ou exclua antes de mudar o tipo.`);
  const areaId = await resolveLinks(user.id, kind, body.areaId ?? cur.area_id, parentId, activityId);

  const sets = ['area_id=?', 'parent_id=?', 'activity_id=?', 'kind=?'];
  const vals: unknown[] = [areaId, parentId, activityId, kind];
  const col = { title: 'title', notes: 'notes', dueDay: 'due_day' } as const;
  for (const [k, c] of Object.entries(col)) {
    const v = (body as Record<string, unknown>)[k];
    if (v !== undefined) { sets.push(`${c}=?`); vals.push(v); }
  }
  if (body.done === true) sets.push('done_at=COALESCE(done_at, NOW(3))');
  if (body.done === false) sets.push('done_at=NULL');
  await exec(`UPDATE goals SET ${sets.join(', ')} WHERE id=? AND user_id=?`, [...vals, id, user.id]);
  // as missões secundárias ligadas acompanham a área da principal
  if (kind === 'main' && areaId !== cur.area_id) await exec('UPDATE goals SET area_id=? WHERE parent_id=? AND user_id=?', [areaId, id, user.id]);
  res.json(await loadGoals(user.id));
});

goalsRouter.delete('/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM goals WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'GOAL_NOT_FOUND', 'Missão não encontrada.');
  res.json(await loadGoals(user.id));
});
