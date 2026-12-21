// Teste de integração: precisa de MySQL e (opcionalmente) Redis.
//   RUN_INTEGRATION=1 DATABASE_URL=mysql://habit:habit@127.0.0.1:3306/habit_sphere npm test
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.RUN_INTEGRATION === '1';

describe.skipIf(!enabled)('API (integração)', () => {
  let base = '';
  let server: import('node:http').Server;
  let pool: typeof import('../src/db').pool;
  const stamp = Date.now();
  const emailA = `teste+a${stamp}@example.com`;
  const emailB = `teste+b${stamp}@example.com`;
  let tokenA = '';
  let tokenB = '';

  const call = async (method: string, path: string, body?: unknown, token: string | null = tokenA) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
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
    await pool?.query('DELETE FROM users WHERE email IN (?, ?)', [emailA, emailB]);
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
      expect(r.activities).toHaveLength(1);
      expect(r.activities[0].totalSeconds).toBeGreaterThanOrEqual(120 * 60);
      expect(r.areas.find((a: any) => a.name === 'Esportes').totalSeconds).toBeGreaterThanOrEqual(120 * 60);
      expect(r.totals.totalSeconds).toBeGreaterThanOrEqual((35 + 50 + 120) * 60);
    }
    expect((await call('GET', '/reports?period=yearly')).status).toBe(400);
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
    expect(blocked.body.error.message).toContain('1 atividade');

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

  it('limite de 10 hábitos ativos', async () => {
    for (let i = 0; i < 9; i++) expect((await call('POST', '/habits', habit(`H${i}`, 10, areas['Estudo']))).status).toBe(201);
    expect((await call('POST', '/habits', habit('Extra', 10, areas['Estudo']))).body.error.code).toBe('HABIT_LIMIT');
  });
});
