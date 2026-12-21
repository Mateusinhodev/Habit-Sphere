import { Router } from 'express';
import { z } from 'zod';
import { invalidate } from '../cache';
import { exec, q } from '../db';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { addManual, startTimer, stopTimer } from '../services/sessions';
import { loadActivities } from '../services/stats';
import { assertAreaOwned, idOf, manualSchema } from './habits';

export const activitiesRouter = Router();

export const MAX_ACTIVITIES = 40;

const activitySchema = z.object({
  name: z.string().trim().min(1, 'informe o nome').max(40),
  areaId: z.number().int().positive('escolha uma área da vida'),
  icon: z.string().trim().min(1, 'escolha um ícone').max(8),
});

activitiesRouter.get('/', async (req, res) => {
  res.json({ activities: await loadActivities(userOf(req).id) });
});

activitiesRouter.post('/', async (req, res) => {
  const user = userOf(req);
  const body = activitySchema.parse(req.body);
  await assertAreaOwned(user.id, body.areaId);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) n FROM activities WHERE user_id=?', [user.id]);
  if (n >= MAX_ACTIVITIES) throw new HttpError(409, 'ACTIVITY_LIMIT', `Limite de ${MAX_ACTIVITIES} atividades. Exclua alguma para criar outra.`);
  const r = await exec('INSERT INTO activities (user_id,area_id,name,icon) VALUES (?,?,?,?)', [user.id, body.areaId, body.name, body.icon]);
  await invalidate(user.id);
  res.status(201).json({ activity: (await loadActivities(user.id)).find((a) => a.id === r.insertId) });
});

activitiesRouter.patch('/:id', async (req, res) => {
  const user = userOf(req);
  const id = idOf(req);
  const body = activitySchema.partial().parse(req.body);
  if (body.areaId !== undefined) await assertAreaOwned(user.id, body.areaId);
  const map = { name: 'name', areaId: 'area_id', icon: 'icon' } as const;
  const keys = (Object.keys(map) as (keyof typeof map)[]).filter((k) => body[k] !== undefined);
  if (keys.length) {
    const r = await exec(`UPDATE activities SET ${keys.map((k) => `${map[k]}=?`).join(', ')} WHERE id=? AND user_id=?`, [
      ...keys.map((k) => body[k]),
      id,
      user.id,
    ]);
    if (!r.affectedRows) throw new HttpError(404, 'ACTIVITY_NOT_FOUND', 'Atividade não encontrada.');
  }
  await invalidate(user.id);
  const activity = (await loadActivities(user.id)).find((a) => a.id === id);
  if (!activity) throw new HttpError(404, 'ACTIVITY_NOT_FOUND', 'Atividade não encontrada.');
  res.json({ activity });
});

/** Exclusão definitiva: remove a atividade e todo o tempo registrado nela. */
activitiesRouter.delete('/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM activities WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'ACTIVITY_NOT_FOUND', 'Atividade não encontrada.');
  await invalidate(user.id);
  res.status(204).end();
});

activitiesRouter.post('/:id/timer/start', async (req, res) => {
  res.status(201).json(await startTimer(userOf(req), { kind: 'activity', id: idOf(req) }));
});

activitiesRouter.post('/:id/timer/stop', async (req, res) => {
  res.json(await stopTimer(userOf(req), { kind: 'activity', id: idOf(req) }));
});

activitiesRouter.post('/:id/manual', async (req, res) => {
  const body = manualSchema.parse(req.body);
  res.status(201).json(await addManual(userOf(req), { kind: 'activity', id: idOf(req) }, body.startedAt, body.endedAt));
});
