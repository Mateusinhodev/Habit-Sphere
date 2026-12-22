import { describe, expect, it } from 'vitest';
import { addDays, eachDay, localDate, monthRange, startOfWeek, weekday } from '../src/domain/dates';
import { computeOverallStreak, computeStreaks } from '../src/domain/streak';
import { growth } from '../src/domain/growth';
import { evaluateAchievements } from '../src/domain/achievements';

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
  it('dia agendado perdido zera a sequência atual mas preserva a melhor', () => {
    const done = new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-15']);
    expect(computeStreaks(done, all, '2026-12-10', '2026-12-16')).toEqual({ current: 1, best: 3 });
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
    expect(s.streak).toBe(1);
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
    expect(computeOverallStreak([a, b], '2026-12-16')).toEqual({ current: 1, best: 1 });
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
