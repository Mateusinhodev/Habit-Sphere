import type { PoolConnection } from 'mysql2/promise';
import { exec, q, withTx } from '../db';
import { invalidate } from '../cache';
import { HttpError } from '../errors';
import type { AuthUser } from '../middleware/auth';
import { localDate } from '../domain/dates';
import { AchievementView, syncAchievements } from './achievements';

const MAX_TIMER_SECONDS = 12 * 3600; // trava de segurança para cronômetro esquecido ligado
const MAX_MANUAL_SECONDS = 16 * 3600;
const MAX_MANUAL_AGE_DAYS = 30;

/** Tempo pode ser dedicado a um hábito (com meta) ou a uma atividade avulsa (sem meta). */
export type Target = { kind: 'habit' | 'activity'; id: number };

export interface RecordResult {
  kind: Target['kind'];
  id: number;
  addedSeconds: number;
  totalSeconds: number;
  /** 0 para atividades: não têm meta */
  goalSeconds: number;
  completed: boolean;
  justCompleted: boolean;
  newAchievements: AchievementView[];
}

const column = (t: Target) => (t.kind === 'habit' ? 'habit_id' : 'activity_id');

/** Confere que o alvo existe e é do usuário. Para hábitos, devolve a meta em minutos. */
async function loadTarget(conn: PoolConnection | undefined, userId: number, t: Target, requireActive = true): Promise<{ minMinutes: number }> {
  if (t.kind === 'habit') {
    const rows = await q<{ min_minutes: number }>(
      `SELECT min_minutes FROM habits WHERE id=? AND user_id=?${requireActive ? ' AND archived_at IS NULL' : ''}`,
      [t.id, userId],
      conn,
    );
    if (!rows.length) throw new HttpError(404, 'HABIT_NOT_FOUND', 'Hábito não encontrado.');
    return { minMinutes: rows[0].min_minutes };
  }
  const rows = await q('SELECT 1 FROM activities WHERE id=? AND user_id=?', [t.id, userId], conn);
  if (!rows.length) throw new HttpError(404, 'ACTIVITY_NOT_FOUND', 'Atividade não encontrada.');
  return { minMinutes: 0 };
}

/** Soma segundos ao agregado do dia do hábito e recalcula a conclusão. Deve rodar dentro de uma transação. */
async function addToHabitDay(
  conn: PoolConnection,
  userId: number,
  habitId: number,
  day: string,
  minMinutes: number,
  seconds: number,
  viaTimer: boolean,
) {
  const rows = await q<any>(
    'SELECT seconds, timer_seconds, goal_seconds, completed FROM habit_days WHERE habit_id=? AND day=? FOR UPDATE',
    [habitId, day],
    conn,
  );
  if (!rows.length) {
    const goal = minMinutes * 60;
    const completed = seconds >= goal;
    await exec(
      'INSERT INTO habit_days (habit_id, day, user_id, seconds, timer_seconds, goal_seconds, completed) VALUES (?,?,?,?,?,?,?)',
      [habitId, day, userId, seconds, viaTimer ? seconds : 0, goal, completed ? 1 : 0],
      conn,
    );
    return { totalSeconds: seconds, goalSeconds: goal, completed, justCompleted: completed };
  }
  const row = rows[0];
  const total = row.seconds + seconds;
  const completed = total >= row.goal_seconds;
  await exec(
    'UPDATE habit_days SET seconds=?, timer_seconds=timer_seconds+?, completed=? WHERE habit_id=? AND day=?',
    [total, viaTimer ? seconds : 0, completed ? 1 : 0, habitId, day],
    conn,
  );
  return { totalSeconds: total, goalSeconds: row.goal_seconds as number, completed, justCompleted: completed && !row.completed };
}

async function addToActivityDay(conn: PoolConnection, userId: number, activityId: number, day: string, seconds: number, viaTimer: boolean) {
  await exec(
    `INSERT INTO activity_days (activity_id, day, user_id, seconds, timer_seconds) VALUES (?,?,?,?,?)
     ON DUPLICATE KEY UPDATE seconds = seconds + VALUES(seconds), timer_seconds = timer_seconds + VALUES(timer_seconds)`,
    [activityId, day, userId, seconds, viaTimer ? seconds : 0],
    conn,
  );
  const [row] = await q<{ seconds: number }>('SELECT seconds FROM activity_days WHERE activity_id=? AND day=?', [activityId, day], conn);
  return { totalSeconds: row.seconds, goalSeconds: 0, completed: false, justCompleted: false };
}

async function addToDay(conn: PoolConnection, userId: number, t: Target, day: string, minMinutes: number, seconds: number, viaTimer: boolean) {
  return t.kind === 'habit'
    ? addToHabitDay(conn, userId, t.id, day, minMinutes, seconds, viaTimer)
    : addToActivityDay(conn, userId, t.id, day, seconds, viaTimer);
}

async function finish(user: AuthUser, t: Target, added: number, r: Awaited<ReturnType<typeof addToDay>>): Promise<RecordResult> {
  await invalidate(user.id);
  // conquistas são baseadas em hábitos; atividades avulsas não as alteram
  const newAchievements = t.kind === 'habit' ? (await syncAchievements(user)).newlyUnlocked : [];
  return { kind: t.kind, id: t.id, addedSeconds: added, ...r, newAchievements };
}

export async function startTimer(user: AuthUser, t: Target): Promise<{ startedAt: string }> {
  await loadTarget(undefined, user.id, t);
  const now = new Date();
  try {
    await exec(
      `INSERT INTO habit_sessions (user_id, ${column(t)}, source, started_at, day) VALUES (?,?,'timer',?,?)`,
      [user.id, t.id, now, localDate(now, user.tz)],
    );
  } catch (err: any) {
    if (err?.code === 'ER_DUP_ENTRY') {
      throw new HttpError(409, 'TIMER_ALREADY_RUNNING', 'Já existe um cronômetro em andamento. Pause-o antes de iniciar outro.');
    }
    throw err;
  }
  await invalidate(user.id);
  return { startedAt: now.toISOString() };
}

/** Pausa/encerra o cronômetro. O progresso parcial fica salvo e pode ser retomado no mesmo dia. */
export async function stopTimer(user: AuthUser, t: Target): Promise<RecordResult> {
  const { added, result } = await withTx(async (conn) => {
    const sessions = await q<any>(
      `SELECT id, started_at, day FROM habit_sessions WHERE user_id=? AND ${column(t)}=? AND ended_at IS NULL FOR UPDATE`,
      [user.id, t.id],
      conn,
    );
    if (!sessions.length) throw new HttpError(404, 'NO_ACTIVE_TIMER', 'Não há cronômetro em andamento aqui.');
    const s = sessions[0];
    const now = new Date();
    const seconds = Math.min(MAX_TIMER_SECONDS, Math.max(0, Math.floor((now.getTime() - new Date(s.started_at).getTime()) / 1000)));
    await exec('UPDATE habit_sessions SET ended_at=?, seconds=? WHERE id=?', [now, seconds, s.id], conn);
    const { minMinutes } = await loadTarget(conn, user.id, t, false);
    return { added: seconds, result: await addToDay(conn, user.id, t, s.day, minMinutes, seconds, true) };
  });
  return finish(user, t, added, result);
}

export async function addManual(user: AuthUser, t: Target, startedAt: Date, endedAt: Date): Promise<RecordResult> {
  const now = new Date();
  const seconds = Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000);
  if (seconds < 60) throw new HttpError(400, 'INVALID_PERIOD', 'O término deve ser pelo menos 1 minuto depois do início.');
  if (seconds > MAX_MANUAL_SECONDS) throw new HttpError(400, 'PERIOD_TOO_LONG', 'Um registro manual pode ter no máximo 16 horas.');
  if (endedAt.getTime() > now.getTime() + 60_000) throw new HttpError(400, 'FUTURE_PERIOD', 'O término não pode estar no futuro.');
  if (now.getTime() - startedAt.getTime() > MAX_MANUAL_AGE_DAYS * 86_400_000) {
    throw new HttpError(400, 'PERIOD_TOO_OLD', `Só é possível registrar os últimos ${MAX_MANUAL_AGE_DAYS} dias.`);
  }

  const { result } = await withTx(async (conn) => {
    const { minMinutes } = await loadTarget(conn, user.id, t);
    const overlap = await q(
      `SELECT 1 FROM habit_sessions WHERE ${column(t)}=? AND started_at < ? AND COALESCE(ended_at, UTC_TIMESTAMP(3)) > ? LIMIT 1`,
      [t.id, endedAt, startedAt],
      conn,
    );
    if (overlap.length) throw new HttpError(409, 'OVERLAP', 'Este período se sobrepõe a outro registro do mesmo item.');
    const day = localDate(startedAt, user.tz);
    await exec(
      `INSERT INTO habit_sessions (user_id, ${column(t)}, source, started_at, ended_at, seconds, day) VALUES (?,?,'manual',?,?,?,?)`,
      [user.id, t.id, startedAt, endedAt, seconds, day],
      conn,
    );
    return { result: await addToDay(conn, user.id, t, day, minMinutes, seconds, false) };
  });
  return finish(user, t, seconds, result);
}
