// Cria um usuário de demonstração com ~60 dias de histórico.
//   npm run seed   →   demo@habitsphere.dev / demo12345
import bcrypt from 'bcryptjs';
import { pool } from './db';
import { addDays, localDate, weekday } from './domain/dates';
import { createDefaultAreas } from './services/areas';
import { createDefaultRewards } from './services/game';
import { runMigrations } from './migrate';

// O seed cria uma conta com senha conhecida: nunca deve rodar num servidor de produção.
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== '1') {
  console.error('O seed cria um usuário de demonstração com senha pública e não roda em produção (NODE_ENV=production).');
  process.exit(1);
}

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
  { name: 'Leitura', area: 'Estudo', icon: 'book', min: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], p: 0.96 },
  { name: 'Estudo para concurso', area: 'Estudo', icon: 'brain', min: 120, weekdays: [1, 2, 3, 4, 5], p: 0.85 },
  { name: 'Academia', area: 'Saúde', icon: 'dumbbell', min: 60, weekdays: [1, 3, 5], p: 0.6 },
  { name: 'Meditação', area: 'Bem-estar', icon: 'lotus', min: 15, weekdays: [0, 1, 2, 3, 4, 5, 6], p: 0.9 },
  { name: 'Idioma', area: 'Estudo', icon: 'language', min: 45, weekdays: [1, 2, 3, 4, 5], p: 0.5, stoppedDaysAgo: 9 },
];

// atividades avulsas: sem meta nem agenda; p = chance de acontecer em cada dia
const activityPlans = [
  { name: 'Futebol', area: 'Esportes', icon: 'soccer', minutes: [60, 120], p: 0.22 },
  { name: 'Vôlei', area: 'Esportes', icon: 'volleyball', minutes: [60, 90], p: 0.12 },
  { name: 'Videogame', area: 'Entretenimento', icon: 'game', minutes: [45, 150], p: 0.4 },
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
  await createDefaultRewards(userId);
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
  // sono, água e afazeres dos últimos 60 dias (para os relatórios ficarem vivos)
  for (let back = 60; back >= 1; back--) {
    const day = addDays(today, -back);
    if (rand() < 0.88) {
      const wake = new Date(`${day}T10:00:00Z`).getTime() + Math.round((rand() - 0.4) * 90) * 60_000; // ~07:00 local
      const hours = 6 + rand() * 2.6;
      await pool.query('INSERT INTO sleep_logs (user_id, day, slept_at, woke_at) VALUES (?,?,?,?)', [userId, day, new Date(wake - hours * 3_600_000), new Date(wake)]);
    }
    if (rand() < 0.9) {
      let left = Math.round((1200 + rand() * 1500) / 50) * 50;
      while (left > 0) {
        const ml = Math.min(left, [250, 300, 500][Math.floor(rand() * 3)]);
        await pool.query('INSERT INTO water_logs (user_id, day, ml) VALUES (?,?,?)', [userId, day, ml]);
        left -= ml;
      }
    }
  }
  // medicamentos e vitaminas (30 dias de doses) e tempo de tela (45 dias)
  const medDefs: [string, string, string, string, string[], number | null, string, string][] = [
    ['Vitamina D', 'vitamin', '2000 UI', 'citrus', ['08:00'], 40, 'orange', 'depois do café da manhã'],
    ['Ômega 3', 'supplement', '1 cápsula', 'drops', ['08:00', '20:00'], 12, 'sky', 'junto com as refeições'],
    ['Anti-inflamatório (exemplo)', 'medicine', '1 comprimido', 'pill', ['08:00', '14:00', '22:00'], 3, 'coral', 'só para o exemplo: siga sempre a sua receita'],
  ];
  for (const [name, kind, dose, icon, times, stock, color, notes] of medDefs) {
    const isShort = name.startsWith('Anti');
    const startDay = addDays(today, isShort ? -4 : -30);
    const endDay = isShort ? addDays(today, 3) : null;
    const [r] = (await pool.query(
      'INSERT INTO meds (user_id,name,kind,dose,times,weekdays,start_day,end_day,stock,notes,icon,color) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [userId, name, kind, dose, JSON.stringify(times), JSON.stringify([0, 1, 2, 3, 4, 5, 6]), startDay, endDay, stock, notes, icon, color],
    )) as any;
    for (let back = isShort ? 4 : 30; back >= 0; back--) {
      const day = addDays(today, -back);
      for (let slot = 0; slot < times.length; slot++) {
        if (back === 0 && times[slot] > '12:00') continue; // o dia de hoje ainda está em andamento
        if (rand() < 0.1) continue; // esqueceu
        await pool.query("INSERT INTO med_doses (user_id,med_id,day,slot,time,status,taken_at) VALUES (?,?,?,?,?,'taken',?)", [userId, r.insertId, day, slot, times[slot], new Date(`${day}T${times[slot]}:00Z`)]);
      }
    }
  }
  await pool.query('UPDATE user_settings SET screen_goal_min=180 WHERE user_id=?', [userId]);
  const appPool = ['Instagram', 'YouTube', 'WhatsApp', 'TikTok', 'Chrome', 'Spotify'];
  for (let back = 45; back >= 1; back--) {
    if (rand() < 0.1) continue;
    const trend = 1 - back / 120; // melhora aos poucos
    const minutes = Math.round((150 + rand() * 170) * trend);
    const left = [0.35, 0.25, 0.15].map((f) => Math.round(minutes * f * (0.7 + rand() * 0.6)));
    const apps = [0, 1, 2].map((i) => ({ name: appPool[Math.floor(rand() * appPool.length)] + (i ? '' : ''), minutes: left[i] }));
    const names = new Set<string>();
    const uniq = apps.filter((a) => (names.has(a.name) ? false : (names.add(a.name), true)));
    await pool.query('INSERT INTO screen_logs (user_id,day,minutes,pickups,apps,goal_min) VALUES (?,?,?,?,?,?)', [userId, addDays(today, -back), minutes, 30 + Math.round(rand() * 60), JSON.stringify(uniq), 180]);
  }
  await pool.query("INSERT IGNORE INTO todo_lists (user_id, kind, name) VALUES (?,?,?),(?,?,?),(?,?,?)", [userId, 'work', 'Trabalho', userId, 'personal', 'Pessoal', userId, 'home', 'Casa']);
  const listOf = async (kind: string) => ((await pool.query('SELECT id FROM todo_lists WHERE user_id=? AND kind=?', [userId, kind])) as any)[0][0].id as number;
  const chores: [string, string, string][] = [['work', 'Enviar relatório semanal', 'Trabalho'], ['personal', 'Marcar consulta', 'Saúde'], ['home', 'Lavar o carro', 'Casa'], ['home', 'Organizar a despensa', 'Casa'], ['personal', 'Pagar contas', 'Finanças'], ['work', 'Responder e-mails', 'Trabalho']];
  for (let back = 40; back >= 0; back--) {
    if (rand() < 0.45) continue;
    const [kind, title, tag] = chores[Math.floor(rand() * chores.length)];
    const day = addDays(today, -back);
    const late = rand() < 0.25 ? 1 : 0;
    const doneDay = addDays(day, late);
    if (doneDay > today) continue;
    await pool.query('INSERT INTO todo_items (list_id, user_id, title, due_day, tag, done_at, done_day) VALUES (?,?,?,?,?,?,?)', [await listOf(kind), userId, title, day, tag, new Date(`${doneDay}T15:00:00Z`), doneDay]);
  }
  await pool.query('INSERT INTO todo_items (list_id, user_id, title, due_day, tag) VALUES (?,?,?,?,?)', [await listOf('home'), userId, 'Trocar lâmpada da sala', addDays(today, -2), 'Casa']);

  // missões do ano: principais, secundárias ligadas a elas, a um hobby ou só ao ano
  const extraAreas: [string, string, string][] = [['Leitura', 'orange', 'book'], ['Finanças', 'gold', 'money']];
  for (const [name, color, icon] of extraAreas) await pool.query('INSERT INTO areas (user_id, name, color, icon) VALUES (?,?,?,?)', [userId, name, color, icon]);
  const hobby = async (name: string) => ((await pool.query('SELECT id FROM activities WHERE user_id=? AND name=?', [userId, name])) as any)[0][0].id as number;
  type Mission = { area: string; title: string; kind: 'main' | 'side'; due?: string; done?: boolean; parent?: string; hobby?: string };
  const kids = (area: string, parent: string, titles: string[], doneCount = 0, due?: string): Mission[] =>
    titles.map((title, i) => ({ area, title, kind: 'side', parent, done: i < doneCount, due }));
  const books = ['Hábitos Atômicos', 'O Hobbit', 'Sapiens', 'Dom Casmurro', 'Mindset', 'Clean Code', 'A Revolução dos Bichos', 'O Alquimista', 'Essencialismo', 'Pai Rico, Pai Pobre', 'Capitães da Areia', 'Duna'];
  const missions: Mission[] = [
    // Estudo
    { area: 'Estudo', title: 'Passar no concurso', kind: 'main', due: '2027-11-30' },
    { area: 'Estudo', title: 'Concurso UFMS', kind: 'side', parent: 'Passar no concurso', due: '2027-05-20' },
    { area: 'Estudo', title: 'Concurso IF', kind: 'side', parent: 'Passar no concurso', due: '2027-08-10', done: true },
    { area: 'Estudo', title: 'Prefeitura de Gurupi', kind: 'side', parent: 'Passar no concurso', due: '2027-10-04' },
    { area: 'Estudo', title: 'Concurso TRE-TO', kind: 'side', parent: 'Passar no concurso', due: '2027-09-12' },
    { area: 'Estudo', title: 'Concluir o curso de inglês', kind: 'main', due: '2027-12-10' },
    ...kids('Estudo', 'Concluir o curso de inglês', ['Nível básico', 'Nível intermediário', 'Nível avançado'], 1),
    { area: 'Estudo', title: 'Terminar a pós-graduação', kind: 'main', due: '2027-03-20', done: true },
    { area: 'Estudo', title: 'Fazer curso de Excel avançado', kind: 'side', due: '2027-04-15' },
    // Leitura: os 12 livros (cada livro é uma missão secundária)
    { area: 'Leitura', title: 'Ler 12 livros', kind: 'main', due: '2027-12-15' },
    ...kids('Leitura', 'Ler 12 livros', books, 4),
    // Saúde
    { area: 'Saúde', title: 'Correr 10 km', kind: 'main', due: '2027-06-10' },
    ...kids('Saúde', 'Correr 10 km', ['Correr 3 km sem parar', 'Correr 5 km', 'Correr 7 km'], 2),
    { area: 'Saúde', title: 'Perder 8 kg', kind: 'main', due: '2027-12-01' },
    { area: 'Saúde', title: 'Fazer check-up completo', kind: 'side', due: '2027-02-15', done: true },
    { area: 'Saúde', title: 'Voltar ao dentista', kind: 'side', due: '2027-03-01' },
    // Esportes (secundárias ligadas a hobbies)
    { area: 'Esportes', title: 'Disputar o Inter Bloco no campeonato municipal de Formoso do Araguaia', kind: 'side', due: '2027-09-01', hobby: 'Futebol' },
    { area: 'Esportes', title: 'Marcar 20 gols no ano', kind: 'side', hobby: 'Futebol' },
    { area: 'Esportes', title: 'Torneio de vôlei da cidade', kind: 'side', due: '2027-07-18', hobby: 'Vôlei' },
    // Trabalho
    { area: 'Trabalho', title: 'Conseguir uma promoção', kind: 'main', due: '2027-12-01' },
    ...kids('Trabalho', 'Conseguir uma promoção', ['Tirar a certificação', 'Liderar um projeto'], 0),
    { area: 'Trabalho', title: 'Atualizar o currículo e o LinkedIn', kind: 'side', due: '2027-01-31', done: true },
    // Finanças
    { area: 'Finanças', title: 'Juntar R$ 20 mil', kind: 'main', due: '2027-12-20' },
    ...kids('Finanças', 'Juntar R$ 20 mil', ['Quitar o cartão', 'Abrir um investimento mensal', 'Reserva de emergência de 3 meses'], 1),
    // Bem-estar e Entretenimento
    { area: 'Bem-estar', title: 'Meditar todos os dias por 90 dias', kind: 'side', due: '2027-04-30' },
    { area: 'Bem-estar', title: 'Fazer um retiro de fim de semana', kind: 'side' },
    { area: 'Entretenimento', title: 'Viajar nas férias', kind: 'side', due: '2027-07-15' },
    { area: 'Entretenimento', title: 'Zerar 3 jogos', kind: 'side', hobby: 'Videogame' },
  ];
  const ids = new Map<string, number>();
  for (const m of missions) {
    const [r]: any = await pool.query('INSERT INTO goals (user_id, area_id, parent_id, activity_id, title, kind, due_day, done_at) VALUES (?,?,?,?,?,?,?,?)', [
      userId, await areaId(m.area), m.parent ? ids.get(m.parent) : null, m.hobby ? await hobby(m.hobby) : null, m.title, m.kind, m.due ?? null, m.done ? new Date() : null,
    ]);
    ids.set(m.title, r.insertId);
  }

  console.log(`Usuário de demonstração pronto: ${EMAIL} / demo12345`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
