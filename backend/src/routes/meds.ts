import { Router } from 'express';
import { z } from 'zod';
import { exec, q } from '../db';
import { addDays, localDate, weekday } from '../domain/dates';
import { HHMM } from '../domain/sleep';
import { slotsOn, perfectStreak } from '../domain/meds';
import { colorSchema, iconSchema } from '../services/areas';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { adherence, buildDay, loadMeds, medView } from '../services/meds';
import { idOf } from './habits';

/** Medicamentos e vitaminas: cadastro, doses do dia, histórico de adesão. */
export const medsRouter = Router();

export const MAX_MEDS = 20;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use o formato AAAA-MM-DD').refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'data inválida');

const medBody = z
  .object({
    name: z.string().trim().min(1, 'informe o nome').max(80),
    kind: z.enum(['medicine', 'vitamin', 'supplement']).default('medicine'),
    dose: z.string().trim().max(60).nullish().transform((v) => v || null),
    times: z
      .array(z.string().regex(HHMM, 'horário inválido'))
      .min(1, 'informe pelo menos um horário')
      .max(8, 'no máximo 8 vezes ao dia')
      .transform((t) => [...new Set(t)].sort()),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1, 'escolha pelo menos um dia').transform((d) => [...new Set(d)].sort((a, b) => a - b)),
    startDay: day.optional(),
    endDay: day.nullish().transform((v) => v ?? null),
    stock: z.number().int().min(0).max(9999).nullish().transform((v) => v ?? null),
    notes: z.string().trim().max(200).nullish().transform((v) => v || null),
    icon: iconSchema.default('pill'),
    color: colorSchema.default('violet'),
  })
  .refine((b) => !b.endDay || !b.startDay || b.endDay >= b.startDay, { message: 'o fim do tratamento precisa ser depois do início', path: ['endDay'] });

medsRouter.get('/', async (req, res) => {
  const user = userOf(req);
  const today = localDate(new Date(), user.tz);
  res.json({ today, max: MAX_MEDS, meds: (await loadMeds(user.id)).map((m) => medView(m, today)) });
});

medsRouter.post('/', async (req, res) => {
  const user = userOf(req);
  const body = medBody.parse(req.body);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) AS n FROM meds WHERE user_id=?', [user.id]);
  if (Number(n) >= MAX_MEDS) throw new HttpError(409, 'MED_LIMIT', `Você pode cadastrar no máximo ${MAX_MEDS} medicamentos ou vitaminas.`);
  const start = body.startDay ?? localDate(new Date(), user.tz);
  const r = await exec(
    'INSERT INTO meds (user_id, name, kind, dose, times, weekdays, start_day, end_day, stock, notes, icon, color) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    [user.id, body.name, body.kind, body.dose, JSON.stringify(body.times), JSON.stringify(body.weekdays), start, body.endDay, body.stock, body.notes, body.icon, body.color],
  );
  res.status(201).json({ id: r.insertId });
});

medsRouter.patch('/:id', async (req, res) => {
  const user = userOf(req);
  const body = medBody.parse(req.body);
  const id = idOf(req);
  const [cur] = await q<{ start_day: string }>('SELECT start_day FROM meds WHERE id=? AND user_id=?', [id, user.id]);
  if (!cur) throw new HttpError(404, 'NOT_FOUND', 'Medicamento não encontrado.');
  const start = body.startDay ?? String(cur.start_day).slice(0, 10);
  if (body.endDay && body.endDay < start) throw new HttpError(400, 'VALIDATION', 'O fim do tratamento precisa ser depois do início.');
  await exec(
    'UPDATE meds SET name=?, kind=?, dose=?, times=?, weekdays=?, start_day=?, end_day=?, stock=?, notes=?, icon=?, color=? WHERE id=? AND user_id=?',
    [body.name, body.kind, body.dose, JSON.stringify(body.times), JSON.stringify(body.weekdays), start, body.endDay, body.stock, body.notes, body.icon, body.color, id, user.id],
  );
  res.json({ ok: true });
});

medsRouter.delete('/:id', async (req, res) => {
  const r = await exec('DELETE FROM meds WHERE id=? AND user_id=?', [idOf(req), userOf(req).id]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Medicamento não encontrado.');
  res.status(204).end();
});

/** Doses de um dia (padrão: hoje). */
medsRouter.get('/today', async (req, res) => {
  const user = userOf(req);
  const today = localDate(new Date(), user.tz);
  const date = z.object({ date: day.optional() }).parse(req.query).date ?? today;
  if (date > today) throw new HttpError(400, 'FUTURE_DAY', 'Escolha hoje ou um dia que já passou.');
  res.json(await buildDay(user, date));
});

const doseBody = z.object({ day: day.optional(), slot: z.number().int().min(0).max(7), status: z.enum(['taken', 'skipped']) });

/** Marca uma dose como tomada ou pulada (pode corrigir depois). */
medsRouter.post('/:id/doses', async (req, res) => {
  const user = userOf(req);
  const body = doseBody.parse(req.body);
  const today = localDate(new Date(), user.tz);
  const date = body.day ?? today;
  const [m] = (await loadMeds(user.id)).filter((x) => x.id === idOf(req));
  if (!m) throw new HttpError(404, 'NOT_FOUND', 'Medicamento não encontrado.');
  if (date > today) throw new HttpError(400, 'FUTURE_DAY', 'Não dá para registrar uma dose de um dia que ainda não chegou.');
  const slots = slotsOn(m, date);
  if (body.slot >= slots.length) throw new HttpError(400, 'NO_SLOT', 'Esse horário não está previsto para este dia.');
  const [prev] = await q<{ status: 'taken' | 'skipped' }>('SELECT status FROM med_doses WHERE med_id=? AND day=? AND slot=?', [m.id, date, body.slot]);
  await exec(
    `INSERT INTO med_doses (user_id, med_id, day, slot, time, status, taken_at) VALUES (?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE status=VALUES(status), time=VALUES(time), taken_at=VALUES(taken_at)`,
    [user.id, m.id, date, body.slot, slots[body.slot], body.status, body.status === 'taken' ? new Date() : null],
  );
  await adjustStock(m.id, m.stock, prev?.status, body.status);
  res.status(201).json(await buildDay(user, date));
});

/** Desfaz o registro de uma dose. */
medsRouter.delete('/:id/doses', async (req, res) => {
  const user = userOf(req);
  const qs = z.object({ day: day.optional(), slot: z.coerce.number().int().min(0).max(7) }).parse(req.query);
  const date = qs.day ?? localDate(new Date(), user.tz);
  const [m] = (await loadMeds(user.id)).filter((x) => x.id === idOf(req));
  if (!m) throw new HttpError(404, 'NOT_FOUND', 'Medicamento não encontrado.');
  const [prev] = await q<{ status: 'taken' | 'skipped' }>('SELECT status FROM med_doses WHERE med_id=? AND day=? AND slot=?', [m.id, date, qs.slot]);
  if (!prev) throw new HttpError(404, 'NOT_FOUND', 'Essa dose não tem registro.');
  await exec('DELETE FROM med_doses WHERE med_id=? AND day=? AND slot=?', [m.id, date, qs.slot]);
  await adjustStock(m.id, m.stock, prev.status, undefined);
  res.json(await buildDay(user, date));
});

/** Estoque: cada dose tomada gasta 1 unidade; desfazer devolve. */
async function adjustStock(medId: number, stock: number | null, before: 'taken' | 'skipped' | undefined, after: 'taken' | 'skipped' | undefined) {
  if (stock === null) return;
  if (before !== 'taken' && after === 'taken') await exec('UPDATE meds SET stock = GREATEST(stock - 1, 0) WHERE id=?', [medId]);
  if (before === 'taken' && after !== 'taken') await exec('UPDATE meds SET stock = stock + 1 WHERE id=?', [medId]);
}

/** Adesão dos últimos N dias: por dia e por medicamento. */
medsRouter.get('/history', async (req, res) => {
  const user = userOf(req);
  const { days } = z.object({ days: z.coerce.number().int().min(7).max(180).default(30) }).parse(req.query);
  const today = localDate(new Date(), user.tz);
  const data = await adherence(user, addDays(today, -(days - 1)), today);
  res.json({ ...data, streak: perfectStreak(data.days, today), weekday: weekday(today) });
});
