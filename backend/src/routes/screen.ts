import { Router } from 'express';
import { z } from 'zod';
import { exec } from '../db';
import { addDays, localDate } from '../domain/dates';
import { MAX_SCREEN_MINUTES } from '../domain/meds';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { getGoal, getScreen } from '../services/screen';

/** Tempo de tela do celular, informado pelo usuário (o navegador não lê o celular). */
export const screenRouter = Router();

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use o formato AAAA-MM-DD').refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'data inválida');

screenRouter.get('/', async (req, res) => {
  const { days } = z.object({ days: z.coerce.number().int().min(7).max(180).default(30) }).parse(req.query);
  res.json(await getScreen(userOf(req), days));
});

const logBody = z.object({
  day: day.optional(),
  minutes: z.number().int().min(0, 'não pode ser negativo').max(MAX_SCREEN_MINUTES, 'um dia tem 24 horas'),
  pickups: z.number().int().min(0).max(5000).nullish().transform((v) => v ?? null),
  apps: z
    .array(z.object({ name: z.string().trim().min(1).max(30), minutes: z.number().int().min(0).max(MAX_SCREEN_MINUTES) }))
    .max(5, 'no máximo 5 apps')
    .nullish()
    .transform((a) => (a && a.length ? a : null)),
});

/** Registra (ou corrige) o tempo de tela de um dia. A meta vigente no dia fica guardada, para o histórico não mudar se a meta mudar depois. */
screenRouter.put('/', async (req, res) => {
  const user = userOf(req);
  const body = logBody.parse(req.body);
  const today = localDate(new Date(), user.tz);
  const date = body.day ?? today;
  if (date > today) throw new HttpError(400, 'FUTURE_DAY', 'Não dá para registrar um dia que ainda não chegou.');
  if (date < addDays(today, -365)) throw new HttpError(400, 'TOO_OLD', 'Só dá para registrar os últimos 365 dias.');
  const goal = await getGoal(user.id);
  await exec(
    `INSERT INTO screen_logs (user_id, day, minutes, pickups, apps, goal_min) VALUES (?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE minutes=VALUES(minutes), pickups=VALUES(pickups), apps=VALUES(apps)`,
    [user.id, date, body.minutes, body.pickups, body.apps ? JSON.stringify(body.apps) : null, goal],
  );
  res.status(201).json(await getScreen(user, 30));
});

screenRouter.delete('/:day', async (req, res) => {
  const user = userOf(req);
  const date = day.parse(req.params.day);
  const r = await exec('DELETE FROM screen_logs WHERE user_id=? AND day=?', [user.id, date]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Não há registro nesse dia.');
  res.json(await getScreen(user, 30));
});

