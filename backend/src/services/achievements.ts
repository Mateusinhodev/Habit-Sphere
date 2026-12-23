import { medStats } from './meds';
import { screenStats } from './screen';
import { localDate } from '../domain/dates';
import { XP_VALUES } from '../domain/game';
import { exec, q } from '../db';
import type { AuthUser } from '../middleware/auth';
import { AchievementProgress, AchievementStats, evaluateAchievements } from '../domain/achievements';
import { addDays } from '../domain/dates';
import { describeNight, goalMinutes } from '../domain/sleep';
import { loadUserStats, toAchievementStats } from './stats';

/** XP que as missões rendem, o mesmo do nível do usuário: 100 por principal, 30 por secundária. */
const XP = { main: XP_VALUES.mission_main, side: XP_VALUES.mission_side };

/** Maior sequência de dias consecutivos (strings AAAA-MM-DD). */
export function longestRun(days: string[]): number {
  const set = new Set(days);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // só começa a contar no início de cada sequência
    let n = 1;
    while (set.has(addDays(d, n))) n += 1;
    best = Math.max(best, n);
  }
  return best;
}

/** Estatísticas que dependem de água, sono, afazeres e missões. */
async function loadExtraStats(user: AuthUser): Promise<Omit<AchievementStats, keyof ReturnType<typeof toAchievementStats>>> {
  const [settings, water, sleep, todos, goals] = await Promise.all([
    q<{ bed_time: string; wake_time: string; water_goal_ml: number }>('SELECT bed_time, wake_time, water_goal_ml FROM user_settings WHERE user_id=?', [user.id]),
    q<{ day: string; ml: number }>('SELECT day, SUM(ml) AS ml FROM water_logs WHERE user_id=? GROUP BY day', [user.id]),
    q<{ id: number; day: string; slept_at: Date; woke_at: Date }>('SELECT id, day, slept_at, woke_at FROM sleep_logs WHERE user_id=?', [user.id]),
    q<{ due_day: string | null; done_day: string }>('SELECT due_day, done_day FROM todo_items WHERE user_id=? AND done_at IS NOT NULL AND done_day IS NOT NULL', [user.id]),
    q<{ area_id: number; kind: 'main' | 'side'; done: number }>('SELECT area_id, kind, (done_at IS NOT NULL) AS done FROM goals WHERE user_id=?', [user.id]),
  ]);
  const cfg = settings[0] ?? { bed_time: '23:00', wake_time: '07:00', water_goal_ml: 2000 };
  const goalMl = cfg.water_goal_ml;
  const waterDays = water.filter((w) => Number(w.ml) >= goalMl).map((w) => w.day);
  const goal = { bedTime: cfg.bed_time, wakeTime: cfg.wake_time, minutes: goalMinutes(cfg.bed_time, cfg.wake_time) };
  const nights = sleep.map((r) => describeNight({ id: r.id, day: r.day, sleptAt: r.slept_at, wokeAt: r.woke_at }, goal, user.tz));
  const sleepGoal = nights.filter((n) => n.metGoal).map((n) => n.day);
  const perDay = new Map<string, number>();
  for (const t of todos) perDay.set(t.done_day, (perDay.get(t.done_day) ?? 0) + 1);
  const mainDone = goals.filter((g) => g.kind === 'main' && g.done).length;
  const missionsDone = goals.filter((g) => g.done).length;
  const xp = mainDone * XP.main + (missionsDone - mainDone) * XP.side;
  const byArea = new Map<number, { total: number; done: number }>();
  for (const g of goals) {
    const a = byArea.get(g.area_id) ?? { total: 0, done: 0 };
    a.total += 1;
    a.done += g.done ? 1 : 0;
    byArea.set(g.area_id, a);
  }
  return {
    waterGoalDays: waterDays.length,
    waterBestStreak: longestRun(waterDays),
    waterTotalMl: water.reduce((t, w) => t + Number(w.ml), 0),
    sleepNights: nights.length,
    sleepGoalNights: sleepGoal.length,
    sleepBestStreak: longestRun(sleepGoal),
    todosDone: todos.length,
    todosOnTime: todos.filter((t) => !t.due_day || t.done_day <= t.due_day).length,
    maxTodosInDay: Math.max(0, ...perDay.values()),
    missionsDone,
    mainDone,
    missionXp: xp,
    areasCompleted: [...byArea.values()].filter((a) => a.total >= 3 && a.done === a.total).length,
    ...(await medStats(user)),
    ...(await screenStatsFor(user)),
  };
}

export interface AchievementView extends AchievementProgress {
  unlockedAt: string | null;
}

/** Calcula o progresso, grava conquistas novas e devolve as recém-desbloqueadas. */
export async function syncAchievements(
  user: AuthUser,
): Promise<{ all: AchievementView[]; newlyUnlocked: AchievementView[] }> {
  const stats = await loadUserStats(user);
  const progress = evaluateAchievements({ ...toAchievementStats(stats), ...(await loadExtraStats(user)) });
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

async function screenStatsFor(user: AuthUser) {
  const { screenLogDays, screenUnderDays, screenUnderBest } = await screenStats(user.id, localDate(new Date(), user.tz));
  return { screenLogDays, screenUnderDays, screenUnderBest };
}
