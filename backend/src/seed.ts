// Cria um usuário de demonstração com ~60 dias de histórico.
//   npm run seed   →   demo@habitsphere.dev / demo12345
import bcrypt from 'bcryptjs';
import { pool } from './db';
import { addDays, localDate, weekday } from './domain/dates';
import { createDefaultAreas } from './services/areas';
import { runMigrations } from './migrate';

const TZ = 'America/Sao_Paulo';
const EMAIL = 'demo@habitsphere.dev';

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Plan {
  name: string;
  area: string;
  icon: string;
  min: number;
  weekdays: number[];
  p: number; // chance de concluir um dia agendado
  stoppedDaysAgo?: number; // parou de praticar há N dias
}

const plans: Plan[] = [
  { name: 'Leitura', area: 'Estudo', icon: '📖', min: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], p: 0.96 },
  { name: 'Estudo para concurso', area: 'Estudo', icon: '🧠', min: 120, weekdays: [1, 2, 3, 4, 5], p: 0.85 },
  { name: 'Academia', area: 'Saúde', icon: '🏋️', min: 60, weekdays: [1, 3, 5], p: 0.6 },
  { name: 'Meditação', area: 'Bem-estar', icon: '🧘', min: 15, weekdays: [0, 1, 2, 3, 4, 5, 6], p: 0.9 },
  { name: 'Idioma', area: 'Estudo', icon: '🗣️', min: 45, weekdays: [1, 2, 3, 4, 5], p: 0.5, stoppedDaysAgo: 9 },
];

// atividades avulsas: sem meta nem agenda; p = chance de acontecer em cada dia
const activityPlans = [
  { name: 'Jogar bola', area: 'Esportes', icon: '⚽', minutes: [60, 120], p: 0.22 },
  { name: 'Vôlei', area: 'Esportes', icon: '🏐', minutes: [60, 90], p: 0.12 },
  { name: 'Videogame', area: 'Entretenimento', icon: '🎮', minutes: [45, 150], p: 0.4 },
];

async function main() {
  await runMigrations();
  const rand = rng(42);
  const now = new Date();
  const today = localDate(now, TZ);

  await pool.query('DELETE FROM users WHERE email=?', [EMAIL]);
  const created = new Date(now.getTime() - 60 * 86_400_000);
  const [u]: any = await pool.query('INSERT INTO users (name,email,password_hash,timezone,created_at) VALUES (?,?,?,?,?)', [
    'Demo',
    EMAIL,
    await bcrypt.hash('demo12345', 10),
    TZ,
    created,
  ]);
  const userId = u.insertId as number;
  await createDefaultAreas(userId);
  const areaId = async (name: string) => ((await pool.query('SELECT id FROM areas WHERE user_id=? AND name=?', [userId, name])) as any)[0][0].id as number;

  // horários de exemplo (vezes ao dia = quantidade de horários)
  const timesByHabit: Record<string, string[]> = {
    Leitura: ['21:00'],
    'Estudo para concurso': ['08:00', '19:30'],
    Academia: ['18:00'],
    Meditação: ['07:00'],
  };
  for (const plan of plans) {
    const times = timesByHabit[plan.name];
    const [h]: any = await pool.query(
      'INSERT INTO habits (user_id,area_id,name,icon,min_minutes,weekdays,times,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [userId, await areaId(plan.area), plan.name, plan.icon, plan.min, JSON.stringify(plan.weekdays), times ? JSON.stringify(times) : null, created],
    );
    const habitId = h.insertId as number;
    const goal = plan.min * 60;

    for (let back = 59; back >= 0; back--) {
      const day = addDays(today, -back);
      if (!plan.weekdays.includes(weekday(day))) continue;
      if (plan.stoppedDaysAgo !== undefined && back < plan.stoppedDaysAgo) continue;
      if (back === 0 && rand() < 0.5) continue; // hoje ainda está em aberto
      if (rand() > plan.p) continue;

      const seconds = Math.round(goal * (1 + rand() * 0.35));
      const viaTimer = rand() < 0.7;
      const start = new Date(`${day}T13:00:00Z`);
      const end = new Date(start.getTime() + seconds * 1000);
      await pool.query(
        'INSERT INTO habit_days (habit_id,day,user_id,seconds,timer_seconds,goal_seconds,completed) VALUES (?,?,?,?,?,?,1)',
        [habitId, day, userId, seconds, viaTimer ? seconds : 0, goal],
      );
      await pool.query(
        'INSERT INTO habit_sessions (user_id,habit_id,source,started_at,ended_at,seconds,day) VALUES (?,?,?,?,?,?,?)',
        [userId, habitId, viaTimer ? 'timer' : 'manual', start, end, seconds, day],
      );
    }
  }
  for (const plan of activityPlans) {
    const [a]: any = await pool.query('INSERT INTO activities (user_id,area_id,name,icon,created_at) VALUES (?,?,?,?,?)', [
      userId,
      await areaId(plan.area),
      plan.name,
      plan.icon,
      created,
    ]);
    for (let back = 59; back >= 0; back--) {
      if (back === 0 || rand() > plan.p) continue;
      const day = addDays(today, -back);
      const seconds = Math.round((plan.minutes[0] + rand() * (plan.minutes[1] - plan.minutes[0])) * 60);
      const viaTimer = rand() < 0.4;
      const start = new Date(`${day}T20:00:00Z`);
      await pool.query('INSERT INTO activity_days (activity_id,day,user_id,seconds,timer_seconds) VALUES (?,?,?,?,?)', [a.insertId, day, userId, seconds, viaTimer ? seconds : 0]);
      await pool.query('INSERT INTO habit_sessions (user_id,activity_id,source,started_at,ended_at,seconds,day) VALUES (?,?,?,?,?,?,?)', [
        userId,
        a.insertId,
        viaTimer ? 'timer' : 'manual',
        start,
        new Date(start.getTime() + seconds * 1000),
        seconds,
        day,
      ]);
    }
  }
  console.log(`Usuário de demonstração pronto: ${EMAIL} / demo12345`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
