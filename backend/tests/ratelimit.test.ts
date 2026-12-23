import { describe, expect, it } from 'vitest';

// Redis inexistente de propósito: o limite precisa continuar valendo na memória do processo.
process.env.REDIS_URL = 'redis://127.0.0.1:1';

describe('limite de tentativas sem Redis', () => {
  it('conta na memória e separa as chaves', async () => {
    const { allow, closeCache } = await import('../src/cache');
    const k = `teste-${Date.now()}`;
    expect([await allow(k, 3, 60), await allow(k, 3, 60), await allow(k, 3, 60), await allow(k, 3, 60)]).toEqual([true, true, true, false]);
    expect(await allow(`${k}-outra`, 3, 60)).toBe(true);
    await closeCache();
  });
});
