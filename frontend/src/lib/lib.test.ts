import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration, pct } from './format';
import { packCircles } from './pack';
import type { DashboardHabit } from '../api/types';
import { dueHabitSlots, nextSlot, nowHHMM } from './habitAlerts';

describe('format', () => {
  it('formata durações e relógio', () => {
    expect(formatDuration(4500)).toBe('1h 15min');
    expect(formatDuration(7200)).toBe('2h');
    expect(formatDuration(90)).toBe('1min');
    expect(formatDuration(20)).toBe('20s');
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(pct(0.756)).toBe('76%');
    expect(pct(null)).toBe('—');
  });
});

describe('packCircles', () => {
  const W = 1000;
  const H = 560;
  const sizes = [92, 88, 80, 74, 70, 62, 55, 50, 44, 38];

  it('não sobrepõe esferas e mantém todas dentro do canvas', () => {
    const placed = packCircles(sizes.map((r, id) => ({ id, r, labelW: 120 })), W, H);
    expect(placed).toHaveLength(10);
    for (const a of placed) {
      expect(a.x - a.r).toBeGreaterThanOrEqual(0);
      expect(a.x + a.r).toBeLessThanOrEqual(W);
      expect(a.y - a.r).toBeGreaterThanOrEqual(0);
      expect(a.y + a.r).toBeLessThanOrEqual(H);
      for (const b of placed) {
        if (a.id !== b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
      }
    }
  });

  it('é determinístico', () => {
    const items = sizes.map((r, id) => ({ id, r, labelW: 120 }));
    expect(packCircles(items, W, H)).toEqual(packCircles(items, W, H));
  });
});

describe('lembretes de hábitos', () => {
  const mk = (over: Partial<DashboardHabit>): DashboardHabit => ({
    id: 1, name: 'Academia', areaId: 1, areaName: 'Saúde', color: 'coral', icon: '🏋️', minMinutes: 60, weekdays: [0, 1, 2, 3, 4, 5, 6],
    times: ['08:00', '19:30'], timesDone: 0, scheduledToday: true, seconds: 0, goalSeconds: 3600, progress: 0, status: 'pending', running: false, streak: 0, ...over,
  });

  it('lembra quando o próximo horário não cumprido chegou', () => {
    expect(dueHabitSlots([mk({})], '07:59')).toHaveLength(0);
    expect(dueHabitSlots([mk({})], '08:00')).toMatchObject([{ slot: 1, time: '08:00' }]);
    // já fez 1 vez: o próximo lembrete é o das 19:30
    expect(dueHabitSlots([mk({ timesDone: 1 })], '12:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ timesDone: 1 })], '19:30')).toMatchObject([{ slot: 2, time: '19:30' }]);
    // só um lembrete por hábito, o do primeiro horário pendente
    expect(dueHabitSlots([mk({})], '22:00')).toHaveLength(1);
  });

  it('não lembra se concluído, em andamento, folga, sem horário ou todas as vezes feitas', () => {
    expect(dueHabitSlots([mk({ status: 'done' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ running: true, status: 'running' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ scheduledToday: false, status: 'rest' })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ times: [] })], '22:00')).toHaveLength(0);
    expect(dueHabitSlots([mk({ timesDone: 2 })], '22:00')).toHaveLength(0);
  });

  it('mostra a próxima vez do dia e a hora no fuso do usuário', () => {
    expect(nextSlot(mk({ timesDone: 1 }))).toBe('19:30');
    expect(nextSlot(mk({ timesDone: 2 }))).toBeNull();
    expect(nextSlot(mk({ status: 'done' }))).toBeNull();
    expect(nowHHMM('America/Sao_Paulo', new Date('2026-12-22T22:05:00Z'))).toBe('19:05');
    expect(nowHHMM('Asia/Tokyo', new Date('2026-12-22T22:05:00Z'))).toBe('07:05');
  });
});
