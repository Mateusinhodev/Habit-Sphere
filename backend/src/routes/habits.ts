import { Router } from 'express';
import { z } from 'zod';
import { invalidate } from '../cache';
import { exec, q } from '../db';
import { localDate } from '../domain/dates';
import { iconSchema } from '../services/areas';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { addManual, startTimer, stopTimer } from '../services/sessions';
import { loadHabits } from '../services/stats';

export const habitsRouter = Router();

export const MAX_ACTIVE_HABITS = 10;

export const habitSchema = z.object({
  name: z.string().trim().min(1, 'informe o nome').max(40),
  areaId: z.number().int().positive('escolha uma área da vida'),
  icon: iconSchema,
  minMinutes: z.number().int().min(1, 'mínimo de 1 minuto').max(720, 'máximo de 12 horas'),
  weekdays: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'escolha pelo menos um dia')
    .transform((d) => [...new Set(d)].sort((a, b) => a - b)),
  // horários do dia ('HH:MM'): a quantidade é o número de vezes ao dia. null/vazio = sem horário
  times: z
    .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'horário inválido'))
    .max(6, 'no máximo 6 vezes ao dia')
    .nullish()
    .transform((t) => (t && t.length ? [...new Set(t)].sort() : null)),
  // empilhamento ("depois de...") e local: tornam o gatilho do hábito claro
});

export const manualSchema = z.object({
  startedAt: z.coerce.date(),
  endedAt: z.coerce.date(),
});

export const idOf = (req: { params: Record<string, string | string[] | undefined> }) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'BAD_ID', 'Identificador inválido.');
  return id;
};

export async function assertAreaOwned(userId: number, areaId: number) {
  const [a] = await q('SELECT id FROM areas WHERE id=? AND user_id=?', [areaId, userId]);
  if (!a) throw new HttpError(404, 'AREA_NOT_FOUND', 'Área não encontrada.');
}

habitsRouter.get('/', async (req, res) => {
  res.json({ habits: await loadHabits(userOf(req)) });
});

habitsRouter.post('/', async (req, res) => {
  const user = userOf(req);
  const body = habitSchema.parse(req.body);
  await assertAreaOwned(user.id, body.areaId);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) n FROM habits WHERE user_id=? AND archived_at IS NULL', [user.id]);
  if (n >= MAX_ACTIVE_HABITS) {
    throw new HttpError(409, 'HABIT_LIMIT', `Você já tem ${MAX_ACTIVE_HABITS} hábitos ativos. Exclua um para criar outro.`);
  }
  const r = await exec('INSERT INTO habits (user_id,area_id,name,icon,min_minutes,weekdays,times) VALUES (?,?,?,?,?,?,?)', [
    user.id,
    body.areaId,
    body.name,
    body.icon,
    body.minMinutes,
    JSON.stringify(body.weekdays),
    body.times ? JSON.stringify(body.times) : null,
  ]);
  await invalidate(user.id);
  res.status(201).json({ habit: (await loadHabits(user)).find((h) => h.id === r.insertId) });
});

habitsRouter.patch('/:id', async (req, res) => {
  const user = userOf(req);
  const id = idOf(req);
  const body = habitSchema.partial().parse(req.body);
  const [current] = await q('SELECT id FROM habits WHERE id=? AND user_id=? AND archived_at IS NULL', [id, user.id]);
  if (!current) throw new HttpError(404, 'HABIT_NOT_FOUND', 'Hábito não encontrado.');
  if (body.areaId !== undefined) await assertAreaOwned(user.id, body.areaId);

  const sets: string[] = [];
  const params: unknown[] = [];
  const map: Record<string, string> = { name: 'name', areaId: 'area_id', icon: 'icon', minMinutes: 'min_minutes' };
  for (const [key, col] of Object.entries(map)) {
    const v = (body as Record<string, unknown>)[key];
    if (v !== undefined) (sets.push(`${col}=?`), params.push(v));
  }
  if (body.weekdays) (sets.push('weekdays=?'), params.push(JSON.stringify(body.weekdays)));
  if ('times' in req.body) (sets.push('times=?'), params.push(body.times ? JSON.stringify(body.times) : null));
  if (sets.length) await exec(`UPDATE habits SET ${sets.join(', ')} WHERE id=?`, [...params, id]);

  // nova meta vale a partir de hoje; dias anteriores mantêm a meta da época
  if (body.minMinutes !== undefined) {
    const goal = body.minMinutes * 60;
    await exec('UPDATE habit_days SET goal_seconds=?, completed=(seconds>=?) WHERE habit_id=? AND day=?', [
      goal,
      goal,
      id,
      localDate(new Date(), user.tz),
    ]);
  }
  await invalidate(user.id);
  res.json({ habit: (await loadHabits(user)).find((h) => h.id === id) });
});

/** Exclusão definitiva: remove o hábito e todo o seu histórico (sessões e dias). Conquistas já obtidas continuam. */
habitsRouter.delete('/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM habits WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'HABIT_NOT_FOUND', 'Hábito não encontrado.');
  await invalidate(user.id);
  res.status(204).end();
});

habitsRouter.post('/:id/timer/start', async (req, res) => {
  res.status(201).json(await startTimer(userOf(req), { kind: 'habit', id: idOf(req) }));
});

habitsRouter.post('/:id/timer/stop', async (req, res) => {
  res.json(await stopTimer(userOf(req), { kind: 'habit', id: idOf(req) }));
});

habitsRouter.post('/:id/manual', async (req, res) => {
  const body = manualSchema.parse(req.body);
  res.status(201).json(await addManual(userOf(req), { kind: 'habit', id: idOf(req) }, body.startedAt, body.endedAt));
});
