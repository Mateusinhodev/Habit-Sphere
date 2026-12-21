import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration, pct } from './format';
import { packCircles } from './pack';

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
