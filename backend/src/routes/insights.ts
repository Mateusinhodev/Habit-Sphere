import { Router } from 'express';
import { z } from 'zod';
import { cached } from '../cache';
import { localDate } from '../domain/dates';
import { userOf } from '../middleware/auth';
import { syncAchievements } from '../services/achievements';
import { HttpError } from '../errors';
import { getOverview, getScorecard } from '../services/overview';
import { getDashboard, getReport, getUniverse, reportRange } from '../services/views';

export const insightsRouter = Router();

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use o formato AAAA-MM-DD');
export const MAX_RANGE_DAYS = 366;

const reportQuery = z.object({
  period: z.enum(['daily', 'weekly', 'monthly', 'yearly', 'custom']).default('weekly'),
  date: day.optional(),
  from: day.optional(),
  to: day.optional(),
});

/** Resolve o intervalo pedido (dia, semana, mês, ano ou datas livres) e valida o período livre. */
function resolveRange(q: z.infer<typeof reportQuery>, today: string) {
  let custom: { from: string; to: string } | undefined;
  if (q.period === 'custom') {
    if (!q.from || !q.to) throw new HttpError(400, 'RANGE_REQUIRED', 'Informe a data inicial e a final.');
    if (q.from > q.to) throw new HttpError(400, 'RANGE_ORDER', 'A data inicial precisa ser antes da final.');
    const span = (Date.parse(`${q.to}T00:00:00Z`) - Date.parse(`${q.from}T00:00:00Z`)) / 86_400_000 + 1;
    if (span > MAX_RANGE_DAYS) throw new HttpError(400, 'RANGE_TOO_LONG', `O período pode ter no máximo ${MAX_RANGE_DAYS} dias.`);
    custom = { from: q.from, to: q.to };
  }
  return { ...reportRange(q.period, q.date ?? today, custom), custom };
}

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
  const query = reportQuery.parse(req.query);
  const today = localDate(new Date(), user.tz);
  const { custom } = resolveRange(query, today); // valida o período livre
  const key = `report:${today}:${query.period}:${query.date ?? 'now'}:${custom ? `${custom.from}_${custom.to}` : ''}`;
  res.json(await cached(user.id, key, 120, () => getReport(user, query.period, query.date, custom)));
});

/** Visão geral do período: hábitos, horários, sono, água, afazeres e missões, com comparação ao período anterior. */
insightsRouter.get('/reports/overview', async (req, res) => {
  const user = userOf(req);
  const today = localDate(new Date(), user.tz);
  const { from, to } = resolveRange(reportQuery.parse(req.query), today);
  res.json(await getOverview(user, from, to));
});

/** Placar fixo de hoje, da semana e do mês. */
insightsRouter.get('/reports/scorecard', async (req, res) => {
  res.json(await getScorecard(userOf(req)));
});

insightsRouter.get('/achievements', async (req, res) => {
  const { all } = await syncAchievements(userOf(req));
  res.json({ achievements: all });
});
