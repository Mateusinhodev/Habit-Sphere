import { exec, q } from '../db';
import { addDays, eachDay, localDate } from '../domain/dates';
import type { AuthUser } from '../middleware/auth';

export interface ScreenApp { name: string; minutes: number }
export interface ScreenLog { day: string; minutes: number; pickups: number | null; apps: ScreenApp[]; goalMin: number; under: boolean }

interface Row { day: string; minutes: number; pickups: number | null; apps: ScreenApp[] | string | null; goal_min: number }

export const view = (r: Row): ScreenLog => ({
  day: String(r.day).slice(0, 10),
  minutes: r.minutes,
  pickups: r.pickups,
  apps: r.apps ? (typeof r.apps === 'string' ? (JSON.parse(r.apps) as ScreenApp[]) : r.apps) : [],
  goalMin: r.goal_min,
  under: r.minutes <= r.goal_min,
});

export async function getGoal(userId: number): Promise<number> {
  await exec('INSERT IGNORE INTO user_settings (user_id) VALUES (?)', [userId]);
  return (await q<{ g: number }>('SELECT screen_goal_min AS g FROM user_settings WHERE user_id=?', [userId]))[0].g;
}

export async function loadLogs(userId: number, from: string, to: string): Promise<ScreenLog[]> {
  const rows = await q<Row>('SELECT day, minutes, pickups, apps, goal_min FROM screen_logs WHERE user_id=? AND day BETWEEN ? AND ? ORDER BY day', [userId, from, to]);
  return rows.map(view);
}

/** Maior e atual sequência de dias seguidos dentro da meta. Um "hoje" ainda sem registro não quebra a sequência atual. */
export function underStreaks(logs: ScreenLog[], today: string): { best: number; current: number } {
  const ok = new Set(logs.filter((l) => l.under).map((l) => l.day));
  let best = 0;
  for (const d of ok) {
    if (ok.has(addDays(d, -1))) continue;
    let n = 1;
    while (ok.has(addDays(d, n))) n += 1;
    best = Math.max(best, n);
  }
  let cursor = ok.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (ok.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { best, current };
}

export async function getScreen(user: AuthUser, days: number) {
  const today = localDate(new Date(), user.tz);
  const from = addDays(today, -(days - 1));
  const [goal, logs] = await Promise.all([getGoal(user.id), loadLogs(user.id, from, today)]);
  const avg = (list: ScreenLog[]) => (list.length ? Math.round(list.reduce((t, l) => t + l.minutes, 0) / list.length) : null);
  const last7 = logs.filter((l) => l.day > addDays(today, -7));
  const apps = new Map<string, number>();
  for (const l of last7) for (const a of l.apps) apps.set(a.name, (apps.get(a.name) ?? 0) + a.minutes);
  const sorted = [...logs].sort((a, b) => a.minutes - b.minutes);
  const all = await loadLogs(user.id, addDays(today, -400), today);
  return {
    today,
    goalMinutes: goal,
    from,
    to: today,
    days: eachDay(from, today),
    logs,
    summary: {
      logged: logs.length,
      avg7: avg(last7),
      avgPeriod: avg(logs),
      underDays: logs.filter((l) => l.under).length,
      underRate: logs.length ? logs.filter((l) => l.under).length / logs.length : null,
      best: sorted[0] ? { day: sorted[0].day, minutes: sorted[0].minutes } : null,
      worst: sorted.length ? { day: sorted[sorted.length - 1].day, minutes: sorted[sorted.length - 1].minutes } : null,
      streak: underStreaks(all, today),
      topApps: [...apps].map(([name, minutes]) => ({ name, minutes })).sort((a, b) => b.minutes - a.minutes).slice(0, 5),
    },
  };
}

/** Para conquistas e XP: todos os registros. */
export async function screenStats(userId: number, today: string) {
  const logs = await loadLogs(userId, '2000-01-01', today);
  const streaks = underStreaks(logs, today);
  return { screenLogDays: logs.length, screenUnderDays: logs.filter((l) => l.under).length, screenUnderBest: streaks.best, logs };
}
