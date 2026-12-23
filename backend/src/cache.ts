import Redis from 'ioredis';
import { config } from './config';

/**
 * Redis é opcional em tempo de execução: se estiver fora do ar, a API continua
 * funcionando (sem cache; o rate limit passa a contar na memória do processo) em vez de falhar.
 */
let client: Redis | null = null;

function redis(): Redis {
  if (!client) {
    client = new Redis(config.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });
    client.on('error', () => {});
    client.connect().catch(() => {});
  }
  return client;
}

export async function cached<T>(userId: number, key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  const k = `hs:${userId}:${key}`;
  try {
    const hit = await redis().get(k);
    if (hit) return JSON.parse(hit) as T;
  } catch {
    /* sem cache */
  }
  const value = await loader();
  try {
    await redis().set(k, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    /* sem cache */
  }
  return value;
}

/** Descarta todo o cache de um usuário (chamado a cada escrita). */
export async function invalidate(userId: number): Promise<void> {
  try {
    const c = redis();
    const keys: string[] = [];
    for await (const batch of c.scanStream({ match: `hs:${userId}:*`, count: 100 })) keys.push(...(batch as string[]));
    if (keys.length) await c.del(...keys);
  } catch {
    /* sem cache */
  }
}

/** Contadores na memória deste processo, usados só quando o Redis está fora do ar. */
const memory = new Map<string, { n: number; until: number }>();

function allowInMemory(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.until <= now) memory.delete(k);
  const hit = memory.get(key);
  if (!hit || hit.until <= now) {
    memory.set(key, { n: 1, until: now + windowSeconds * 1000 });
    return 1 <= limit;
  }
  hit.n += 1;
  return hit.n <= limit;
}

/** Retorna false quando o limite foi excedido. Sem Redis, o limite continua valendo na memória deste processo. */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const c = redis();
    const k = `hs:rl:${key}`;
    const n = await c.incr(k);
    if (n === 1) await c.expire(k, windowSeconds);
    return n <= limit;
  } catch {
    return allowInMemory(key, limit, windowSeconds);
  }
}

export async function closeCache(): Promise<void> {
  if (client) await client.quit().catch(() => {});
}
