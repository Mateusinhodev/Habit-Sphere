import { describe, expect, it } from 'vitest';
import { addDays, eachDay, localDate, monthRange, startOfWeek, weekday } from '../src/domain/dates';
import { computeOverallStreak, computeStreaks } from '../src/domain/streak';
import { growth } from '../src/domain/growth';
import { describeNight, goalMinutes, minutesOfDay, summarize, wrapDiff } from '../src/domain/sleep';
import { adherenceSeries, doseState, perfectStreak, slotsOn, stockDays } from '../src/domain/meds';
import { ACHIEVEMENTS, emptyAchievementStats, evaluateAchievements } from '../src/domain/achievements';

describe('dates', () => {
  it('usa o fuso do usuário para a data local', () => {
    // 02:30 UTC do dia 21 ainda é dia 20 em São Paulo (UTC-3)
    const d = new Date('2026-12-21T02:30:00Z');
    expect(localDate(d, 'America/Sao_Paulo')).toBe('2026-12-20');
    expect(localDate(d, 'UTC')).toBe('2026-12-21');
  });
  it('soma dias e acha a segunda-feira', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(weekday('2026-12-21')).toBe(1); // segunda
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21'); // domingo -> segunda anterior
  });
  it('calcula intervalo do mês e lista de dias', () => {
    expect(monthRange('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(eachDay('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });
});

describe('streak', () => {
  const all = [0, 1, 2, 3, 4, 5, 6];
  it('conta dias consecutivos e ignora hoje se ainda não concluído', () => {
    const done = new Set(['2026-12-18', '2026-12-19', '2026-12-20']);
    expect(computeStreaks(done, all, '2026-12-18', '2026-12-21')).toEqual({ current: 3, best: 3 });
  });
  it('um dia agendado perdido zera a sequência atual, mas preserva a melhor', () => {
    const done = new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14', '2026-12-15']); // perdeu o dia 13
    expect(computeStreaks(done, all, '2026-12-10', '2026-12-16')).toEqual({ current: 2, best: 3 });
  });
  it('hoje só conta como perdido depois que passa', () => {
    const done = new Set(['2026-12-10', '2026-12-11', '2026-12-12']);
    expect(computeStreaks(done, all, '2026-12-10', '2026-12-13')).toEqual({ current: 3, best: 3 }); // hoje (13) ainda dá tempo
    expect(computeStreaks(done, all, '2026-12-10', '2026-12-14')).toEqual({ current: 0, best: 3 }); // o dia 13 passou em branco
  });
  it('dias não agendados não quebram a sequência', () => {
    // seg/qua/sex: 2026-12-21 seg, 23 qua, 25 sex
    const done = new Set(['2026-12-21', '2026-12-23', '2026-12-25']);
    expect(computeStreaks(done, [1, 3, 5], '2026-12-21', '2026-12-26')).toEqual({ current: 3, best: 3 });
  });
});

describe('growth', () => {
  const base = { daysCompleted: 10, streak: 5, totalSeconds: 36_000, frequency: 0.8, timerShare: 0.5, missedDays: 0 };
  it('começa em zero', () => {
    const r = growth({ ...base, daysCompleted: 0, streak: 0, totalSeconds: 0 });
    expect(r.score).toBe(0);
    expect(r.size).toBe(0);
  });
  it('cresce com mais dias, horas e sequência', () => {
    const a = growth(base);
    const b = growth({ ...base, daysCompleted: 40, streak: 20, totalSeconds: 144_000 });
    expect(b.size).toBeGreaterThan(a.size);
    expect(b.size).toBeLessThan(1);
  });
  it('hábito negligenciado encolhe, com piso de 40%', () => {
    const fresh = growth(base);
    const idle = growth({ ...base, missedDays: 10 });
    const abandoned = growth({ ...base, missedDays: 365 });
    expect(idle.score).toBeLessThan(fresh.score);
    expect(abandoned.decay).toBe(0.4);
  });
  it('usar o cronômetro e ser frequente aumenta o score', () => {
    expect(growth({ ...base, timerShare: 1 }).score).toBeGreaterThan(growth({ ...base, timerShare: 0 }).score);
    expect(growth({ ...base, frequency: 1 }).score).toBeGreaterThan(growth({ ...base, frequency: 0.2 }).score);
  });
});

describe('achievements', () => {
  it('desbloqueia por meta e limita o progresso ao alvo', () => {
    const list = evaluateAchievements({
      ...emptyAchievementStats(),
      bestStreak: 12,
      maxHabitSeconds: 51 * 3600,
      perfectWeeks: 0,
      timerCompletedDays: 40,
      totalCompletedDays: 80,
    });
    const by = Object.fromEntries(list.map((a) => [a.code, a]));
    expect(by.streak_7.unlocked).toBe(true);
    expect(by.streak_30.unlocked).toBe(false);
    expect(by.streak_30.value).toBe(12);
    expect(by.hours_50.unlocked).toBe(true);
    expect(by.hours_50.value).toBe(50);
    expect(by.perfect_week.unlocked).toBe(false);
  });

  it('o catálogo é consistente: códigos únicos, metas positivas e trilhas crescentes', () => {
    const codes = ACHIEVEMENTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60);
    for (const a of ACHIEVEMENTS) {
      expect(a.target).toBeGreaterThan(0);
      expect(a.title.length).toBeGreaterThan(2);
      expect(a.description.endsWith('.')).toBe(true);
    }
    // nada vem desbloqueado para quem não fez nada
    expect(evaluateAchievements(emptyAchievementStats()).filter((a) => a.unlocked)).toEqual([]);
    // com tudo no máximo, tudo desbloqueia
    const big = Object.fromEntries(Object.keys(emptyAchievementStats()).map((k) => [k, 1_000_000_000]));
    expect(evaluateAchievements(big as any).every((a) => a.unlocked)).toBe(true);
  });

  it('desbloqueia as conquistas de bem-estar, afazeres e missões', () => {
    const by = Object.fromEntries(
      evaluateAchievements({ ...emptyAchievementStats(), waterGoalDays: 7, sleepGoalNights: 8, todosDone: 12, missionsDone: 5, mainDone: 1, missionXp: 150 }).map((a) => [a.code, a]),
    );
    for (const c of ['water_1', 'water_7', 'sleep_goal_7', 'todo_1', 'todo_10', 'mission_5', 'main_1', 'level_2']) expect(by[c].unlocked).toBe(true);
    for (const c of ['water_30', 'sleep_goal_30', 'todo_50', 'mission_10', 'main_3', 'level_4']) expect(by[c].unlocked).toBe(false);
  });
});

describe('longestRun', () => {
  it('acha a maior sequência de dias seguidos', async () => {
    const { longestRun } = await import('../src/services/achievements');
    expect(longestRun([])).toBe(0);
    expect(longestRun(['2027-01-01'])).toBe(1);
    expect(longestRun(['2027-01-05', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-03', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02'])).toBe(4);
  });
});

describe('áreas', () => {
  const area = { id: 1, name: 'Esportes', color: 'teal', icon: '⚽' };
  const today = '2026-12-21';
  const act = (day: string, seconds: number) => ({ activityId: 1, day, seconds, timerSeconds: 0 });

  it('soma hábitos e atividades; só dias com 10+ min contam como ativos', async () => {
    const { buildAreaStats } = await import('../src/services/areaStats');
    const s = buildAreaStats({
      area,
      habits: [],
      activities: [],
      habitDays: [],
      activityDays: [act('2026-12-19', 3600), act('2026-12-20', 300), act('2026-12-21', 5400)],
      today,
    });
    expect(s.totalSeconds).toBe(9300);
    expect(s.activeDays).toBe(2); // 20/12 teve só 5 min
    expect(s.streak).toBe(1); // o dia 20 (5 min) não foi ativo e quebrou a sequência
    expect(s.size).toBeGreaterThan(0);
    expect(s.todayProgress).toBe(1);
  });

  it('área parada encolhe e uma sem atividade tem tamanho zero', async () => {
    const { buildAreaStats } = await import('../src/services/areaStats');
    const empty = buildAreaStats({ area, habits: [], activities: [], habitDays: [], activityDays: [], today });
    expect(empty.size).toBe(0);
    const days = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'].map((d) => act(d, 3600));
    const idle = buildAreaStats({ area, habits: [], activities: [], habitDays: [], activityDays: days, today });
    const fresh = buildAreaStats({ area, habits: [], activities: [], habitDays: [], activityDays: days, today: '2026-11-05' });
    expect(idle.trend).toBe('shrinking');
    expect(idle.score).toBeLessThan(fresh.score);
  });
});

describe('sequência geral', () => {
  const mk = (createdDay: string, weekdays: number[], days: string[]) => ({ createdDay, weekdays, completed: new Set(days) });
  it('só conta o dia com 100% dos hábitos agendados', () => {
    // 2026-12-14 é segunda
    const a = mk('2026-12-14', [0, 1, 2, 3, 4, 5, 6], ['2026-12-14', '2026-12-15', '2026-12-16']);
    const b = mk('2026-12-14', [0, 1, 2, 3, 4, 5, 6], ['2026-12-14', '2026-12-16']);
    // 15 teve pendência (o hábito b ficou em branco): zera e recomeça no dia 16
    expect(computeOverallStreak([a, b], '2026-12-16')).toEqual({ current: 1, best: 1 });
  });
  it('um dia com pendência zera a sequência geral e preserva a melhor', () => {
    const a = mk('2026-12-14', [0, 1, 2, 3, 4, 5, 6], ['2026-12-14', '2026-12-17']);
    expect(computeOverallStreak([a], '2026-12-17')).toEqual({ current: 1, best: 1 });
    const b = mk('2026-12-14', [0, 1, 2, 3, 4, 5, 6], ['2026-12-14', '2026-12-15']);
    expect(computeOverallStreak([b], '2026-12-17')).toEqual({ current: 0, best: 2 });
  });
  it('hoje incompleto não quebra, mas também não soma', () => {
    const a = mk('2026-12-14', [0, 1, 2, 3, 4, 5, 6], ['2026-12-14', '2026-12-15']);
    expect(computeOverallStreak([a], '2026-12-16')).toEqual({ current: 2, best: 2 });
  });
  it('dia sem hábito agendado é neutro', () => {
    // hábito só em dias úteis: fim de semana não quebra
    const a = mk('2026-12-14', [1, 2, 3, 4, 5], ['2026-12-18', '2026-12-21']);
    const b = mk('2026-12-14', [1, 2, 3, 4, 5], ['2026-12-18', '2026-12-21']);
    expect(computeOverallStreak([a, b], '2026-12-21').current).toBe(2);
  });
  it('sem hábitos não há sequência', () => {
    expect(computeOverallStreak([], '2026-12-16')).toEqual({ current: 0, best: 0 });
  });
});

describe('sono', () => {
  const goal = { bedTime: '23:00', wakeTime: '07:00' };
  it('calcula a meta de duração atravessando a meia-noite', () => {
    expect(goalMinutes('23:00', '07:00')).toBe(480);
    expect(goalMinutes('01:00', '09:30')).toBe(510);
    expect(goalMinutes('22:30', '06:00')).toBe(450);
  });
  it('diferença de horários pelo caminho mais curto', () => {
    expect(wrapDiff(23 * 60 + 30, 23 * 60)).toBe(30); // dormiu 30 min depois
    expect(wrapDiff(30, 23 * 60)).toBe(90); // 00:30 vs 23:00 = 1h30 depois
    expect(wrapDiff(22 * 60, 23 * 60)).toBe(-60);
    expect(wrapDiff(6 * 60 + 30, 7 * 60)).toBe(-30);
  });
  it('hora do dia no fuso do usuário', () => {
    expect(minutesOfDay(new Date('2026-12-22T02:30:00Z'), 'America/Sao_Paulo')).toBe(23 * 60 + 30);
  });
  it('descreve a noite e resume a semana', () => {
    // dormiu 23:30 (SP) e acordou 06:30 (SP) = 7h
    const n = describeNight({ id: 1, day: '2026-12-22', sleptAt: new Date('2026-12-22T02:30:00Z'), wokeAt: new Date('2026-12-22T09:30:00Z') }, goal, 'America/Sao_Paulo');
    expect(n).toMatchObject({ minutes: 420, bedDelta: 30, wakeDelta: -30, metGoal: false });
    const ok = describeNight({ id: 2, day: '2026-12-21', sleptAt: new Date('2026-12-21T02:00:00Z'), wokeAt: new Date('2026-12-21T10:10:00Z') }, goal, 'America/Sao_Paulo');
    expect(ok).toMatchObject({ minutes: 490, bedDelta: 0, wakeDelta: 10, metGoal: true });
    const s = summarize([n, ok], goal);
    expect(s).toMatchObject({ nights: 2, avgMinutes: 455, metGoal: 1, debtMinutes: 60 });
    expect(summarize([], goal).avgMinutes).toBeNull();
  });
});

describe('gamificação: níveis', () => {
  it('converte XP em nível com a curva 50·L·(L−1)', async () => {
    const { levelInfo, xpToReach, titleFor, XP_VALUES } = await import('../src/domain/game');
    expect([1, 2, 3, 4, 5].map(xpToReach)).toEqual([0, 100, 300, 600, 1000]);
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, span: 100, title: 'Novato' });
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toMatchObject({ level: 2, into: 0, span: 200 });
    expect(levelInfo(1000)).toMatchObject({ level: 5, title: 'Aprendiz', nextTitle: 'Aventureiro' });
    expect(levelInfo(-50).level).toBe(1);
    expect(titleFor(30)).toBe('Lenda');
    expect(titleFor(99)).toBe('Mestre da Esfera');
    expect(levelInfo(xpToReach(45)).nextTitle).toBeNull();
    // missão principal vale mais que secundária, e perfeito vale mais que um hábito
    expect(XP_VALUES.mission_main).toBeGreaterThan(XP_VALUES.mission_side);
    expect(XP_VALUES.perfect_day).toBeGreaterThan(XP_VALUES.habit_day);
  });
});

describe('medicamentos', () => {
  const med = { id: 1, times: ['08:00', '20:00'], weekdays: [0, 1, 2, 3, 4, 5, 6], startDay: '2027-01-10', endDay: '2027-01-20' as string | null };

  it('só prevê doses dentro do tratamento e dos dias da semana', () => {
    expect(slotsOn(med, '2027-01-09')).toEqual([]);
    expect(slotsOn(med, '2027-01-10')).toEqual(['08:00', '20:00']);
    expect(slotsOn(med, '2027-01-21')).toEqual([]);
    expect(slotsOn({ ...med, weekdays: [1] }, '2027-01-10')).toEqual([]); // domingo
    expect(slotsOn({ ...med, endDay: null }, '2030-01-01')).toHaveLength(2);
  });

  it('situação da dose: futuro, na hora, atrasada e dias passados', () => {
    const base = { day: '2027-01-12', today: '2027-01-12', time: '08:00' };
    expect(doseState({ ...base, nowMin: 7 * 60 })).toBe('upcoming');
    expect(doseState({ ...base, nowMin: 8 * 60 + 30 })).toBe('due');
    expect(doseState({ ...base, nowMin: 9 * 60 + 1 })).toBe('late');
    expect(doseState({ ...base, day: '2027-01-11', nowMin: 0 })).toBe('late');
    expect(doseState({ ...base, nowMin: 23 * 60, status: 'taken' })).toBe('taken');
    expect(doseState({ ...base, nowMin: 23 * 60, status: 'skipped' })).toBe('skipped');
  });

  it('adesão e sequência de dias completos', () => {
    const logs = [
      { medId: 1, day: '2027-01-10', status: 'taken' as const }, { medId: 1, day: '2027-01-10', status: 'taken' as const },
      { medId: 1, day: '2027-01-11', status: 'taken' as const }, { medId: 1, day: '2027-01-11', status: 'taken' as const },
      { medId: 1, day: '2027-01-12', status: 'taken' as const }, { medId: 1, day: '2027-01-12', status: 'skipped' as const },
      { medId: 1, day: '2027-01-13', status: 'taken' as const }, { medId: 1, day: '2027-01-13', status: 'taken' as const },
    ];
    const series = adherenceSeries([med], logs, '2027-01-09', '2027-01-13');
    expect(series[0]).toMatchObject({ scheduled: 0 });
    expect(series[3]).toMatchObject({ scheduled: 2, taken: 1, skipped: 1 });
    expect(perfectStreak(series, '2027-01-13')).toEqual({ best: 2, current: 1 });
    // hoje incompleto não zera a sequência
    expect(perfectStreak(adherenceSeries([med], logs.slice(0, 4), '2027-01-10', '2027-01-12'), '2027-01-12').current).toBe(2);
  });

  it('estoque: quantos dias duram as unidades', () => {
    expect(stockDays(null, med, '2027-01-10')).toBeNull();
    expect(stockDays(4, { ...med, endDay: null }, '2027-01-10')).toBe(2);
    expect(stockDays(0, { ...med, endDay: null }, '2027-01-10')).toBe(0);
    expect(stockDays(100, med, '2027-01-10')).toBeNull(); // dura até o fim do tratamento
  });
});

describe('foto do avatar', () => {
  it('aceita JPEG, PNG e WebP verdadeiros e recusa o resto', async () => {
    const { photoProblem } = await import('../src/domain/avatar');
    const b64 = (bytes: number[]) => Buffer.from(bytes).toString('base64');
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
    const webp = [...Buffer.from('RIFF'), 1, 2, 3, 4, ...Buffer.from('WEBPVP8 ')];
    expect(photoProblem(`data:image/jpeg;base64,${b64([0xff, 0xd8, 0xff, 0xe0, 1, 2])}`)).toBeNull();
    expect(photoProblem(`data:image/png;base64,${b64(png)}`)).toBeNull();
    expect(photoProblem(`data:image/webp;base64,${b64(webp)}`)).toBeNull();
    expect(photoProblem(`data:image/png;base64,${b64([0xff, 0xd8, 0xff, 0xe0])}`)).not.toBeNull(); // tipo não bate com o conteúdo
    expect(photoProblem('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).not.toBeNull();
    expect(photoProblem('data:image/gif;base64,R0lGODlh')).not.toBeNull();
    expect(photoProblem('data:image/jpeg;base64,não é base64!')).not.toBeNull();
    expect(photoProblem('http://exemplo.com/a.jpg')).not.toBeNull();
    expect(photoProblem(`data:image/jpeg;base64,${'A'.repeat(100_001)}`)).not.toBeNull();
  });
});
