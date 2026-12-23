import { Router } from 'express';
import { z } from 'zod';
import { exec, q } from '../db';
import { iconSchema } from '../services/areas';
import { HttpError } from '../errors';
import { userOf } from '../middleware/auth';
import { getBalance, getProfile, syncGame } from '../services/game';
import { idOf } from './habits';

/** Nível do jogador, XP, moedas, loja de recompensas e resgates. */
export const gameRouter = Router();

export const MAX_REWARDS = 30;

interface RewardRow { id: number; name: string; icon: string; cost: number; notes: string | null }
interface RedeemRow { id: number; reward_id: number | null; name: string; icon: string; cost: number; created_at: Date; used_at: Date | null }

const rewardView = (r: RewardRow) => ({ id: r.id, name: r.name, icon: r.icon, cost: r.cost, notes: r.notes });
const redeemView = (r: RedeemRow) => ({ id: r.id, rewardId: r.reward_id, name: r.name, icon: r.icon, cost: r.cost, createdAt: r.created_at.toISOString(), usedAt: r.used_at ? r.used_at.toISOString() : null });

const rewardBody = z.object({
  name: z.string().trim().min(1, 'informe o nome da recompensa').max(60),
  icon: iconSchema.default('gift'),
  cost: z.number().int().min(10, 'o custo mínimo é 10 moedas').max(100000),
  notes: z.string().trim().max(200).nullish().transform((v) => v || null),
});

gameRouter.get('/profile', async (req, res) => {
  const user = userOf(req);
  await syncGame(user); // a primeira visita já paga o XP de todo o histórico
  res.json(await getProfile(user));
});

gameRouter.get('/rewards', async (req, res) => {
  const user = userOf(req);
  const [rewards, redemptions, bal] = await Promise.all([
    q<RewardRow>('SELECT id, name, icon, cost, notes FROM rewards WHERE user_id=? ORDER BY cost, id', [user.id]),
    q<RedeemRow>('SELECT id, reward_id, name, icon, cost, created_at, used_at FROM reward_redemptions WHERE user_id=? ORDER BY (used_at IS NOT NULL), created_at DESC, id DESC LIMIT 60', [user.id]),
    getBalance(user.id),
  ]);
  res.json({ coins: bal.coins, max: MAX_REWARDS, rewards: rewards.map(rewardView), redemptions: redemptions.map(redeemView) });
});

gameRouter.post('/rewards', async (req, res) => {
  const user = userOf(req);
  const body = rewardBody.parse(req.body);
  const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) AS n FROM rewards WHERE user_id=?', [user.id]);
  if (Number(n) >= MAX_REWARDS) throw new HttpError(409, 'REWARD_LIMIT', `Você pode ter no máximo ${MAX_REWARDS} recompensas.`);
  const r = await exec('INSERT INTO rewards (user_id, name, icon, cost, notes) VALUES (?,?,?,?,?)', [user.id, body.name, body.icon, body.cost, body.notes]);
  res.status(201).json({ reward: rewardView({ id: r.insertId, ...body }) });
});

gameRouter.patch('/rewards/:id', async (req, res) => {
  const user = userOf(req);
  const body = rewardBody.parse(req.body);
  const r = await exec('UPDATE rewards SET name=?, icon=?, cost=?, notes=? WHERE id=? AND user_id=?', [body.name, body.icon, body.cost, body.notes, idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Recompensa não encontrada.');
  res.json({ reward: rewardView({ id: idOf(req), ...body }) });
});

gameRouter.delete('/rewards/:id', async (req, res) => {
  const r = await exec('DELETE FROM rewards WHERE id=? AND user_id=?', [idOf(req), userOf(req).id]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Recompensa não encontrada.');
  res.status(204).end();
});

/** Troca moedas por uma recompensa. A verificação do saldo e o débito acontecem num único comando. */
gameRouter.post('/rewards/:id/redeem', async (req, res) => {
  const user = userOf(req);
  await syncGame(user); // garante que o XP mais recente já virou moeda
  const [reward] = await q<RewardRow>('SELECT id, name, icon, cost, notes FROM rewards WHERE id=? AND user_id=?', [idOf(req), user.id]);
  if (!reward) throw new HttpError(404, 'NOT_FOUND', 'Recompensa não encontrada.');
  const r = await exec(
    `INSERT INTO reward_redemptions (user_id, reward_id, name, icon, cost)
     SELECT ?, ?, ?, ?, ? FROM DUAL
      WHERE (SELECT COALESCE(SUM(xp),0) FROM xp_events WHERE user_id=?) - (SELECT COALESCE(SUM(cost),0) FROM reward_redemptions WHERE user_id=?) >= ?`,
    [user.id, reward.id, reward.name, reward.icon, reward.cost, user.id, user.id, reward.cost],
  );
  if (!r.affectedRows) throw new HttpError(409, 'INSUFFICIENT_COINS', 'Moedas insuficientes para essa recompensa.');
  res.status(201).json({ id: r.insertId, coins: (await getBalance(user.id)).coins });
});

/** Marca uma recompensa resgatada como aproveitada. */
gameRouter.post('/redemptions/:id/use', async (req, res) => {
  const r = await exec('UPDATE reward_redemptions SET used_at=UTC_TIMESTAMP(3) WHERE id=? AND user_id=? AND used_at IS NULL', [idOf(req), userOf(req).id]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Resgate não encontrado ou já usado.');
  res.json({ ok: true });
});

/** Desfaz um resgate ainda não usado e devolve as moedas. */
gameRouter.delete('/redemptions/:id', async (req, res) => {
  const user = userOf(req);
  const r = await exec('DELETE FROM reward_redemptions WHERE id=? AND user_id=? AND used_at IS NULL', [idOf(req), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'NOT_FOUND', 'Resgate não encontrado ou já usado.');
  res.json({ coins: (await getBalance(user.id)).coins });
});
