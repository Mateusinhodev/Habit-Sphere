import type { Redemption, Reward } from '../api/types';

/** Quanto do custo já está pago pelas moedas (0 a 1) e quantas moedas faltam. */
export function affordability(coins: number, cost: number) {
  return { ratio: cost <= 0 ? 1 : Math.max(0, Math.min(1, coins / cost)), missing: Math.max(0, cost - coins), canBuy: coins >= cost };
}

/** Recompensas que já dá para trocar primeiro (da mais cara para a mais barata); depois as mais próximas de alcançar. */
export function sortShop(rewards: Reward[], coins: number): Reward[] {
  const can = rewards.filter((r) => r.cost <= coins).sort((a, b) => b.cost - a.cost);
  const later = rewards.filter((r) => r.cost > coins).sort((a, b) => a.cost - b.cost);
  return [...can, ...later];
}

/** Próxima recompensa a alcançar (a mais barata que ainda não dá para trocar). */
export function nextReward(rewards: Reward[], coins: number): Reward | null {
  return rewards.filter((r) => r.cost > coins).sort((a, b) => a.cost - b.cost)[0] ?? null;
}

export const splitRedemptions = (list: Redemption[]) => ({
  ready: list.filter((r) => !r.usedAt),
  used: list.filter((r) => r.usedAt),
});

/** "+1.250 XP" */
export const xpLabel = (n: number) => `${n.toLocaleString('pt-BR')} XP`;
