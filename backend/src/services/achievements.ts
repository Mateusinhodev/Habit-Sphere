import { exec, q } from '../db';
import type { AuthUser } from '../middleware/auth';
import { AchievementProgress, evaluateAchievements } from '../domain/achievements';
import { loadUserStats, toAchievementStats } from './stats';

export interface AchievementView extends AchievementProgress {
  unlockedAt: string | null;
}

/** Calcula o progresso, grava conquistas novas e devolve as recém-desbloqueadas. */
export async function syncAchievements(
  user: AuthUser,
): Promise<{ all: AchievementView[]; newlyUnlocked: AchievementView[] }> {
  const stats = await loadUserStats(user);
  const progress = evaluateAchievements(toAchievementStats(stats));
  const existing = await q<{ code: string; unlocked_at: Date }>(
    'SELECT code, unlocked_at FROM user_achievements WHERE user_id=?',
    [user.id],
  );
  const known = new Map(existing.map((e) => [e.code, new Date(e.unlocked_at).toISOString()]));

  const now = new Date();
  const newlyUnlocked: AchievementView[] = [];
  const all: AchievementView[] = [];
  for (const p of progress) {
    let unlockedAt = known.get(p.code) ?? null;
    if (!unlockedAt && p.unlocked) {
      await exec('INSERT IGNORE INTO user_achievements (user_id, code, unlocked_at) VALUES (?,?,?)', [user.id, p.code, now]);
      unlockedAt = now.toISOString();
      newlyUnlocked.push({ ...p, unlockedAt });
    }
    // conquistas já obtidas nunca são revogadas
    all.push({ ...p, unlocked: p.unlocked || unlockedAt !== null, unlockedAt });
  }
  return { all, newlyUnlocked };
}
