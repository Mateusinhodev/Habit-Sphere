import { Router } from 'express';
import { z } from 'zod';
import { cached } from '../cache';
import { localDate } from '../domain/dates';
import { userOf } from '../middleware/auth';
import { syncAchievements } from '../services/achievements';
import { getDashboard, getReport, getUniverse } from '../services/views';

export const insightsRouter = Router();

const reportQuery = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']).default('weekly'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'use o formato AAAA-MM-DD')
    .optional(),
});

// Dashboard inclui o cronômetro em andamento, então nunca é cacheado.
insightsRouter.get('/dashboard', async (req, res) => {
  res.json(await getDashboard(userOf(req)));
});

insightsRouter.get('/universe', async (req, res) => {
  const user = userOf(req);
  const today = localDate(new Date(), user.tz);
  res.json(await cached(user.id, `universe:${today}`, 120, () => getUniverse(user)));
});

insightsRouter.get('/reports', async (req, res) => {
  const user = userOf(req);
  const { period, date } = reportQuery.parse(req.query);
  const today = localDate(new Date(), user.tz);
  res.json(await cached(user.id, `report:${today}:${period}:${date ?? 'now'}`, 120, () => getReport(user, period, date)));
});

insightsRouter.get('/achievements', async (req, res) => {
  const { all } = await syncAchievements(userOf(req));
  res.json({ achievements: all });
});
