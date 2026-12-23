import { q } from '../db';
import type { AuthUser } from '../middleware/auth';
import { addDays, eachDay, localDate, startOfWeek, weekday } from '../domain/dates';
import { computeOverallStreak, computeStreaks, Streaks } from '../domain/streak';
import { growth } from '../domain/growth';
import type { AchievementStats } from '../domain/achievements';
import { AreaStats, buildAreaStats } from './areaStats';

export interface Area {
  id: number;
  name: string;
  color: string;
  icon: string;
}

export interface Habit {
  id: number;
  areaId: number;
  areaName: string;
  name: string;
  /** cor herdada da área */
  color: string;
  icon: string;
  minMinutes: number;
  weekdays: number[];
  /** horários do dia ('HH:MM', ordenados); vazio = sem horário. Quantidade = vezes ao dia. */
  times: string[];
  /** "depois de...": o hábito ou momento em que este hábito se encaixa */
  createdAt: string;
  createdDay: string;
}

export interface Activity {
  id: number;
  areaId: number;
  areaName: string;
  name: string;
  color: string;
  icon: string;
}

export interface ActivityDay {
  activityId: number;
  day: string;
  seconds: number;
  timerSeconds: number;
}

export interface DayRow {
  habitId: number;
  day: string;
  seconds: number;
  timerSeconds: number;
  goalSeconds: number;
  completed: boolean;
}

export interface HabitStats {
  habit: Habit;
  streak: number;
  bestStreak: number;
  daysCompleted: number;
  totalSeconds: number;
  timerSeconds: number;
  timerCompletedDays: number;
  todaySeconds: number;
  lastCompletedDay: string | null;
  /** dias agendados perdidos desde a última conclusão */
  missedDays: number;
  frequency: number;
  score: number;
  size: number;
  trend: 'growing' | 'steady' | 'shrinking';
}

export interface UserStats {
  today: string;
  habits: HabitStats[];
  daysByHabit: Map<number, DayRow[]>;
  completedSets: Map<number, Set<string>>;
  /** habitId -> areaId, inclusive hábitos arquivados */
  habitArea: Map<number, number>;
  activities: Activity[];
  activityDays: Map<number, ActivityDay[]>;
  areas: AreaStats[];
  overall: Streaks;
}

interface HabitSqlRow {
  id: number;
  name: string;
  area_id: number;
  area_name: string;
  color: string;
  icon: string;
  min_minutes: number;
  weekdays: number[] | string;
  times: string[] | string | null;
  created_at: Date;
}

export function toHabit(r: HabitSqlRow, tz: string): Habit {
  const weekdays = typeof r.weekdays === 'string' ? (JSON.parse(r.weekdays) as number[]) : r.weekdays;
  return {
    id: r.id,
    areaId: r.area_id,
    areaName: r.area_name,
    name: r.name,
    color: r.color,
    icon: r.icon,
    minMinutes: r.min_minutes,
    weekdays,
    times: typeof r.times === 'string' ? (JSON.parse(r.times) as string[]) : (r.times ?? []),
    createdAt: new Date(r.created_at).toISOString(),
    createdDay: localDate(new Date(r.created_at), tz),
  };
}

export async function loadHabits(user: AuthUser): Promise<Habit[]> {
  const rows = await q<HabitSqlRow>(
    `SELECT h.id, h.name, h.area_id, a.name AS area_name, a.color, h.icon, h.min_minutes, h.weekdays, h.times, h.created_at
       FROM habits h JOIN areas a ON a.id = h.area_id
      WHERE h.user_id=? AND h.archived_at IS NULL ORDER BY h.id`,
    [user.id],
  );
  return rows.map((r) => toHabit(r, user.tz));
}

export async function loadAreaList(userId: number): Promise<Area[]> {
  return q<Area>('SELECT id, name, color, icon FROM areas WHERE user_id=? ORDER BY id', [userId]);
}

export async function loadActivities(userId: number): Promise<Activity[]> {
  const rows = await q<any>(
    `SELECT x.id, x.area_id, a.name AS area_name, a.color, x.name, x.icon
       FROM activities x JOIN areas a ON a.id = x.area_id WHERE x.user_id=? ORDER BY x.id`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id, areaId: r.area_id, areaName: r.area_name, name: r.name, color: r.color, icon: r.icon }));
}

export async function loadActivityDays(userId: number): Promise<Map<number, ActivityDay[]>> {
  const rows = await q<any>(
    'SELECT activity_id, day, seconds, timer_seconds FROM activity_days WHERE user_id=? ORDER BY day',
    [userId],
  );
  const map = new Map<number, ActivityDay[]>();
  for (const r of rows) {
    const list = map.get(r.activity_id) ?? [];
    list.push({ activityId: r.activity_id, day: r.day, seconds: r.seconds, timerSeconds: r.timer_seconds });
    map.set(r.activity_id, list);
  }
  return map;
}

export async function loadDays(userId: number): Promise<Map<number, DayRow[]>> {
  const rows = await q<any>(
    'SELECT habit_id,day,seconds,timer_seconds,goal_seconds,completed FROM habit_days WHERE user_id=? ORDER BY day',
    [userId],
  );
  const map = new Map<number, DayRow[]>();
  for (const r of rows) {
    const list = map.get(r.habit_id) ?? [];
    list.push({
      habitId: r.habit_id,
      day: r.day,
      seconds: r.seconds,
      timerSeconds: r.timer_seconds,
      goalSeconds: r.goal_seconds,
      completed: !!r.completed,
    });
    map.set(r.habit_id, list);
  }
  return map;
}

export function buildHabitStats(habit: Habit, rows: DayRow[], today: string): HabitStats {
  const completedDays = rows.filter((r) => r.completed);
  const completed = new Set(completedDays.map((r) => r.day));
  const start = completedDays.length && completedDays[0].day < habit.createdDay ? completedDays[0].day : habit.createdDay;
  const { current, best } = computeStreaks(completed, habit.weekdays, start, today);

  const totalSeconds = rows.reduce((s, r) => s + r.seconds, 0);
  const timerSeconds = rows.reduce((s, r) => s + r.timerSeconds, 0);
  const last = completedDays.length ? completedDays[completedDays.length - 1].day : null;
  // só dias agendados contam: um hábito de dias úteis não encolhe no fim de semana
  let missedDays = 0;
  for (let d = addDays(last ?? addDays(habit.createdDay, -1), 1); d < today; d = addDays(d, 1)) {
    if (habit.weekdays.includes(weekday(d))) missedDays += 1;
  }

  // frequência: últimas 4 semanas, hoje só conta se já foi concluído
  const windowStart = addDays(today, -27) > habit.createdDay ? addDays(today, -27) : habit.createdDay;
  let scheduled = 0;
  let done = 0;
  if (windowStart <= today) {
    for (const d of eachDay(windowStart, today)) {
      if (!habit.weekdays.includes(weekday(d))) continue;
      if (d === today && !completed.has(d)) continue;
      scheduled += 1;
      if (completed.has(d)) done += 1;
    }
  }
  const frequency = scheduled ? done / scheduled : 0.5;
  const timerShare = totalSeconds ? timerSeconds / totalSeconds : 0;

  const g = growth({
    daysCompleted: completedDays.length,
    streak: current,
    totalSeconds,
    frequency,
    timerShare,
    missedDays,
  });

  const trend: HabitStats['trend'] = g.decay < 1 ? 'shrinking' : missedDays === 0 && frequency >= 0.6 ? 'growing' : 'steady';

  return {
    habit,
    streak: current,
    bestStreak: best,
    daysCompleted: completedDays.length,
    totalSeconds,
    timerSeconds,
    timerCompletedDays: completedDays.filter((r) => r.timerSeconds > 0).length,
    todaySeconds: rows.find((r) => r.day === today)?.seconds ?? 0,
    lastCompletedDay: last,
    missedDays,
    frequency,
    score: g.score,
    size: g.size,
    trend,
  };
}

export async function loadUserStats(user: AuthUser, now = new Date()): Promise<UserStats> {
  const today = localDate(now, user.tz);
  const [habits, daysByHabit, areaList, activities, activityDays, habitAreaRows] = await Promise.all([
    loadHabits(user),
    loadDays(user.id),
    loadAreaList(user.id),
    loadActivities(user.id),
    loadActivityDays(user.id),
    q<{ id: number; area_id: number }>('SELECT id, area_id FROM habits WHERE user_id=?', [user.id]),
  ]);
  const habitArea = new Map(habitAreaRows.map((r) => [r.id, r.area_id]));

  const completedSets = new Map<number, Set<string>>();
  for (const [habitId, rows] of daysByHabit) {
    const set = new Set<string>();
    for (const r of rows) if (r.completed) set.add(r.day);
    completedSets.set(habitId, set);
  }

  const stats = habits.map((h) => buildHabitStats(h, daysByHabit.get(h.id) ?? [], today));
  const areas = areaList.map((area) =>
    buildAreaStats({
      area,
      habits: habits.filter((h) => h.areaId === area.id),
      activities: activities.filter((a) => a.areaId === area.id),
      habitDays: [...habitArea].filter(([, areaId]) => areaId === area.id).flatMap(([id]) => daysByHabit.get(id) ?? []),
      activityDays: activities.filter((a) => a.areaId === area.id).flatMap((a) => activityDays.get(a.id) ?? []),
      today,
    }),
  );
  // sequência geral: todos os hábitos agendados do dia concluídos (atividades avulsas não contam)
  const overall = computeOverallStreak(
    habits.map((h) => ({ createdDay: h.createdDay, weekdays: h.weekdays, completed: completedSets.get(h.id) ?? new Set<string>() })),
    today,
  );

  return { today, habits: stats, daysByHabit, completedSets, habitArea, activities, activityDays, areas, overall };
}

/** Semanas (seg–dom, já encerradas) em que todos os dias agendados foram concluídos. */
export function countPerfectWeeks(stats: UserStats, lookbackWeeks = 12): number {
  const thisWeek = startOfWeek(stats.today);
  let perfect = 0;
  for (let w = 0; w <= lookbackWeeks; w++) {
    const start = addDays(thisWeek, -7 * w);
    const end = addDays(start, 6);
    if (end > stats.today) continue;
    let slots = 0;
    let done = 0;
    for (const hs of stats.habits) {
      const set = stats.completedSets.get(hs.habit.id);
      for (const d of eachDay(start, end)) {
        if (d < hs.habit.createdDay || !hs.habit.weekdays.includes(weekday(d))) continue;
        slots += 1;
        if (set?.has(d)) done += 1;
      }
    }
    if (slots > 0 && slots === done) perfect += 1;
  }
  return perfect;
}

/** Parte das estatísticas de conquistas que sai só de hábitos e hobbies (o resto vem do banco, em services/achievements). */
export function toAchievementStats(stats: UserStats): Pick<AchievementStats, 'bestStreak' | 'maxHabitSeconds' | 'perfectWeeks' | 'timerCompletedDays' | 'totalCompletedDays' | 'totalSeconds' | 'hobbySeconds' | 'maxDaySeconds' | 'activeDays' | 'overallBestStreak' | 'habitCount' | 'hobbyCount' | 'areasWithTime'> {
  let maxHabitSeconds = 0;
  let totalCompletedDays = 0;
  let timerCompletedDays = 0;
  let totalSeconds = 0;
  let hobbySeconds = 0;
  const perDay = new Map<string, number>();
  const areas = new Set<number>();
  for (const [habitId, rows] of stats.daysByHabit) {
    const sum = rows.reduce((t, r) => t + r.seconds, 0);
    maxHabitSeconds = Math.max(maxHabitSeconds, sum);
    totalSeconds += sum;
    const area = stats.habitArea.get(habitId);
    if (sum > 0 && area !== undefined) areas.add(area);
    for (const r of rows) {
      if (r.seconds > 0) perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.seconds);
      if (!r.completed) continue;
      totalCompletedDays += 1;
      if (r.timerSeconds > 0) timerCompletedDays += 1;
    }
  }
  for (const rows of stats.activityDays.values()) {
    for (const r of rows) {
      hobbySeconds += r.seconds;
      totalSeconds += r.seconds;
      if (r.seconds > 0) perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.seconds);
    }
  }
  return {
    bestStreak: Math.max(0, ...stats.habits.map((h) => h.bestStreak)),
    maxHabitSeconds,
    perfectWeeks: countPerfectWeeks(stats),
    timerCompletedDays,
    totalCompletedDays,
    totalSeconds,
    hobbySeconds,
    maxDaySeconds: Math.max(0, ...perDay.values()),
    activeDays: perDay.size,
    overallBestStreak: stats.overall.best,
    habitCount: stats.habits.length,
    hobbyCount: stats.activities.length,
    areasWithTime: areas.size,
  };
}
