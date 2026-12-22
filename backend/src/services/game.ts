import { screenStats } from './screen';
import { exec, q } from '../db';
import { addDays, eachDay, localDate, weekday } from '../domain/dates';
import { describeNight, goalMinutes } from '../domain/sleep';
import { HOBBY_MIN_SECONDS, KIND_HINTS, KIND_LABELS, levelInfo, TODO_XP_PER_DAY, XP_VALUES, XpKind } from '../domain/game';
import type { AuthUser } from '../middleware/auth';
import { AchievementView, syncAchievements } from './achievements';
import { loadUserStats } from './stats';

export interface XpCandidate {
  kind: XpKind;
  ref: string;
  xp: number;
  day: string;
}

export const DEFAULT_REWARDS: { name: string; icon: string; cost: number }[] = [
  { name: 'Coca-Cola gelada', icon: 'soda', cost: 150 },
  { name: 'Sobremesa', icon: 'icecream', cost: 200 },
  { name: '1h de videogame', icon: 'game', cost: 300 },
  { name: 'X-tudo', icon: 'sandwich', cost: 500 },
  { name: 'Sessão de filme', icon: 'movie', cost: 600 },
  { name: 'Pizza', icon: 'pizza', cost: 700 },
  { name: 'Rolê com os amigos', icon: 'party', cost: 900 },
  { name: 'Dia de folga', icon: 'palmtree', cost: 2000 },
];

export async function createDefaultRewards(userId: number): Promise<void> {
  await exec('INSERT INTO rewards (user_id, name, icon, cost) VALUES ?', [DEFAULT_REWARDS.map((r) => [userId, r.name, r.icon, r.cost])]);
}

/** Tudo o que, no estado atual dos dados, já rendeu XP. Cada item é identificado por (kind, ref) e só é pago uma vez. */
async function collectCandidates(user: AuthUser): Promise<XpCandidate[]> {
  const stats = await loadUserStats(user);
  const out: XpCandidate[] = [];

  // hábitos concluídos e dias perfeitos
  const days = new Set<string>();
  for (const [habitId, set] of stats.completedSets) {
    for (const day of set) {
      out.push({ kind: 'habit_day', ref: `${habitId}:${day}`, xp: XP_VALUES.habit_day, day });
      days.add(day);
    }
  }
  if (stats.habits.length) {
    const first = stats.habits.reduce((m, h) => (h.habit.createdDay < m ? h.habit.createdDay : m), stats.today);
    for (const day of eachDay(first, stats.today)) {
      const due = stats.habits.filter((h) => day >= h.habit.createdDay && h.habit.weekdays.includes(weekday(day)));
      if (due.length > 0 && due.every((h) => stats.completedSets.get(h.habit.id)?.has(day))) out.push({ kind: 'perfect_day', ref: day, xp: XP_VALUES.perfect_day, day });
    }
  }
  for (const [activityId, rows] of stats.activityDays) {
    for (const r of rows) if (r.seconds >= HOBBY_MIN_SECONDS) out.push({ kind: 'hobby_day', ref: `${activityId}:${r.day}`, xp: XP_VALUES.hobby_day, day: r.day });
  }

  const [settings, water, sleep, todos, goals, unlocked] = await Promise.all([
    q<{ bed_time: string; wake_time: string; water_goal_ml: number }>('SELECT bed_time, wake_time, water_goal_ml FROM user_settings WHERE user_id=?', [user.id]),
    q<{ day: string; ml: number }>('SELECT day, SUM(ml) AS ml FROM water_logs WHERE user_id=? GROUP BY day', [user.id]),
    q<{ id: number; day: string; slept_at: Date; woke_at: Date }>('SELECT id, day, slept_at, woke_at FROM sleep_logs WHERE user_id=?', [user.id]),
    q<{ id: number; due_day: string | null; done_day: string }>('SELECT id, due_day, done_day FROM todo_items WHERE user_id=? AND done_at IS NOT NULL AND done_day IS NOT NULL ORDER BY id', [user.id]),
    q<{ id: number; kind: 'main' | 'side'; done_at: Date }>('SELECT id, kind, done_at FROM goals WHERE user_id=? AND done_at IS NOT NULL', [user.id]),
    q<{ code: string; unlocked_at: Date }>('SELECT code, unlocked_at FROM user_achievements WHERE user_id=?', [user.id]),
  ]);
  const cfg = settings[0] ?? { bed_time: '23:00', wake_time: '07:00', water_goal_ml: 2000 };
  for (const w of water) if (Number(w.ml) >= cfg.water_goal_ml) out.push({ kind: 'water_day', ref: w.day, xp: XP_VALUES.water_day, day: w.day });
  const goal = { bedTime: cfg.bed_time, wakeTime: cfg.wake_time, minutes: goalMinutes(cfg.bed_time, cfg.wake_time) };
  for (const r of sleep) {
    const n = describeNight({ id: r.id, day: r.day, sleptAt: r.slept_at, wokeAt: r.woke_at }, goal, user.tz);
    if (n.metGoal) out.push({ kind: 'sleep_night', ref: n.day, xp: XP_VALUES.sleep_night, day: n.day });
  }
  const perDay = new Map<string, number>();
  for (const t of todos) {
    const n = (perDay.get(t.done_day) ?? 0) + 1;
    perDay.set(t.done_day, n);
    if (n > TODO_XP_PER_DAY) continue;
    const late = t.due_day !== null && t.done_day > t.due_day;
    out.push({ kind: 'todo', ref: String(t.id), xp: late ? XP_VALUES.todo / 2 : XP_VALUES.todo, day: t.done_day });
  }
  for (const g of goals) {
    const kind = g.kind === 'main' ? 'mission_main' : 'mission_side';
    out.push({ kind, ref: String(g.id), xp: XP_VALUES[kind], day: localDate(g.done_at, user.tz) });
  }
  const doses = await q<{ id: number; day: string }>("SELECT id, day FROM med_doses WHERE user_id=? AND status='taken'", [user.id]);
  for (const d of doses) out.push({ kind: 'dose', ref: String(d.id), xp: XP_VALUES.dose, day: String(d.day).slice(0, 10) });
  for (const l of (await screenStats(user.id, localDate(new Date(), user.tz))).logs) if (l.under) out.push({ kind: 'screen_day', ref: l.day, xp: XP_VALUES.screen_day, day: l.day });
  for (const a of unlocked) out.push({ kind: 'achievement', ref: a.code, xp: XP_VALUES.achievement, day: localDate(a.unlocked_at, user.tz) });
  return out;
}

export interface GameGain {
  /** conquistas desbloqueadas nesta chamada */
  newAchievements: AchievementView[];
  xp: number;
  level: number;
  title: string;
  leveledUp: boolean;
}

const totalXp = async (userId: number) => Number((await q<{ s: number | null }>('SELECT COALESCE(SUM(xp),0) AS s FROM xp_events WHERE user_id=?', [userId]))[0].s);

/** Confere conquistas e paga o XP de tudo que ainda não foi pago. Nunca tira XP já ganho. */
export async function syncGame(user: AuthUser): Promise<GameGain> {
  const { newlyUnlocked } = await syncAchievements(user); // novas conquistas viram XP logo abaixo
  const before = await totalXp(user.id);
  const known = new Set((await q<{ kind: string; ref: string }>('SELECT kind, ref FROM xp_events WHERE user_id=?', [user.id])).map((r) => `${r.kind}|${r.ref}`));
  const fresh = (await collectCandidates(user)).filter((c) => !known.has(`${c.kind}|${c.ref}`));
  for (let i = 0; i < fresh.length; i += 500) {
    await exec('INSERT IGNORE INTO xp_events (user_id, kind, ref, xp, day) VALUES ?', [fresh.slice(i, i + 500).map((c) => [user.id, c.kind, c.ref, c.xp, c.day])]);
  }
  const after = await totalXp(user.id);
  const lv = levelInfo(after);
  return { newAchievements: newlyUnlocked, xp: after - before, level: lv.level, title: lv.title, leveledUp: lv.level > levelInfo(before).level };
}

export async function getBalance(userId: number): Promise<{ earned: number; spent: number; coins: number }> {
  const earned = await totalXp(userId);
  const spent = Number((await q<{ s: number | null }>('SELECT COALESCE(SUM(cost),0) AS s FROM reward_redemptions WHERE user_id=?', [userId]))[0].s);
  return { earned, spent, coins: earned - spent };
}

export async function getProfile(user: AuthUser) {
  const bal = await getBalance(user.id);
  const today = localDate(new Date(), user.tz);
  const [byKind, byDay, recent] = await Promise.all([
    q<{ kind: XpKind; xp: number; n: number }>('SELECT kind, SUM(xp) AS xp, COUNT(*) AS n FROM xp_events WHERE user_id=? GROUP BY kind', [user.id]),
    q<{ day: string; xp: number }>('SELECT day, SUM(xp) AS xp FROM xp_events WHERE user_id=? AND day >= ? GROUP BY day ORDER BY day', [user.id, addDays(today, -13)]),
    q<{ day: string; kind: XpKind; xp: number; n: number }>('SELECT day, kind, SUM(xp) AS xp, COUNT(*) AS n FROM xp_events WHERE user_id=? GROUP BY day, kind ORDER BY day DESC, MAX(id) DESC LIMIT 10', [user.id]),
  ]);
  const dayXp = new Map(byDay.map((d) => [d.day, Number(d.xp)]));
  const last14 = eachDay(addDays(today, -13), today).map((day) => ({ day, xp: dayXp.get(day) ?? 0 }));
  return {
    ...levelInfo(bal.earned),
    coins: bal.coins,
    spent: bal.spent,
    today: dayXp.get(today) ?? 0,
    week: last14.slice(-7).reduce((s, d) => s + d.xp, 0),
    last14,
    byKind: byKind
      .map((k) => ({ kind: k.kind, label: KIND_LABELS[k.kind] ?? k.kind, xp: Number(k.xp), count: Number(k.n) }))
      .sort((a, b) => b.xp - a.xp),
    rules: (Object.keys(XP_VALUES) as XpKind[]).map((kind) => ({ kind, label: KIND_LABELS[kind], hint: KIND_HINTS[kind], xp: XP_VALUES[kind] })),
    recent: recent.map((r) => ({ day: r.day, kind: r.kind, label: KIND_LABELS[r.kind] ?? r.kind, xp: Number(r.xp), count: Number(r.n) })),
  };
}
