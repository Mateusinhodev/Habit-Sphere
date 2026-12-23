// Teste de integração: precisa de MySQL e (opcionalmente) Redis.
//   RUN_INTEGRATION=1 DATABASE_URL=mysql://habit:habit@127.0.0.1:3306/habit_sphere npm test
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.RUN_INTEGRATION === '1';
process.env.BCRYPT_COST ??= '4'; // hash barato só nos testes

describe.skipIf(!enabled)('API (integração)', () => {
  let base = '';
  let server: import('node:http').Server;
  let pool: typeof import('../src/db').pool;
  const stamp = Date.now();
  const emailA = `teste+a${stamp}@example.com`;
  const emailB = `teste+b${stamp}@example.com`;
  const emailC = `teste+c${stamp}@example.com`;
  const emailD = `teste+d${stamp}@example.com`;
  let tokenA = '';
  let tokenB = '';

  // IP de origem fictício, novo a cada execução: os limites por IP (cadastro, login) não acumulam entre execuções
  const rnd = () => Math.floor(Math.random() * 250) + 1;
  const runIp = `10.${rnd()}.${rnd()}.${rnd()}`;
  const call = async (method: string, path: string, body?: unknown, token: string | null = tokenA, ip = runIp) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };

  const backdate = async (minutes: number) => {
    await pool.query('UPDATE habit_sessions SET started_at = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? MINUTE) WHERE ended_at IS NULL', [minutes]);
  };

  beforeAll(async () => {
    await (await import('../src/migrate')).runMigrations(() => {});
    const { createApp } = await import('../src/app');
    pool = (await import('../src/db')).pool;
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server?.close();
    await pool?.query('DELETE FROM users WHERE email IN (?, ?, ?, ?)', [emailA, emailB, emailC, emailD]);
    await pool?.end();
    (await import('../src/cache')).closeCache();
  });

  const all = [0, 1, 2, 3, 4, 5, 6];
  const habit = (name: string, minMinutes: number, areaId: number) => ({ name, areaId, icon: '📖', minMinutes, weekdays: all });
  let areas: Record<string, number> = {};
  let leitura = 0;
  let estudo = 0;
  let bola = 0;

  it('exige autenticação e valida o cadastro', async () => {
    expect((await call('GET', '/habits', undefined, null)).status).toBe(401);
    expect((await call('POST', '/auth/register', { name: 'A', email: 'x', password: '123' }, null)).status).toBe(400);
  });

  it('cadastra, rejeita e-mail repetido, faz login e cria as áreas padrão', async () => {
    const reg = await call('POST', '/auth/register', { name: 'Teste', email: emailA, password: 'senha-segura-123' }, null);
    expect(reg.status).toBe(201);
    tokenA = reg.body.token;
    tokenB = (await call('POST', '/auth/register', { name: 'Outro', email: emailB, password: 'senha-segura-123' }, null)).body.token;
    expect((await call('POST', '/auth/register', { name: 'Teste', email: emailA, password: 'senha-segura-123' }, null)).status).toBe(409);
    expect((await call('POST', '/auth/login', { email: emailA, password: 'errada' }, null)).status).toBe(401);
    expect((await call('POST', '/auth/login', { email: emailA, password: 'senha-segura-123' }, null)).status).toBe(200);
    expect((await call('GET', '/auth/me')).body.user.email).toBe(emailA);

    const list = (await call('GET', '/areas')).body.areas;
    areas = Object.fromEntries(list.map((a: any) => [a.name, a.id]));
    expect(Object.keys(areas)).toEqual(expect.arrayContaining(['Estudo', 'Saúde', 'Esportes', 'Entretenimento']));
  });

  it('cria hábitos dentro de uma área e valida a área', async () => {
    const a = await call('POST', '/habits', habit('Leitura', 30, areas['Estudo']));
    const b = await call('POST', '/habits', habit('Academia', 45, areas['Saúde']));
    expect(a.status).toBe(201);
    leitura = a.body.habit.id;
    estudo = b.body.habit.id;
    expect(a.body.habit.areaName).toBe('Estudo');
    expect(a.body.habit.color).toBe('violet'); // cor herdada da área
    expect((await call('POST', '/habits', habit('X', 0, areas['Estudo']))).status).toBe(400);
    expect((await call('POST', '/habits', habit('X', 10, 999999))).body.error.code).toBe('AREA_NOT_FOUND');
  });

  it('cronômetro de hábito: pausa com progresso parcial e conclui ao retomar', async () => {
    expect((await call('POST', `/habits/${leitura}/timer/start`)).status).toBe(201);
    expect((await call('POST', `/habits/${estudo}/timer/start`)).body.error.code).toBe('TIMER_ALREADY_RUNNING');

    const running = await call('GET', '/dashboard');
    expect(running.body.habits.find((h: any) => h.id === leitura).status).toBe('running');
    expect(running.body.activeSession).toMatchObject({ kind: 'habit', id: leitura });

    await backdate(20);
    const first = await call('POST', `/habits/${leitura}/timer/stop`);
    expect(first.body.completed).toBe(false);
    expect(first.body.totalSeconds).toBeGreaterThanOrEqual(1200);

    await call('POST', `/habits/${leitura}/timer/start`);
    await backdate(15);
    const second = await call('POST', `/habits/${leitura}/timer/stop`);
    expect(second.body.completed).toBe(true);
    expect(second.body.justCompleted).toBe(true);
    expect(second.body.newAchievements.map((a: any) => a.code)).toContain('first_completion');
    expect((await call('POST', `/habits/${leitura}/timer/stop`)).status).toBe(404);
  });

  it('registro manual de hábito bloqueia sobreposição, futuro e períodos curtos', async () => {
    const end = new Date(Date.now() - 3600_000);
    const start = new Date(end.getTime() - 50 * 60_000);
    const ok = await call('POST', `/habits/${estudo}/manual`, { startedAt: start.toISOString(), endedAt: end.toISOString() });
    expect(ok.status).toBe(201);
    expect(ok.body.completed).toBe(true);
    const overlap = await call('POST', `/habits/${estudo}/manual`, { startedAt: new Date(start.getTime() + 600_000).toISOString(), endedAt: end.toISOString() });
    expect(overlap.body.error.code).toBe('OVERLAP');
    const future = new Date(Date.now() + 3 * 3600_000);
    expect((await call('POST', `/habits/${estudo}/manual`, { startedAt: new Date().toISOString(), endedAt: future.toISOString() })).body.error.code).toBe('FUTURE_PERIOD');
  });

  it('atividades: cria na área, registra por cronômetro e manualmente', async () => {
    const created = await call('POST', '/activities', { name: 'Jogar bola', areaId: areas['Esportes'], icon: '⚽' });
    expect(created.status).toBe(201);
    bola = created.body.activity.id;
    expect(created.body.activity.areaName).toBe('Esportes');
    expect((await call('POST', '/activities', { name: 'X', areaId: 999999, icon: '⚽' })).body.error.code).toBe('AREA_NOT_FOUND');

    // manual: 1h30 ontem à noite
    const end = new Date(Date.now() - 2 * 3600_000);
    const start = new Date(end.getTime() - 90 * 60_000);
    const manual = await call('POST', `/activities/${bola}/manual`, { startedAt: start.toISOString(), endedAt: end.toISOString() });
    expect(manual.status).toBe(201);
    expect(manual.body).toMatchObject({ kind: 'activity', goalSeconds: 0, completed: false, newAchievements: [] });
    expect((await call('POST', `/activities/${bola}/manual`, { startedAt: new Date(start.getTime() + 60_000).toISOString(), endedAt: end.toISOString() })).body.error.code).toBe('OVERLAP');

    // cronômetro de atividade bloqueia o de hábito (um por vez) e vice-versa
    expect((await call('POST', `/activities/${bola}/timer/start`)).status).toBe(201);
    expect((await call('POST', `/habits/${leitura}/timer/start`)).body.error.code).toBe('TIMER_ALREADY_RUNNING');
    const dash = (await call('GET', '/dashboard')).body;
    expect(dash.activeSession).toMatchObject({ kind: 'activity', id: bola });
    expect(dash.activities.find((a: any) => a.id === bola).running).toBe(true);
    await backdate(30);
    const stop = await call('POST', `/activities/${bola}/timer/stop`);
    expect(stop.status).toBe(200);
    expect(stop.body.totalSeconds).toBeGreaterThanOrEqual(90 * 60 + 30 * 60);
  });

  it('dashboard soma o tempo das atividades', async () => {
    const d = (await call('GET', '/dashboard')).body;
    expect(d.summary.scheduled).toBe(2);
    expect(d.summary.completed).toBe(2);
    expect(d.summary.totalSeconds).toBeGreaterThanOrEqual((35 + 50 + 120) * 60);
    expect(d.activities).toHaveLength(1);
    // últimos 14 dias de cada hábito: o último caractere é hoje (concluído)
    for (const h of d.habits) {
      expect(h.recent).toHaveLength(14);
      expect(h.recent).toMatch(/^[dmop]{14}$/);
      expect(h.recent.endsWith('d')).toBe(true);
    }
  });

  it('universo é feito de áreas e agrega hábitos + atividades', async () => {
    const u = (await call('GET', '/universe')).body;
    const names = u.areas.map((a: any) => a.name).sort();
    expect(names).toEqual(['Esportes', 'Estudo', 'Saúde']); // áreas vazias não aparecem
    const esportes = u.areas.find((a: any) => a.name === 'Esportes');
    expect(esportes.activities.map((a: any) => a.name)).toEqual(['Jogar bola']);
    expect(esportes.habits).toEqual([]);
    expect(esportes.totalSeconds).toBeGreaterThanOrEqual(120 * 60);
    expect(esportes.size).toBeGreaterThan(0);
    expect(esportes.size).toBeLessThan(1);
    const estudoArea = u.areas.find((a: any) => a.name === 'Estudo');
    expect(estudoArea.habits.map((h: any) => h.name)).toEqual(['Leitura']);
    expect(u.areas.reduce((s: number, a: any) => s + a.share, 0)).toBeCloseTo(1);
  });

  it('relatórios incluem áreas e atividades', async () => {
    for (const period of ['daily', 'weekly', 'monthly']) {
      const r = (await call('GET', `/reports?period=${period}`)).body;
      expect(r.habits).toHaveLength(2);
      // calendário do hábito: um caractere por dia do período, hoje concluído
      const days = (Date.parse(`${r.to}T00:00:00Z`) - Date.parse(`${r.from}T00:00:00Z`)) / 86_400_000 + 1;
      for (const h of r.habits) {
        expect(h.calendar).toHaveLength(days);
        expect(h.calendar).toMatch(/^[dmopf]+$/);
        expect(h.calendar[r.today >= r.from && r.today <= r.to ? (Date.parse(`${r.today}T00:00:00Z`) - Date.parse(`${r.from}T00:00:00Z`)) / 86_400_000 : 0]).toBeTruthy();
      }
      expect(r.activities).toHaveLength(1);
      expect(r.activities[0].totalSeconds).toBeGreaterThanOrEqual(120 * 60);
      expect(r.areas.find((a: any) => a.name === 'Esportes').totalSeconds).toBeGreaterThanOrEqual(120 * 60);
      expect(r.totals.totalSeconds).toBeGreaterThanOrEqual((35 + 50 + 120) * 60);
    }
    expect((await call('GET', '/reports?period=quinzenal')).status).toBe(400);
  });

  it('mover hábito e atividade de área e editar nome', async () => {
    const moved = await call('PATCH', `/habits/${leitura}`, { areaId: areas['Entretenimento'] });
    expect(moved.body.habit.areaName).toBe('Entretenimento');
    expect((await call('PATCH', `/habits/${leitura}`, { areaId: areas['Estudo'] })).body.habit.areaName).toBe('Estudo');
    expect((await call('PATCH', `/activities/${bola}`, { name: 'Futebol' })).body.activity.name).toBe('Futebol');
    const patched = await call('PATCH', `/habits/${leitura}`, { minMinutes: 60 });
    expect(patched.body.habit.minMinutes).toBe(60);
    expect((await call('GET', '/dashboard')).body.habits.find((h: any) => h.id === leitura).status).toBe('partial');
  });

  it('áreas: nome duplicado, exclusão só de área vazia', async () => {
    const dupe = await call('POST', '/areas', { name: 'Estudo', color: 'sky', icon: '📚' });
    expect(dupe.body.error.code).toBe('AREA_EXISTS');

    const custom = await call('POST', '/areas', { name: 'Música', color: 'gold', icon: '🎸' });
    expect(custom.status).toBe(201);
    const musica = custom.body.area.id;
    expect((await call('PATCH', `/areas/${musica}`, { name: 'Música e arte', color: 'orange' })).body.area).toMatchObject({ name: 'Música e arte', color: 'orange' });

    const blocked = await call('DELETE', `/areas/${areas['Esportes']}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('AREA_NOT_EMPTY');
    expect(blocked.body.error.message).toContain('1 hobby');

    expect((await call('DELETE', `/areas/${musica}`)).status).toBe(204);
    expect((await call('DELETE', `/areas/${musica}`)).status).toBe(404);
  });

  it('um usuário não enxerga nem apaga dados de outro', async () => {
    expect((await call('DELETE', `/habits/${leitura}`, undefined, tokenB)).status).toBe(404);
    expect((await call('DELETE', `/activities/${bola}`, undefined, tokenB)).status).toBe(404);
    expect((await call('DELETE', `/areas/${areas['Estudo']}`, undefined, tokenB)).status).toBe(404);
    expect((await call('POST', `/habits/${leitura}/timer/start`, undefined, tokenB)).status).toBe(404);
    expect((await call('POST', '/habits', habit('Invasão', 10, areas['Estudo']), tokenB)).body.error.code).toBe('AREA_NOT_FOUND');
    expect((await call('GET', '/habits', undefined, tokenB)).body.habits).toHaveLength(0);
  });

  it('excluir hábito remove o histórico e para o cronômetro em andamento', async () => {
    await call('POST', `/habits/${estudo}/timer/start`);
    const before = (await pool.query('SELECT COUNT(*) n FROM habit_days WHERE habit_id=?', [estudo])) as any;
    expect(before[0][0].n).toBeGreaterThan(0);

    expect((await call('DELETE', `/habits/${estudo}`)).status).toBe(204);
    expect((await call('DELETE', `/habits/${estudo}`)).status).toBe(404);

    const [days]: any = await pool.query('SELECT COUNT(*) n FROM habit_days WHERE habit_id=?', [estudo]);
    const [sessions]: any = await pool.query('SELECT COUNT(*) n FROM habit_sessions WHERE habit_id=?', [estudo]);
    expect(days[0].n + sessions[0].n).toBe(0);
    const dash = (await call('GET', '/dashboard')).body;
    expect(dash.habits.find((h: any) => h.id === estudo)).toBeUndefined();
    expect(dash.activeSession).toBeNull();
    expect((await call('GET', '/universe')).body.areas.map((a: any) => a.name)).not.toContain('Saúde'); // área ficou vazia
    // o cronômetro liberado pode ser usado por outro item
    expect((await call('POST', `/habits/${leitura}/timer/start`)).status).toBe(201);
    await call('POST', `/habits/${leitura}/timer/stop`);
    // conquista já obtida continua
    expect((await call('GET', '/achievements')).body.achievements.find((a: any) => a.code === 'first_completion').unlocked).toBe(true);
  });

  it('excluir atividade remove o tempo registrado', async () => {
    expect((await call('DELETE', `/activities/${bola}`)).status).toBe(204);
    const [days]: any = await pool.query('SELECT COUNT(*) n FROM activity_days WHERE activity_id=?', [bola]);
    const [sessions]: any = await pool.query('SELECT COUNT(*) n FROM habit_sessions WHERE activity_id=?', [bola]);
    expect(days[0].n + sessions[0].n).toBe(0);
    expect((await call('GET', '/dashboard')).body.activities).toHaveLength(0);
    // com a atividade fora, a área Esportes pode ser excluída
    expect((await call('DELETE', `/areas/${areas['Esportes']}`)).status).toBe(204);
  });

  it('afazeres: listas fixas, prazo, atraso, concluídas somem, fechar/reabrir e isolamento', async () => {
    const get = async (token = tokenA) => (await call('GET', '/todos', undefined, token)).body;
    const ymd = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    let t = await get();
    expect(t.lists.map((l: any) => `${l.kind}:${l.name}`)).toEqual(['work:Trabalho', 'personal:Pessoal', 'home:Casa']);
    const [trab, pess, casa] = t.lists.map((l: any) => l.id);

    // validação
    expect((await call('POST', `/todos/lists/${pess}/items`, { title: '  ' })).status).toBe(400);
    expect((await call('POST', `/todos/lists/${pess}/items`, { title: 'x', dueDay: '2020-01-01' })).body.error.code).toBe('TODO_DUE_PAST');
    expect((await call('POST', `/todos/lists/${pess}/items`, { title: 'x', dueDay: 'amanhã' })).status).toBe(400);

    // criar com e sem prazo; tag só vale no Trabalho
    await call('POST', `/todos/lists/${pess}/items`, { title: 'Sem prazo', tag: 'ignorada' });
    await call('POST', `/todos/lists/${pess}/items`, { title: 'Em 5 dias', dueDay: ymd(5) });
    t = (await call('POST', `/todos/lists/${trab}/items`, { title: 'Relatório', dueDay: ymd(1), tag: 'Empresa X' })).body;
    await call('POST', `/todos/lists/${casa}/items`, { title: 'Lavar louça' });
    t = await get();
    const pessoal = t.lists.find((l: any) => l.id === pess);
    expect(pessoal.items.map((i: any) => i.title)).toEqual(['Em 5 dias', 'Sem prazo']); // com prazo primeiro, por data
    expect(pessoal.items[0].daysUntil).toBe(5);
    expect(pessoal.items[1].tag).toBeNull();
    const rel = t.lists.find((l: any) => l.id === trab).items[0];
    expect(rel).toMatchObject({ title: 'Relatório', tag: 'Empresa X', daysUntil: 1, overdue: false });

    // atrasada: prazo no passado (forçado no banco) aparece com overdue
    await pool.query('UPDATE todo_items SET due_day = DATE_SUB(due_day, INTERVAL 3 DAY) WHERE id=?', [rel.id]);
    t = await get();
    const late = t.lists.find((l: any) => l.id === trab);
    expect(late.items[0]).toMatchObject({ overdue: true, daysUntil: 2 - 4 });
    expect(late.overdue).toBe(1);

    // concluir: some da lista, fica só em "doneToday" (para desfazer)
    t = (await call('PATCH', `/todos/items/${rel.id}`, { done: true })).body;
    let w = t.lists.find((l: any) => l.id === trab);
    expect(w.items).toHaveLength(0);
    expect(w.doneToday.map((i: any) => i.title)).toEqual(['Relatório']);
    expect(w.overdue).toBe(0);
    // concluída em dia anterior não aparece mais
    await pool.query("UPDATE todo_items SET done_day = DATE_SUB(done_day, INTERVAL 1 DAY) WHERE id=?", [rel.id]);
    expect((await get()).lists.find((l: any) => l.id === trab).doneToday).toHaveLength(0);
    // desfazer
    await pool.query('UPDATE todo_items SET done_day = DATE_ADD(done_day, INTERVAL 1 DAY) WHERE id=?', [rel.id]);
    t = (await call('PATCH', `/todos/items/${rel.id}`, { done: false })).body;
    expect(t.lists.find((l: any) => l.id === trab).items).toHaveLength(1);

    // editar prazo e etiqueta
    t = (await call('PATCH', `/todos/items/${rel.id}`, { dueDay: ymd(10), tag: 'Freelance' })).body;
    expect(t.lists.find((l: any) => l.id === trab).items[0]).toMatchObject({ daysUntil: 10, tag: 'Freelance' });
    t = (await call('PATCH', `/todos/items/${rel.id}`, { dueDay: null })).body;
    expect(t.lists.find((l: any) => l.id === trab).items[0].dueDay).toBeNull();

    // fechar e reabrir; adicionar numa lista fechada reabre
    t = (await call('PATCH', `/todos/lists/${casa}`, { hidden: true })).body;
    expect(t.lists.find((l: any) => l.id === casa).hidden).toBe(true);
    t = (await call('POST', `/todos/lists/${casa}/items`, { title: 'Varrer' })).body;
    expect(t.lists.find((l: any) => l.id === casa).hidden).toBe(false);

    // excluir tarefa
    const varrer = t.lists.find((l: any) => l.id === casa).items.find((i: any) => i.title === 'Varrer').id;
    expect((await call('DELETE', `/todos/items/${varrer}`)).status).toBe(200);
    expect((await call('DELETE', `/todos/items/${varrer}`)).status).toBe(404);

    // isolamento entre usuários
    expect((await call('PATCH', `/todos/items/${rel.id}`, { done: true }, tokenB)).status).toBe(404);
    expect((await call('POST', `/todos/lists/${trab}/items`, { title: 'x' }, tokenB)).status).toBe(404);
    expect((await call('PATCH', `/todos/lists/${trab}`, { hidden: true }, tokenB)).status).toBe(404);
    expect((await get(tokenB)).lists.every((l: any) => l.items.length === 0)).toBe(true);
  });

  it('sequência geral exige 100% dos hábitos e ignora atividades', async () => {
    // usuário B é limpo: cria 2 hábitos e uma atividade, conclui só um hábito + atividade longa
    const areasB = (await call('GET', '/areas', undefined, tokenB)).body.areas;
    const a = areasB[0].id;
    const h1 = (await call('POST', '/habits', habit('G1', 1, a), tokenB)).body.habit.id;
    const h2 = (await call('POST', '/habits', habit('G2', 1, a), tokenB)).body.habit.id;
    const act = (await call('POST', '/activities', { name: 'Bola', areaId: a, icon: '⚽' }, tokenB)).body.activity.id;
    const range = () => {
      const e = new Date(Date.now() - 60_000);
      return { startedAt: new Date(e.getTime() - 20 * 60_000).toISOString(), endedAt: e.toISOString() };
    };
    await call('POST', `/habits/${h1}/manual`, range(), tokenB);
    await call('POST', `/activities/${act}/manual`, range(), tokenB);
    let d = (await call('GET', '/dashboard', undefined, tokenB)).body;
    expect(d.streak.current).toBe(0); // falta o h2; atividade não conta
    await call('POST', `/habits/${h2}/manual`, { startedAt: new Date(Date.now() - 50 * 60_000).toISOString(), endedAt: new Date(Date.now() - 40 * 60_000).toISOString() }, tokenB);
    d = (await call('GET', '/dashboard', undefined, tokenB)).body;
    expect(d.streak.current).toBe(1);
  });

  it('horários e vezes ao dia dos hábitos', async () => {
    const areaB = (await call('GET', '/areas', undefined, tokenB)).body.areas[0].id;
    const base = { name: 'Hidratar', areaId: areaB, icon: '💧', minMinutes: 20, weekdays: all };
    expect((await call('POST', '/habits', { ...base, times: ['25:00'] }, tokenB)).status).toBe(400);
    expect((await call('POST', '/habits', { ...base, times: ['8:00'] }, tokenB)).status).toBe(400);
    expect((await call('POST', '/habits', { ...base, times: ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00'] }, tokenB)).status).toBe(400);
    // duplicados e fora de ordem são normalizados
    const created = await call('POST', '/habits', { ...base, times: ['19:30', '08:00', '08:00'] }, tokenB);
    expect(created.status).toBe(201);
    expect(created.body.habit.times).toEqual(['08:00', '19:30']);
    const id = created.body.habit.id;
    let d = (await call('GET', '/dashboard', undefined, tokenB)).body.habits.find((h: any) => h.id === id);
    expect(d).toMatchObject({ times: ['08:00', '19:30'], timesDone: 0 });
    // uma sessão de 10 min conta como 1 vez; uma de 20 s não conta
    const end = Date.now() - 120_000;
    await call('POST', `/habits/${id}/manual`, { startedAt: new Date(end - 600_000).toISOString(), endedAt: new Date(end).toISOString() }, tokenB);
    await call('POST', `/habits/${id}/manual`, { startedAt: new Date(end - 700_000 - 20_000).toISOString(), endedAt: new Date(end - 700_000).toISOString() }, tokenB);
    d = (await call('GET', '/dashboard', undefined, tokenB)).body.habits.find((h: any) => h.id === id);
    expect(d.timesDone).toBe(1);
    // editar horários e remover (null)
    expect((await call('PATCH', `/habits/${id}`, { times: ['06:30'] }, tokenB)).body.habit.times).toEqual(['06:30']);
    expect((await call('PATCH', `/habits/${id}`, { name: 'Hidratar!' }, tokenB)).body.habit.times).toEqual(['06:30']);
    expect((await call('PATCH', `/habits/${id}`, { times: null }, tokenB)).body.habit.times).toEqual([]);
    expect((await call('POST', '/habits', base, tokenB)).body.habit.times).toEqual([]);
  });

  it('metas, sono e água', async () => {
    // metas padrão e validação
    let st = (await call('GET', '/settings', undefined, tokenB)).body;
    expect(st).toMatchObject({ wakeTime: '07:00', bedTime: '23:00', waterGoalMl: 2000, sleepGoalMinutes: 480 });
    expect((await call('PATCH', '/settings', { wakeTime: '7:00' }, tokenB)).status).toBe(400);
    expect((await call('PATCH', '/settings', { bedTime: '04:00' }, tokenB)).body.error.code).toBe('SLEEP_GOAL_RANGE'); // 3h
    expect((await call('PATCH', '/settings', { waterGoalMl: 100 }, tokenB)).status).toBe(400);
    st = (await call('PATCH', '/settings', { wakeTime: '06:30', bedTime: '22:30', waterGoalMl: 2500 }, tokenB)).body;
    expect(st).toMatchObject({ wakeTime: '06:30', bedTime: '22:30', waterGoalMl: 2500, sleepGoalMinutes: 480 });

    // sono: validações
    const wake = new Date(Date.now() - 3600_000);
    const hrs = (h: number) => new Date(wake.getTime() - h * 3600_000).toISOString();
    expect((await call('PUT', '/sleep', { sleptAt: wake.toISOString(), wokeAt: hrs(1) }, tokenB)).body.error.code).toBe('SLEEP_ORDER');
    expect((await call('PUT', '/sleep', { sleptAt: hrs(0.2), wokeAt: wake.toISOString() }, tokenB)).body.error.code).toBe('SLEEP_SHORT');
    expect((await call('PUT', '/sleep', { sleptAt: hrs(21), wokeAt: wake.toISOString() }, tokenB)).body.error.code).toBe('SLEEP_LONG');
    expect((await call('PUT', '/sleep', { sleptAt: hrs(-1), wokeAt: new Date(Date.now() + 3 * 3600_000).toISOString() }, tokenB)).body.error.code).toBe('SLEEP_FUTURE');
    // registrar e corrigir (mesmo dia = atualiza, não duplica)
    let sl = (await call('PUT', '/sleep', { sleptAt: hrs(7), wokeAt: wake.toISOString() }, tokenB)).body;
    expect(sl.nights).toHaveLength(1);
    expect(sl.nights[0].minutes).toBe(420);
    sl = (await call('PUT', '/sleep', { sleptAt: hrs(8), wokeAt: wake.toISOString() }, tokenB)).body;
    expect(sl.nights).toHaveLength(1);
    expect(sl.nights[0]).toMatchObject({ minutes: 480, metGoal: true });
    expect(sl.summary).toMatchObject({ nights: 1, avgMinutes: 480, metGoal: 1, debtMinutes: 0 });
    expect(sl.goal).toMatchObject({ wakeTime: '06:30', bedTime: '22:30', minutes: 480 });
    // isolamento
    expect((await call('GET', '/sleep', undefined, tokenA)).body.nights).toHaveLength(0);
    expect((await call('DELETE', `/sleep/${sl.nights[0].id}`, undefined, tokenA)).status).toBe(404);
    expect((await call('DELETE', `/sleep/${sl.nights[0].id}`, undefined, tokenB)).body.nights).toHaveLength(0);

    // água
    expect((await call('POST', '/water', { ml: 10 }, tokenB)).status).toBe(400);
    expect((await call('POST', '/water', { ml: 2500 }, tokenB)).status).toBe(400);
    await call('POST', '/water', { ml: 300 }, tokenB);
    let w = (await call('POST', '/water', { ml: 500 }, tokenB)).body;
    expect(w).toMatchObject({ goalMl: 2500, totalMl: 800, remainingMl: 1700 });
    expect(w.entries.map((e: any) => e.ml)).toEqual([500, 300]);
    expect(w.week).toHaveLength(7);
    expect(w.week[6].ml).toBe(800);
    expect((await call('DELETE', `/water/${w.entries[0].id}`, undefined, tokenA)).status).toBe(404);
    w = (await call('DELETE', `/water/${w.entries[0].id}`, undefined, tokenB)).body;
    expect(w.totalMl).toBe(300);
    for (let i = 0; i < 4; i++) await call('POST', '/water', { ml: 2000 }, tokenB);
    expect((await call('POST', '/water', { ml: 2000 }, tokenB)).body.error.code).toBe('WATER_LIMIT'); // 8300 + 2000 > 10 L
    expect((await call('GET', '/water', undefined, tokenA)).body.totalMl).toBe(0);
  });

  it('mapa de missões do ano', async () => {
    const area = areas['Estudo'];
    const empty = (await call('GET', '/goals')).body;
    expect(empty).toMatchObject({ year: 2027, goals: [], summary: { total: 0, done: 0, percent: 0 } });
    // validações
    expect((await call('POST', '/goals', { title: '', areaId: area, kind: 'main' })).status).toBe(400);
    expect((await call('POST', '/goals', { title: 'X', areaId: area, kind: 'urgente' })).status).toBe(400);
    expect((await call('POST', '/goals', { title: 'X', areaId: area, kind: 'side', dueDay: '2026-12-31' })).status).toBe(400);
    expect((await call('POST', '/goals', { title: 'X', areaId: 999999, kind: 'side' })).body.error.code).toBe('AREA_NOT_FOUND');
    // criar
    const a = (await call('POST', '/goals', { title: 'Passar no concurso', areaId: area, kind: 'main', dueDay: '2027-11-30', notes: ' edital novo ' })).body;
    expect(a.goals[0]).toMatchObject({ title: 'Passar no concurso', kind: 'main', dueDay: '2027-11-30', notes: 'edital novo', done: false });
    await call('POST', '/goals', { title: 'Ler 12 livros', areaId: area, kind: 'side' });
    const id = a.goals[0].id;
    // concluir / reabrir / editar
    let r = (await call('PATCH', `/goals/${id}`, { done: true })).body;
    expect(r.goals.find((g: any) => g.id === id)).toMatchObject({ done: true });
    expect(r.summary).toMatchObject({ total: 2, done: 1, percent: 50 });
    expect(r.summary.byKind).toEqual({ main: { total: 1, done: 1 }, side: { total: 1, done: 0 } });
    r = (await call('PATCH', `/goals/${id}`, { done: false, kind: 'side', title: 'Passar!' })).body;
    expect(r.goals.find((g: any) => g.id === id)).toMatchObject({ done: false, kind: 'side', title: 'Passar!' });
    expect((await call('PATCH', `/goals/${id}`, {})).status).toBe(400);
    // área com metas não pode ser excluída
    const del = await call('DELETE', `/areas/${area}`);
    expect(del.status).toBe(409);
    // isolamento entre usuários
    expect((await call('GET', '/goals', undefined, tokenB)).body.goals).toEqual([]);
    expect((await call('PATCH', `/goals/${id}`, { done: true }, tokenB)).status).toBe(404);
    expect((await call('DELETE', `/goals/${id}`, undefined, tokenB)).status).toBe(404);
    // excluir
    r = (await call('DELETE', `/goals/${id}`)).body;
    expect(r.summary.total).toBe(1);
  });

  it('missões secundárias ligadas a principal, a hobby ou só ao ano', async () => {
    const estudo = areas['Estudo'];
    const saude = areas['Saúde'];
    const main = (await call('POST', '/goals', { title: 'Passar no concurso', areaId: estudo, kind: 'main' })).body.goals.at(-1).id;
    // secundária ligada à principal: a área vem da principal, mesmo que informem outra
    let r = (await call('POST', '/goals', { title: 'Concurso UFMS', areaId: saude, kind: 'side', parentId: main })).body;
    const ufms = r.goals.at(-1);
    expect(ufms).toMatchObject({ parentId: main, areaId: estudo, activityId: null });
    await call('POST', '/goals', { title: 'Concurso IF', areaId: estudo, kind: 'side', parentId: main });
    // ligada a hobby
    const hobby = (await call('POST', '/activities', { name: 'Futebol', areaId: saude, icon: 'soccer' })).body.activity.id;
    r = (await call('POST', '/goals', { title: 'Campeonato municipal', areaId: saude, kind: 'side', activityId: hobby })).body;
    const camp = r.goals.at(-1);
    expect(camp).toMatchObject({ activityId: hobby, parentId: null, areaId: saude });
    // só ao ano
    r = (await call('POST', '/goals', { title: 'Viajar', areaId: saude, kind: 'side' })).body;
    expect(r.goals.at(-1)).toMatchObject({ parentId: null, activityId: null });
    // regras
    const code = async (b: any) => (await call('POST', '/goals', b)).body.error?.code;
    expect(await code({ title: 'X', areaId: estudo, kind: 'main', parentId: main })).toBe('GOAL_LINK_INVALID');
    expect(await code({ title: 'X', areaId: estudo, kind: 'side', parentId: main, activityId: hobby })).toBe('GOAL_LINK_INVALID');
    expect(await code({ title: 'X', areaId: estudo, kind: 'side', parentId: ufms.id })).toBe('GOAL_LINK_INVALID'); // pai precisa ser principal
    expect(await code({ title: 'X', areaId: estudo, kind: 'side', parentId: 999999 })).toBe('GOAL_NOT_FOUND');
    expect(await code({ title: 'X', areaId: estudo, kind: 'side', activityId: 999999 })).toBe('ACTIVITY_NOT_FOUND');
    // isolamento: outro usuário não liga na missão alheia
    expect((await call('POST', '/goals', { title: 'X', areaId: (await call('GET', '/areas', undefined, tokenB)).body.areas[0].id, kind: 'side', parentId: main }, tokenB)).status).toBe(404);
    // trocar o vínculo desfaz o outro
    r = (await call('PATCH', `/goals/${camp.id}`, { parentId: main })).body;
    expect(r.goals.find((g: any) => g.id === camp.id)).toMatchObject({ parentId: main, activityId: null, areaId: estudo });
    r = (await call('PATCH', `/goals/${camp.id}`, { activityId: hobby })).body;
    expect(r.goals.find((g: any) => g.id === camp.id)).toMatchObject({ parentId: null, activityId: hobby });
    r = (await call('PATCH', `/goals/${camp.id}`, { parentId: null, activityId: null })).body;
    expect(r.goals.find((g: any) => g.id === camp.id)).toMatchObject({ parentId: null, activityId: null });
    // principal com filhas: não vira secundária; mudar a área leva as filhas junto
    expect((await call('PATCH', `/goals/${main}`, { kind: 'side' })).body.error.code).toBe('GOAL_HAS_CHILDREN');
    r = (await call('PATCH', `/goals/${main}`, { areaId: saude })).body;
    expect(r.goals.filter((g: any) => g.parentId === main).map((g: any) => g.areaId)).toEqual([saude, saude]);
    // excluir a principal solta as filhas (ficam só no ano); excluir o hobby solta a ligação
    r = (await call('DELETE', `/goals/${main}`)).body;
    expect(r.goals.find((g: any) => g.id === ufms.id)).toMatchObject({ parentId: null });
    await call('PATCH', `/goals/${camp.id}`, { activityId: hobby });
    await call('DELETE', `/activities/${hobby}`);
    r = (await call('GET', '/goals')).body;
    expect(r.goals.find((g: any) => g.id === camp.id).activityId).toBeNull();
  });

  it('relatórios: visão geral, comparação, período livre e placar', async () => {
    const tokenC = (await call('POST', '/auth/register', { name: 'Relatos', email: emailC, password: 'senha-segura-123' }, null)).body.token;
    const c = (method: string, path: string, body?: unknown) => call(method, path, body, tokenC);
    const today: string = (await c('GET', '/dashboard')).body.date;
    const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    const area = (await c('GET', '/areas')).body.areas[0].id;

    // hábito com dois horários; um registro manual de 40 min feito há ~1h
    const nowMin = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(new Date()).replace(':', '')) ;
    const h = (await c('POST', '/habits', { name: 'Estudo', areaId: area, icon: 'book', minMinutes: 30, weekdays: all, times: ['00:01', '23:59'] })).body.habit.id;
    const end = new Date(Date.now() - 20 * 60_000);
    expect((await c('POST', `/habits/${h}/manual`, { startedAt: new Date(end.getTime() - 40 * 60_000).toISOString(), endedAt: end.toISOString() })).status).toBe(201);
    // água, sono, afazer e missão
    await c('POST', '/water', { ml: 500 });
    await c('POST', '/water', { ml: 700 });
    const woke = new Date(Date.now() - 3600_000);
    await c('PUT', '/sleep', { sleptAt: new Date(woke.getTime() - 8 * 3600_000).toISOString(), wokeAt: woke.toISOString() });
    const list = (await c('GET', '/todos')).body.lists.find((l: any) => l.kind === 'personal');
    const item = (await c('POST', `/todos/lists/${list.id}/items`, { title: 'Pagar conta', dueDay: today })).body;
    const itemId = (item.item ?? item.lists?.flatMap((l: any) => l.items).find((i: any) => i.title === 'Pagar conta')).id;
    const todoDone = await c('PATCH', `/todos/items/${itemId}`, { done: true });
    expect(todoDone.body.newAchievements.map((a: any) => a.code)).toContain('todo_1');
    const mid = (await c('POST', '/goals', { title: 'Missão X', areaId: area, kind: 'main' })).body.goals.at(-1).id;
    const missionDone = await c('PATCH', `/goals/${mid}`, { done: true });
    expect(missionDone.body.newAchievements.map((a: any) => a.code)).toEqual(expect.arrayContaining(['mission_1', 'main_1']));
    // conquistas novas não se repetem na próxima escrita
    const again = await c('POST', '/water', { ml: 100 });
    expect(again.body.newAchievements).toBeUndefined();
    const ach = (await c('GET', '/achievements')).body.achievements;
    expect(ach.length).toBeGreaterThanOrEqual(60);
    expect(ach.find((a: any) => a.code === 'mission_1')).toMatchObject({ unlocked: true, category: 'missions' });
    expect(ach.find((a: any) => a.code === 'water_1').unlocked).toBe(false);

    const range = `period=custom&from=${addDay(today, -6)}&to=${today}`;
    const ov = (await c('GET', `/reports/overview?${range}`)).body;
    expect(ov).toMatchObject({ from: addDay(today, -6), to: today, previous: { from: addDay(today, -13), to: addDay(today, -7) } });
    expect(ov.days).toHaveLength(7);
    expect(ov.summary.habits).toMatchObject({ scheduled: 1, completed: 1, rate: 1, seconds: 2400 });
    expect(ov.summary.water).toMatchObject({ totalMl: 1300, goalMl: 2000, daysMet: 0, loggedDays: 1 });
    expect(ov.summary.sleep).toMatchObject({ nights: 1, avgMinutes: 480 });
    expect(ov.summary.todos).toMatchObject({ done: 1, onTime: 1, late: 0 });
    expect(ov.summary.missions).toMatchObject({ done: 1, main: 1, side: 0, xp: 100 });
    expect(ov.doneMissions[0]).toMatchObject({ title: 'Missão X', kind: 'main', day: today });
    expect(ov.year.byKind.main).toEqual({ total: 1, done: 1 });
    expect(ov.previousSummary.habits).toMatchObject({ scheduled: 0, completed: 0, rate: null });
    expect(ov.days.at(-1)).toMatchObject({ day: today, scheduled: 1, completed: 1, waterMl: 1300, todosDone: 1, missionsDone: 1 });
    // horários: o de 00:01 já passou; o de 23:59 só conta quando chegar a hora
    if (nowMin > 30 && nowMin < 2300) {
      expect(ov.summary.slots.planned).toBe(1);
      expect(ov.summary.slots.done).toBe(1);
      expect(ov.slotsByHabit[0]).toMatchObject({ name: 'Estudo', planned: 1, done: 1, onTime: 0 }); // começou muito depois de 00:01
    }

    // dia único e período anterior de mesmo tamanho; ano
    const day1 = (await c('GET', `/reports/overview?period=daily&date=${today}`)).body;
    expect(day1.previous).toEqual({ from: addDay(today, -1), to: addDay(today, -1) });
    const yr = (await c('GET', `/reports/overview?period=yearly&date=${today}`)).body;
    expect(yr).toMatchObject({ from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` });
    // o relatório de hábitos também aceita período livre
    const rep = (await c('GET', `/reports?${range}`)).body;
    expect(rep).toMatchObject({ period: 'custom', from: addDay(today, -6), to: today });
    expect(rep.totals.totalSeconds).toBe(2400);

    // validações do período livre
    const bad = async (qs: string) => (await c('GET', `/reports/overview?${qs}`)).body.error.code;
    expect(await bad('period=custom')).toBe('RANGE_REQUIRED');
    expect(await bad(`period=custom&from=${today}&to=${addDay(today, -1)}`)).toBe('RANGE_ORDER');
    expect(await bad(`period=custom&from=${addDay(today, -400)}&to=${today}`)).toBe('RANGE_TOO_LONG');
    expect((await c('GET', '/reports?period=custom')).status).toBe(400);

    // placar
    const sc = (await c('GET', '/reports/scorecard')).body;
    expect(Object.keys(sc.ranges)).toEqual(['day', 'week', 'month']);
    expect(sc.ranges.day.summary.habits.completed).toBe(1);
    expect(sc.ranges.month.summary.missions.done).toBe(1);

    // isolamento: outro usuário não enxerga nada disso
    const other = (await call('GET', `/reports/overview?${range}`)).body.summary;
    expect(other.water.totalMl).toBe(0);
    expect(other.missions.done).toBe(0);
  });

  it('gamificação: XP, nível, moedas e loja de recompensas', async () => {
    const tokenD = (await call('POST', '/auth/register', { name: 'Jogador', email: emailD, password: 'senha-segura-123' }, null)).body.token;
    const d = (method: string, path: string, body?: unknown) => call(method, path, body, tokenD);

    // começa do zero, com as recompensas de exemplo
    const p0 = (await d('GET', '/game/profile')).body;
    expect(p0).toMatchObject({ level: 1, xp: 0, coins: 0, title: 'Novato', span: 100 });
    const shop0 = (await d('GET', '/game/rewards')).body;
    expect(shop0.rewards.map((r: any) => r.name)).toEqual(expect.arrayContaining(['Pizza', 'Coca-Cola gelada', 'Rolê com os amigos']));
    const coke = shop0.rewards.find((r: any) => r.name === 'Coca-Cola gelada');
    const redeem0 = await d('POST', `/game/rewards/${coke.id}/redeem`);
    expect(redeem0.status).toBe(409);
    expect(redeem0.body.error.code).toBe('INSUFFICIENT_COINS');

    // cumprir uma missão principal rende 100 XP + as conquistas desbloqueadas (50 cada)
    const area = (await d('GET', '/areas')).body.areas[0].id;
    const mid = (await d('POST', '/goals', { title: 'Passar no concurso', areaId: area, kind: 'main' })).body.goals.at(-1).id;
    const done = await d('PATCH', `/goals/${mid}`, { done: true });
    expect(done.body.gain).toMatchObject({ xp: 200, level: 2, leveledUp: true, title: 'Novato' });
    expect(done.body.newAchievements.map((a: any) => a.code)).toEqual(expect.arrayContaining(['mission_1', 'main_1']));
    // o mesmo fato não paga duas vezes
    const again = await d('POST', '/water', { ml: 100 });
    expect(again.body.gain).toBeUndefined();

    const p1 = (await d('GET', '/game/profile')).body;
    expect(p1).toMatchObject({ xp: 200, level: 2, coins: 200, into: 100 });
    expect(p1.byKind.find((k: any) => k.kind === 'mission_main')).toMatchObject({ xp: 100, count: 1 });
    expect(p1.byKind.find((k: any) => k.kind === 'achievement')).toMatchObject({ xp: 100, count: 2 });

    // XP de afazer: no prazo 8, atrasado 4
    const lists = (await d('GET', '/todos')).body.lists;
    const personal = lists.find((l: any) => l.kind === 'personal').id;
    const addTodo = async (title: string, dueDay?: string) => {
      const r = (await d('POST', `/todos/lists/${personal}/items`, { title, dueDay })).body;
      return (r.item ?? r.lists.flatMap((l: any) => l.items).find((i: any) => i.title === title)).id as number;
    };
    const todayD: string = (await d('GET', '/dashboard')).body.date;
    const yesterday = new Date(Date.parse(`${todayD}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const onTime = await d('PATCH', `/todos/items/${await addTodo('No prazo', todayD)}`, { done: true });
    const lateId = await addTodo('Atrasado', todayD);
    await pool.query('UPDATE todo_items SET due_day=? WHERE id=?', [yesterday, lateId]); // a API não aceita prazo no passado
    const late = await d('PATCH', `/todos/items/${lateId}`, { done: true });
    expect(onTime.body.gain.xp).toBe(8 + 50); // o afazer + a conquista "Mãos à obra"
    expect(late.body.gain.xp).toBe(4);

    // resgate: debita, não deixa ficar negativo e dá para desfazer enquanto não foi usado
    const before = (await d('GET', '/game/rewards')).body.coins;
    const r1 = await d('POST', `/game/rewards/${coke.id}/redeem`);
    expect(r1.status).toBe(201);
    expect(r1.body.coins).toBe(before - 150);
    const shop1 = (await d('GET', '/game/rewards')).body;
    expect(shop1.redemptions[0]).toMatchObject({ name: 'Coca-Cola gelada', cost: 150, usedAt: null });
    const pizza = shop1.rewards.find((r: any) => r.name === 'Dia de folga');
    expect((await d('POST', `/game/rewards/${pizza.id}/redeem`)).status).toBe(409);
    const refund = await d('DELETE', `/game/redemptions/${r1.body.id}`);
    expect(refund.body.coins).toBe(before);
    const r2 = await d('POST', `/game/rewards/${coke.id}/redeem`);
    expect((await d('POST', `/game/redemptions/${r2.body.id}/use`)).status).toBe(200);
    expect((await d('POST', `/game/redemptions/${r2.body.id}/use`)).status).toBe(404); // já usado
    expect((await d('DELETE', `/game/redemptions/${r2.body.id}`)).status).toBe(404); // usado não devolve
    // apagar a recompensa não apaga o histórico
    expect((await d('DELETE', `/game/rewards/${coke.id}`)).status).toBe(204);
    const hist = (await d('GET', '/game/rewards')).body.redemptions.find((x: any) => x.id === r2.body.id);
    expect(hist).toMatchObject({ name: 'Coca-Cola gelada', rewardId: null });
    expect((await d('GET', '/game/profile')).body.coins).toBe(before - 150);

    // CRUD das recompensas e validação
    const created = await d('POST', '/game/rewards', { name: 'Hambúrguer artesanal', icon: 'sandwich', cost: 400, notes: 'sexta' });
    expect(created.status).toBe(201);
    expect((await d('POST', '/game/rewards', { name: '', cost: 100 })).status).toBe(400);
    expect((await d('POST', '/game/rewards', { name: 'x', cost: 1 })).status).toBe(400);
    const edited = await d('PATCH', `/game/rewards/${created.body.reward.id}`, { name: 'Hambúrguer', icon: 'sandwich', cost: 450 });
    expect(edited.body.reward).toMatchObject({ name: 'Hambúrguer', cost: 450 });

    // isolamento entre usuários
    expect((await call('DELETE', `/game/rewards/${created.body.reward.id}`)).status).toBe(404);
    expect((await call('POST', `/game/rewards/${created.body.reward.id}/redeem`)).status).toBe(404);
    expect((await call('GET', '/game/profile')).body.xp).not.toBe(200);
  });

  it('medicamentos: doses, estoque, XP, histórico e isolamento', async () => {
    const bad = await call('POST', '/meds', { name: 'X', times: ['25:00'], weekdays: [1] });
    expect(bad.status).toBe(400);
    const created = await call('POST', '/meds', { name: 'Vitamina D', kind: 'vitamin', dose: '2000 UI', times: ['20:00', '08:00'], weekdays: all, stock: 5, icon: 'pill' });
    expect(created.status).toBe(201);
    const id = created.body.id;
    const today = (await call('GET', '/meds/today')).body;
    const mine = today.doses.filter((d: any) => d.medId === id);
    expect(mine.map((d: any) => d.time)).toEqual(['08:00', '20:00']);
    // tomar a primeira dose rende XP e gasta 1 do estoque
    const take = await call('POST', `/meds/${id}/doses`, { slot: 0, status: 'taken' });
    expect(take.status).toBe(201);
    expect(take.body.doses.find((d: any) => d.medId === id && d.slot === 0).state).toBe('taken');
    expect(take.body.gain.xp).toBeGreaterThanOrEqual(3);
    expect((await call('GET', '/meds')).body.meds.find((m: any) => m.id === id).stock).toBe(4);
    // marcar de novo não duplica nem gasta mais estoque
    await call('POST', `/meds/${id}/doses`, { slot: 0, status: 'taken' });
    expect((await call('GET', '/meds')).body.meds.find((m: any) => m.id === id).stock).toBe(4);
    // pular devolve o estoque; desfazer apaga o registro
    await call('POST', `/meds/${id}/doses`, { slot: 0, status: 'skipped' });
    expect((await call('GET', '/meds')).body.meds.find((m: any) => m.id === id).stock).toBe(5);
    expect((await call('DELETE', `/meds/${id}/doses?slot=0`)).status).toBe(200);
    expect((await call('DELETE', `/meds/${id}/doses?slot=0`)).status).toBe(404);
    // regras: slot inexistente e dia futuro
    expect((await call('POST', `/meds/${id}/doses`, { slot: 5, status: 'taken' })).status).toBe(400);
    expect((await call('POST', `/meds/${id}/doses`, { slot: 0, day: '2999-01-01', status: 'taken' })).status).toBe(400);
    expect((await call('GET', '/meds/today?date=2999-01-01')).status).toBe(400);
    // histórico
    const hist = await call('GET', '/meds/history?days=14');
    expect(hist.status).toBe(200);
    expect(hist.body.days).toHaveLength(14);
    // isolamento entre usuários
    expect((await call('PATCH', `/meds/${id}`, { name: 'Roubado', times: ['09:00'], weekdays: [1] }, tokenB)).status).toBe(404);
    expect((await call('POST', `/meds/${id}/doses`, { slot: 0, status: 'taken' }, tokenB)).status).toBe(404);
    expect((await call('DELETE', `/meds/${id}`, undefined, tokenB)).status).toBe(404);
    expect((await call('GET', '/meds', undefined, tokenB)).body.meds.find((m: any) => m.id === id)).toBeUndefined();
    // edição e exclusão
    expect((await call('PATCH', `/meds/${id}`, { name: 'Vitamina D3', times: ['08:00'], weekdays: all })).status).toBe(200);
    expect((await call('DELETE', `/meds/${id}`)).status).toBe(204);
  });

  it('tempo de tela: registro, meta, resumo, XP e isolamento', async () => {
    expect((await call('PUT', '/screen', { minutes: 2000 })).status).toBe(400);
    expect((await call('PUT', '/screen', { minutes: 60, day: '2999-01-01' })).status).toBe(400);
    expect((await call('PATCH', '/settings', { screenGoalMin: 10 })).status).toBe(400);
    expect((await call('PATCH', '/settings', { screenGoalMin: 180 })).body.screenGoalMin).toBe(180);
    const first = await call('PUT', '/screen', { minutes: 120, pickups: 55, apps: [{ name: 'Instagram', minutes: 50 }, { name: 'YouTube', minutes: 40 }] });
    expect(first.status).toBe(201);
    expect(first.body.gain.xp).toBeGreaterThanOrEqual(10); // dentro da meta
    const todayStr = first.body.today;
    const log = first.body.logs.find((l: any) => l.day === todayStr);
    expect(log).toMatchObject({ minutes: 120, under: true, goalMin: 180, pickups: 55 });
    expect(first.body.summary.topApps[0]).toEqual({ name: 'Instagram', minutes: 50 });
    // corrigir o dia para acima da meta
    const over = await call('PUT', '/screen', { minutes: 300 });
    expect(over.body.logs.find((l: any) => l.day === todayStr).under).toBe(false);
    // mais de 5 apps é recusado
    const six = Array.from({ length: 6 }, (_, i) => ({ name: `a${i}`, minutes: 1 }));
    expect((await call('PUT', '/screen', { minutes: 10, apps: six })).status).toBe(400);
    // isolamento
    expect((await call('GET', '/screen', undefined, tokenB)).body.logs).toHaveLength(0);
    expect((await call('DELETE', `/screen/${todayStr}`, undefined, tokenB)).status).toBe(404);
    expect((await call('DELETE', `/screen/${todayStr}`)).status).toBe(200);
    expect((await call('DELETE', `/screen/${todayStr}`)).status).toBe(404);
  });

  it('ícones da biblioteca completa e cores livres (hexadecimal)', async () => {
    const ok = await call('POST', '/areas', { name: 'Arte livre', color: '#12ABef', icon: 'lucide:graduation-cap' });
    expect(ok.status).toBe(201);
    const found = (await call('GET', '/areas')).body.areas.find((a: any) => a.name === 'Arte livre');
    expect(found.color).toBe('#12abef');
    expect(found.icon).toBe('lucide:graduation-cap');
    // cor fora do padrão e ícone longo demais são recusados
    expect((await call('POST', '/areas', { name: 'Ruim', color: 'azul-bebe', icon: 'book' })).status).toBe(400);
    expect((await call('POST', '/areas', { name: 'Ruim2', color: '#12345', icon: 'book' })).status).toBe(400);
    expect((await call('POST', '/areas', { name: 'Ruim3', color: 'sky', icon: 'x'.repeat(65) })).status).toBe(400);
    // remédio aceita ícone e cor livres; hábito aceita ícone da biblioteca
    const med = await call('POST', '/meds', { name: 'Colágeno', times: ['08:00'], weekdays: [0, 1, 2, 3, 4, 5, 6], icon: 'lucide:flask-conical', color: '#ff00aa' });
    expect(med.status).toBe(201);
    const saved = (await call('GET', '/meds')).body.meds.find((m: any) => m.id === med.body.id);
    expect(saved.icon).toBe('lucide:flask-conical');
    expect(saved.color).toBe('#ff00aa');
    const paint = await call('POST', '/habits', { ...habit('Pintura', 20, areas['Estudo']), icon: 'lucide:paintbrush' });
    expect(paint.status).toBe(201);
    expect((await call('DELETE', `/habits/${paint.body.habit.id}`)).status).toBe(204);
    await call('DELETE', `/areas/${ok.body.area?.id ?? found.id}`);
  });

  it('perfil: altera nome e fuso, troca a senha e recusa senha errada', async () => {
    const email = `perfil-${Date.now()}@teste.dev`;
    const reg = await call('POST', '/auth/register', { name: 'Perfil', email, password: 'senha-segura-123' }, null);
    const tk = reg.body.token;
    expect((await call('PATCH', '/auth/me', {}, tk)).status).toBe(400);
    expect((await call('PATCH', '/auth/me', { timezone: 'Marte/Olimpo' }, tk)).status).toBe(400);
    const upd = await call('PATCH', '/auth/me', { name: 'Perfil Novo', timezone: 'America/Manaus' }, tk);
    expect(upd.status).toBe(200);
    expect(upd.body.user).toMatchObject({ name: 'Perfil Novo', timezone: 'America/Manaus' });
    const me = await call('GET', '/auth/me', undefined, upd.body.token);
    expect(me.body.user.timezone).toBe('America/Manaus');
    expect((await call('POST', '/auth/password', { currentPassword: 'errada-errada', newPassword: 'nova-senha-456' }, upd.body.token)).body.error.code).toBe('WRONG_PASSWORD');
    expect((await call('POST', '/auth/password', { currentPassword: 'senha-segura-123', newPassword: 'curta' }, upd.body.token)).status).toBe(400);
    expect((await call('POST', '/auth/password', { currentPassword: 'senha-segura-123', newPassword: 'senha-segura-123' }, upd.body.token)).body.error.code).toBe('SAME_PASSWORD');
    expect((await call('POST', '/auth/password', { currentPassword: 'senha-segura-123', newPassword: 'nova-senha-456' }, upd.body.token)).status).toBe(200);
    expect((await call('POST', '/auth/login', { email, password: 'senha-segura-123' }, null)).status).toBe(401);
    expect((await call('POST', '/auth/login', { email, password: 'nova-senha-456' }, null)).status).toBe(200);
    expect((await call('PATCH', '/auth/me', { name: 'X' }, null)).status).toBe(401);
  });

  it('conta: avatar, e-mail, sair de todos, exportar, recuperar senha e excluir', async () => {
    const email = `conta-${Date.now()}@teste.dev`;
    const reg = await call('POST', '/auth/register', { name: 'Conta', email, password: 'senha-segura-123' }, null);
    let tk = reg.body.token;
    // avatar
    const av = await call('PATCH', '/auth/me', { avatarColor: '#ff8800', avatarIcon: 'lucide:rocket' }, tk);
    expect(av.body.user).toMatchObject({ avatarColor: '#ff8800', avatarIcon: 'lucide:rocket' });
    expect((await call('PATCH', '/auth/me', { avatarColor: 'verde-agua' }, tk)).status).toBe(400);
    tk = av.body.token;
    // foto do avatar: só JPEG, PNG e WebP, com a assinatura do arquivo conferida
    const jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';
    const up = await call('PUT', '/auth/photo', { photo: jpg }, tk);
    expect(up.status).toBe(200);
    expect(up.body.user.avatarPhoto).toBe(jpg);
    expect((await call('GET', '/auth/me', undefined, tk)).body.user.avatarPhoto).toBe(jpg);
    expect((await call('PUT', '/auth/photo', { photo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }, tk)).status).toBe(400);
    expect((await call('PUT', '/auth/photo', { photo: 'data:image/png;base64,/9j/4AAQSkZJRgAB' }, tk)).status).toBe(400); // diz PNG, mas é JPEG
    expect((await call('PUT', '/auth/photo', { photo: 'https://exemplo.com/foto.jpg' }, tk)).status).toBe(400);
    expect((await call('PUT', '/auth/photo', { photo: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(100_500) }, tk)).status).toBe(400);
    expect((await call('PUT', '/auth/photo', {}, tk)).status).toBe(400);
    expect((await call('GET', '/auth/me', undefined, tk)).body.user.avatarPhoto).toBe(jpg); // tentativas inválidas não mexem na foto
    expect((await call('PATCH', '/auth/me', { avatarPhoto: 'qualquer' }, tk)).status).toBe(400); // por PATCH só dá para remover
    expect((await call('PATCH', '/auth/me', { avatarColor: '#112233', avatarPhoto: null }, tk)).body.user.avatarPhoto).toBeNull();
    await call('PUT', '/auth/photo', { photo: jpg }, tk);
    expect((await call('DELETE', '/auth/photo', undefined, tk)).body.user.avatarPhoto).toBeNull();
    expect((await call('PATCH', '/auth/me', { avatarColor: null, avatarIcon: null }, tk)).body.user.avatarIcon).toBeNull();
    // limites de tentativas: cadastro e login por IP
    const ipX = `10.${rnd()}.${rnd()}.${rnd()}`;
    for (let i = 0; i < 10; i++) expect((await call('POST', '/auth/register', {}, null, ipX)).status).toBe(400); // inválido, mas conta na cota
    expect((await call('POST', '/auth/register', {}, null, ipX)).status).toBe(429);
    const ipY = `10.${rnd()}.${rnd()}.${rnd()}`;
    for (let i = 0; i < 40; i++) await call('POST', '/auth/login', { email: `ninguem${i}@example.com`, password: 'qualquer-coisa' }, null, ipY);
    expect((await call('POST', '/auth/login', { email: 'outro@example.com', password: 'qualquer-coisa' }, null, ipY)).status).toBe(429);
    // e-mail
    expect((await call('PATCH', '/auth/email', { email: emailA, password: 'senha-segura-123' }, tk)).body.error.code).toBe('EMAIL_TAKEN');
    expect((await call('PATCH', '/auth/email', { email: 'novo-' + email, password: 'errada-errada' }, tk)).body.error.code).toBe('WRONG_PASSWORD');
    const newEmail = 'novo-' + email;
    expect((await call('PATCH', '/auth/email', { email: newEmail, password: 'senha-segura-123' }, tk)).body.user.email).toBe(newEmail);
    // sair de todos os aparelhos: o token antigo morre, o novo vale
    const other = (await call('POST', '/auth/login', { email: newEmail, password: 'senha-segura-123' }, null)).body.token;
    const out = await call('POST', '/auth/logout-all', {}, tk);
    expect(out.status).toBe(200);
    expect((await call('GET', '/auth/me', undefined, other)).status).toBe(401);
    expect((await call('GET', '/auth/me', undefined, tk)).status).toBe(401);
    tk = out.body.token;
    expect((await call('GET', '/auth/me', undefined, tk)).status).toBe(200);
    // trocar a senha também encerra as outras sessões
    const second = (await call('POST', '/auth/login', { email: newEmail, password: 'senha-segura-123' }, null)).body.token;
    const ch = await call('POST', '/auth/password', { currentPassword: 'senha-segura-123', newPassword: 'outra-senha-789' }, tk);
    expect((await call('GET', '/auth/me', undefined, second)).status).toBe(401);
    tk = ch.body.token;
    expect((await call('GET', '/auth/me', undefined, tk)).status).toBe(200);
    // exportar
    await call('POST', '/habits', { ...habit('Exportável', 10, (await call('GET', '/areas', undefined, tk)).body.areas[0].id) }, tk);
    const exp = await call('GET', '/auth/export', undefined, tk);
    expect(exp.status).toBe(200);
    expect(exp.body.user.email).toBe(newEmail);
    expect(exp.body.data.habits.map((h: any) => h.name)).toContain('Exportável');
    expect(JSON.stringify(exp.body)).not.toContain('password_hash');
    // recuperar senha: resposta igual para e-mail inexistente; link vale uma vez
    const { outbox } = await import('../src/services/mailer');
    const before = outbox.length;
    expect((await call('POST', '/auth/forgot', { email: 'ninguem@teste.dev' }, null)).status).toBe(200);
    expect(outbox.length).toBe(before);
    expect((await call('POST', '/auth/forgot', { email: newEmail }, null)).status).toBe(200);
    const token = /token=([0-9a-f]+)/.exec(outbox[outbox.length - 1].text)![1];
    expect((await call('POST', '/auth/reset', { token: 'x'.repeat(64), password: 'qualquer-coisa-1' }, null)).body.error.code).toBe('INVALID_RESET');
    expect((await call('POST', '/auth/reset', { token, password: 'curta' }, null)).status).toBe(400);
    expect((await call('POST', '/auth/reset', { token, password: 'senha-redefinida-1' }, null)).status).toBe(200);
    expect((await call('POST', '/auth/reset', { token, password: 'senha-redefinida-2' }, null)).body.error.code).toBe('INVALID_RESET');
    expect((await call('GET', '/auth/me', undefined, tk)).status).toBe(401);
    const login = await call('POST', '/auth/login', { email: newEmail, password: 'senha-redefinida-1' }, null);
    expect(login.status).toBe(200);
    tk = login.body.token;
    // excluir a conta apaga tudo
    const uid = login.body.user.id;
    expect((await call('DELETE', '/auth/account', { password: 'errada-errada' }, tk)).status).toBe(400);
    expect((await call('DELETE', '/auth/account', { password: 'senha-redefinida-1' }, tk)).status).toBe(204);
    expect((await call('GET', '/auth/me', undefined, tk)).status).toBe(401);
    expect((await call('POST', '/auth/login', { email: newEmail, password: 'senha-redefinida-1' }, null)).status).toBe(401);
    const [left] = (await pool.query('SELECT (SELECT COUNT(*) FROM habits WHERE user_id=?) + (SELECT COUNT(*) FROM areas WHERE user_id=?) + (SELECT COUNT(*) FROM rewards WHERE user_id=?) AS n', [uid, uid, uid])) as any;
    expect(Number(left[0].n)).toBe(0);
  });

  it('limite de 10 hábitos ativos', async () => {
    for (let i = 0; i < 9; i++) expect((await call('POST', '/habits', habit(`H${i}`, 10, areas['Estudo']))).status).toBe(201);
    expect((await call('POST', '/habits', habit('Extra', 10, areas['Estudo']))).body.error.code).toBe('HABIT_LIMIT');
  });
});
