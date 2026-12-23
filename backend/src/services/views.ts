import { q } from '../db';
import type { AuthUser } from '../middleware/auth';
import { addDays, eachDay, monthRange, startOfWeek, weekday } from '../domain/dates';
import { DayRow, HabitStats, loadUserStats } from './stats';

export type HabitStatus = 'done' | 'running' | 'partial' | 'pending' | 'rest';

/**
 * Um caractere por dia, para os mapas de calor dos hábitos:
 * d = concluído, m = perdido (estava agendado), o = sem agenda, p = hoje ainda pendente, f = dia futuro.
 */
function dayCodes(hs: HabitStats, completed: Set<string> | undefined, days: string[], today: string): string {
  return days
    .map((d) => {
      if (d > today) return 'f';
      if (completed?.has(d)) return 'd';
      if (d < hs.habit.createdDay || !hs.habit.weekdays.includes(weekday(d))) return 'o';
      return d === today ? 'p' : 'm';
    })
    .join('');
}

export async function getDashboard(user: AuthUser) {
  const now = new Date();
  const stats = await loadUserStats(user, now);
  const active = await q<{ habit_id: number | null; activity_id: number | null; started_at: Date }>(
    'SELECT habit_id, activity_id, started_at FROM habit_sessions WHERE user_id=? AND ended_at IS NULL LIMIT 1',
    [user.id],
  );
  const running = active[0] ?? null;
  const runningElapsed = running ? Math.max(0, Math.floor((now.getTime() - new Date(running.started_at).getTime()) / 1000)) : 0;
  const todayWeekday = weekday(stats.today);
  // vezes em que o hábito foi praticado hoje (sessões iniciadas hoje, em andamento ou com pelo menos 1 min)
  const sessionRows = await q<{ habit_id: number; n: number }>(
    'SELECT habit_id, COUNT(*) n FROM habit_sessions WHERE user_id=? AND day=? AND habit_id IS NOT NULL AND (ended_at IS NULL OR seconds>=60) GROUP BY habit_id',
    [user.id, stats.today],
  );
  const timesDoneBy = new Map(sessionRows.map((r) => [r.habit_id, Number(r.n)]));

  const habits = stats.habits.map((hs) => {
    const isRunning = running?.habit_id === hs.habit.id;
    const seconds = hs.todaySeconds + (isRunning ? runningElapsed : 0);
    const goalSeconds = hs.habit.minMinutes * 60;
    const scheduledToday = hs.habit.weekdays.includes(todayWeekday);
    let status: HabitStatus;
    if (isRunning) status = 'running';
    else if (seconds >= goalSeconds) status = 'done';
    else if (seconds > 0) status = 'partial';
    else status = scheduledToday ? 'pending' : 'rest';
    return {
      id: hs.habit.id,
      name: hs.habit.name,
      areaId: hs.habit.areaId,
      areaName: hs.habit.areaName,
      color: hs.habit.color,
      icon: hs.habit.icon,
      minMinutes: hs.habit.minMinutes,
      weekdays: hs.habit.weekdays,
      times: hs.habit.times,
      timesDone: timesDoneBy.get(hs.habit.id) ?? 0,
      scheduledToday,
      seconds,
      sessionSeconds: isRunning ? runningElapsed : 0,
      goalSeconds,
      progress: Math.min(1, seconds / goalSeconds),
      status,
      running: isRunning,
      streak: hs.streak,
      recent: dayCodes(hs, stats.completedSets.get(hs.habit.id), eachDay(addDays(stats.today, -13), stats.today), stats.today),
    };
  });

  const activities = stats.activities.map((a) => {
    const isRunning = running?.activity_id === a.id;
    const today = stats.activityDays.get(a.id)?.find((r) => r.day === stats.today)?.seconds ?? 0;
    return {
      id: a.id,
      name: a.name,
      icon: a.icon,
      areaId: a.areaId,
      areaName: a.areaName,
      color: a.color,
      seconds: today + (isRunning ? runningElapsed : 0),
      running: isRunning,
    };
  });

  const scheduled = habits.filter((h) => h.scheduledToday);
  const completed = scheduled.filter((h) => h.status === 'done').length;
  return {
    date: stats.today,
    streak: stats.overall,
    summary: {
      scheduled: scheduled.length,
      completed,
      pending: scheduled.filter((h) => h.status === 'pending').length,
      inProgress: habits.filter((h) => h.status === 'running' || h.status === 'partial').length,
      totalSeconds: habits.reduce((s, h) => s + h.seconds, 0) + activities.reduce((s, a) => s + a.seconds, 0),
      completionPercent: scheduled.length ? Math.round((completed / scheduled.length) * 100) : 0,
    },
    habits,
    activities,
    activeSession: running
      ? {
          kind: running.habit_id !== null ? 'habit' : 'activity',
          id: (running.habit_id ?? running.activity_id) as number,
          startedAt: new Date(running.started_at).toISOString(),
        }
      : null,
  };
}

export async function getUniverse(user: AuthUser) {
  const stats = await loadUserStats(user);
  // áreas vazias (sem hábitos nem atividades) não aparecem como esferas
  const areas = stats.areas.filter((a) => a.habits.length || a.activities.length);
  const totalSeconds = areas.reduce((s, a) => s + a.totalSeconds, 0);
  const habitStats = new Map(stats.habits.map((h) => [h.habit.id, h]));
  return {
    date: stats.today,
    areas: areas.map((a) => ({
      id: a.area.id,
      name: a.area.name,
      color: a.area.color,
      icon: a.area.icon,
      size: a.size,
      score: Math.round(a.score * 10) / 10,
      trend: a.trend,
      streak: a.streak,
      bestStreak: a.bestStreak,
      activeDays: a.activeDays,
      totalSeconds: a.totalSeconds,
      share: totalSeconds ? a.totalSeconds / totalSeconds : 0,
      todayProgress: a.todayProgress,
      idleDays: a.idleDays,
      habits: a.habits.map((h) => ({
        id: h.id,
        name: h.name,
        icon: h.icon,
        totalSeconds: habitStats.get(h.id)?.totalSeconds ?? 0,
        streak: habitStats.get(h.id)?.streak ?? 0,
      })),
      activities: a.activities.map((x) => ({
        id: x.id,
        name: x.name,
        icon: x.icon,
        totalSeconds: (stats.activityDays.get(x.id) ?? []).reduce((s, r) => s + r.seconds, 0),
      })),
    })),
  };
}

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export function reportRange(period: ReportPeriod, anchor: string, custom?: { from: string; to: string }): { from: string; to: string } {
  if (period === 'custom' && custom) return custom;
  if (period === 'yearly') return { from: `${anchor.slice(0, 4)}-01-01`, to: `${anchor.slice(0, 4)}-12-31` };
  if (period === 'daily') return { from: anchor, to: anchor };
  if (period === 'weekly') {
    const from = startOfWeek(anchor);
    return { from, to: addDays(from, 6) };
  }
  return monthRange(anchor);
}

export async function getReport(user: AuthUser, period: ReportPeriod, anchorDay?: string, custom?: { from: string; to: string }) {
  const stats = await loadUserStats(user);
  const anchor = anchorDay ?? stats.today;
  const { from, to } = reportRange(period, anchor, custom);
  const upTo = to < stats.today ? to : stats.today; // não conta dias futuros

  const perHabit = stats.habits.map((hs: HabitStats) => {
    const rows: DayRow[] = (stats.daysByHabit.get(hs.habit.id) ?? []).filter((r) => r.day >= from && r.day <= to);
    const startCount = from > hs.habit.createdDay ? from : hs.habit.createdDay;
    const scheduledDays =
      startCount <= upTo ? eachDay(startCount, upTo).filter((d) => hs.habit.weekdays.includes(weekday(d))).length : 0;
    const completedDays = rows.filter((r) => r.completed).length;
    return {
      id: hs.habit.id,
      name: hs.habit.name,
      color: hs.habit.color,
      icon: hs.habit.icon,
      totalSeconds: rows.reduce((s, r) => s + r.seconds, 0),
      completedDays,
      scheduledDays,
      completionRate: scheduledDays ? Math.min(1, completedDays / scheduledDays) : null,
      currentStreak: hs.streak,
      bestStreak: hs.bestStreak,
      calendar: dayCodes(hs, stats.completedSets.get(hs.habit.id), eachDay(from, to), stats.today),
    };
  });

  const secondsByDay = new Map<string, number>();
  const secondsByArea = new Map<number, number>();
  const addArea = (areaId: number | undefined, seconds: number) => {
    if (areaId !== undefined) secondsByArea.set(areaId, (secondsByArea.get(areaId) ?? 0) + seconds);
  };
  for (const [habitId, rows] of stats.daysByHabit) {
    for (const r of rows) {
      if (r.day < from || r.day > to) continue;
      secondsByDay.set(r.day, (secondsByDay.get(r.day) ?? 0) + r.seconds);
      addArea(stats.habitArea.get(habitId), r.seconds);
    }
  }
  const perActivity = stats.activities.map((a) => {
    const rows = (stats.activityDays.get(a.id) ?? []).filter((r) => r.day >= from && r.day <= to);
    const seconds = rows.reduce((sum, r) => sum + r.seconds, 0);
    for (const r of rows) secondsByDay.set(r.day, (secondsByDay.get(r.day) ?? 0) + r.seconds);
    addArea(a.areaId, seconds);
    return { id: a.id, name: a.name, icon: a.icon, areaId: a.areaId, color: a.color, totalSeconds: seconds };
  });
  const perArea = stats.areas
    .filter((a) => a.habits.length || a.activities.length || secondsByArea.has(a.area.id))
    .map((a) => ({
      id: a.area.id,
      name: a.area.name,
      color: a.area.color,
      icon: a.area.icon,
      totalSeconds: secondsByArea.get(a.area.id) ?? 0,
    }));
  const byDay = eachDay(from, to).map((day) => ({ day, seconds: secondsByDay.get(day) ?? 0 }));
  // distribuição por dia da semana, na ordem seg..dom
  const byWeekday = [1, 2, 3, 4, 5, 6, 0].map((wd) => ({
    weekday: wd,
    seconds: byDay.filter((d) => weekday(d.day) === wd).reduce((s, d) => s + d.seconds, 0),
  }));

  const ranked = perHabit.filter((h) => h.completionRate !== null);
  const byRate = (a: (typeof ranked)[number], b: (typeof ranked)[number]) =>
    (b.completionRate ?? 0) - (a.completionRate ?? 0) || b.totalSeconds - a.totalSeconds;
  const mostConsistent = [...ranked].sort(byRate).slice(0, 3).map((h) => h.id);
  const leastExecuted = [...ranked].sort((a, b) => byRate(b, a)).slice(0, 3).map((h) => h.id);

  const totalSeconds = perHabit.reduce((s, h) => s + h.totalSeconds, 0) + perActivity.reduce((s, a) => s + a.totalSeconds, 0);
  const scheduledTotal = perHabit.reduce((s, h) => s + h.scheduledDays, 0);
  const completedTotal = perHabit.reduce((s, h) => s + Math.min(h.completedDays, h.scheduledDays), 0);

  return {
    period,
    today: stats.today,
    from,
    to,
    totals: {
      totalSeconds,
      completionRate: scheduledTotal ? completedTotal / scheduledTotal : null,
      currentStreak: stats.overall.current,
      bestStreak: stats.overall.best,
    },
    habits: perHabit,
    areas: perArea,
    activities: perActivity,
    byDay,
    byWeekday,
    mostConsistent,
    leastExecuted,
  };
}
