import { Router } from 'express';
import { z } from 'zod';
import { exec, q } from '../db';
import { addDays, localDate } from '../domain/dates';
import { SCREEN_GOAL_RANGE } from '../domain/meds';
import { describeNight, goalMinutes, HHMM, Night, summarize } from '../domain/sleep';
import { HttpError } from '../errors';
import { AuthUser, userOf } from '../middleware/auth';
import { idOf } from './habits';

/** Metas pessoais, sono e água. */
export const wellnessRouter = Router();

const MAX_WATER_PER_DAY_ML = 10_000;

// ---------- metas ----------
interface SettingsRow { wake_time: string; bed_time: string; water_goal_ml: number; screen_goal_min: number }

async function loadSettings(userId: number) {
  await exec('INSERT IGNORE INTO user_settings (user_id) VALUES (?)', [userId]);
  const [r] = await q<SettingsRow>('SELECT wake_time, bed_time, water_goal_ml, screen_goal_min FROM user_settings WHERE user_id=?', [userId]);
  return { wakeTime: r.wake_time, bedTime: r.bed_time, waterGoalMl: r.water_goal_ml, screenGoalMin: r.screen_goal_min, sleepGoalMinutes: goalMinutes(r.bed_time, r.wake_time) };
}

const timeStr = z.string().regex(HHMM, 'horário inválido');

wellnessRouter.get('/settings', async (req, res) => {
  res.json(await loadSettings(userOf(req).id));
});

wellnessRouter.patch('/settings', async (req, res) => {
  const user = userOf(req);
  const body = z
    .object({
      wakeTime: timeStr.optional(),
      bedTime: timeStr.optional(),
      waterGoalMl: z.number().int().min(500, 'mínimo de 500 ml').max(10_000, 'máximo de 10 L').optional(),
      screenGoalMin: z.number().int().min(SCREEN_GOAL_RANGE.min, 'mínimo de 30 minutos').max(SCREEN_GOAL_RANGE.max, 'máximo de 12 horas').optional(),
    })
    .refine((b) => Object.values(b).some((v) => v !== undefined), 'nada para alterar')
    .parse(req.body);
  const cur = await loadSettings(user.id);
  const wake = body.wakeTime ?? cur.wakeTime;
  const bed = body.bedTime ?? cur.bedTime;
  const minutes = goalMinutes(bed, wake);
  if (minutes < 240 || minutes > 720) throw new HttpError(400, 'SLEEP_GOAL_RANGE', 'A meta de sono (de dormir até acordar) deve ficar entre 4 e 12 horas.');
  await exec('UPDATE user_settings SET wake_time=?, bed_time=?, water_goal_ml=?, screen_goal_min=? WHERE user_id=?', [wake, bed, body.waterGoalMl ?? cur.waterGoalMl, body.screenGoalMin ?? cur.screenGoalMin, user.id]);
  res.json(await loadSettings(user.id));
});

// ---------- sono ----------
interface SleepRow { id: number; day: string; slept_at: Date; woke_at: Date }

async function loadSleep(user: AuthUser) {
  const settings = await loadSettings(user.id);
  const rows = await q<SleepRow>('SELECT id, day, slept_at, woke_at FROM sleep_logs WHERE user_id=? ORDER BY day DESC LIMIT 14', [user.id]);
  const nights: Night[] = rows.map((r) => describeNight({ id: r.id, day: r.day, sleptAt: new Date(r.slept_at), wokeAt: new Date(r.woke_at) }, settings, user.tz));
  const today = localDate(new Date(), user.tz);
  const week = nights.filter((n) => n.day > addDays(today, -7));
  return {
    today,
    goal: { wakeTime: settings.wakeTime, bedTime: settings.bedTime, minutes: settings.sleepGoalMinutes },
    nights,
    summary: summarize(week, settings),
  };
}

const sleepSchema = z.object({ sleptAt: z.coerce.date(), wokeAt: z.coerce.date() });

/** Registra (ou corrige) a noite em que a pessoa acordou no dia `wokeAt`. */
wellnessRouter.put('/sleep', async (req, res) => {
  const user = userOf(req);
  const { sleptAt, wokeAt } = sleepSchema.parse(req.body);
  const now = Date.now();
  const minutes = (wokeAt.getTime() - sleptAt.getTime()) / 60_000;
  if (!(minutes > 0)) throw new HttpError(400, 'SLEEP_ORDER', 'O horário de acordar precisa ser depois do horário de dormir.');
  if (minutes < 30) throw new HttpError(400, 'SLEEP_SHORT', 'O sono precisa ter pelo menos 30 minutos.');
  if (minutes > 20 * 60) throw new HttpError(400, 'SLEEP_LONG', 'O sono registrado não pode passar de 20 horas.');
  if (wokeAt.getTime() > now + 5 * 60_000) throw new HttpError(400, 'SLEEP_FUTURE', 'O horário de acordar não pode estar no futuro.');
  if (wokeAt.getTime() < now - 60 * 86_400_000) throw new HttpError(400, 'SLEEP_OLD', 'Só dá para registrar sono dos últimos 60 dias.');
  const day = localDate(wokeAt, user.tz);
  await exec(
    'INSERT INTO sleep_logs (user_id, day, slept_at, woke_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE slept_at=VALUES(slept_at), woke_at=VALUES(woke_at)',
    [user.id, day, sleptAt, wokeAt],
  );
  res.json(await loadSleep(user));
});

wellnessRouter.get('/sleep', async (req, res) => {
  res.json(await loadSleep(userOf(req)));
});

wellnessRouter.delete('/sleep/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM sleep_logs WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'SLEEP_NOT_FOUND', 'Registro de sono não encontrado.');
  res.json(await loadSleep(user));
});

// ---------- água ----------
async function loadWater(user: AuthUser) {
  const today = localDate(new Date(), user.tz);
  const { waterGoalMl } = await loadSettings(user.id);
  const entries = await q<{ id: number; ml: number; created_at: Date }>(
    'SELECT id, ml, created_at FROM water_logs WHERE user_id=? AND day=? ORDER BY id DESC',
    [user.id, today],
  );
  const totals = await q<{ day: string; ml: number }>(
    'SELECT day, SUM(ml) ml FROM water_logs WHERE user_id=? AND day > ? AND day <= ? GROUP BY day',
    [user.id, addDays(today, -7), today],
  );
  const byDay = new Map(totals.map((t) => [t.day, Number(t.ml)]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, ml: byDay.get(day) ?? 0 };
  });
  const totalMl = byDay.get(today) ?? 0;
  return {
    day: today,
    goalMl: waterGoalMl,
    totalMl,
    remainingMl: Math.max(0, waterGoalMl - totalMl),
    entries: entries.map((e) => ({ id: e.id, ml: e.ml, at: new Date(e.created_at).toISOString() })),
    week,
  };
}

wellnessRouter.get('/water', async (req, res) => {
  res.json(await loadWater(userOf(req)));
});

wellnessRouter.post('/water', async (req, res) => {
  const user = userOf(req);
  const { ml } = z.object({ ml: z.number().int().min(50, 'mínimo de 50 ml').max(2000, 'máximo de 2 L por vez') }).parse(req.body);
  const today = localDate(new Date(), user.tz);
  const [{ total }] = await q<{ total: number | null }>('SELECT SUM(ml) total FROM water_logs WHERE user_id=? AND day=?', [user.id, today]);
  if (Number(total ?? 0) + ml > MAX_WATER_PER_DAY_ML) throw new HttpError(409, 'WATER_LIMIT', 'Isso passa de 10 L em um dia. Confira o valor informado.');
  await exec('INSERT INTO water_logs (user_id, day, ml) VALUES (?,?,?)', [user.id, today, ml]);
  res.status(201).json(await loadWater(user));
});

wellnessRouter.delete('/water/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM water_logs WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'WATER_NOT_FOUND', 'Registro de água não encontrado.');
  res.json(await loadWater(user));
});
