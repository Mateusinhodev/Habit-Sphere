import 'dotenv/config';
import { z } from 'zod';

const DEV_SECRET = 'dev-secret-change-me-please';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(3333),
  DATABASE_URL: z.string().default('mysql://habit:habit@localhost:3306/habit_sphere'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(16).default(DEV_SECRET),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // MySQL 8 usa caching_sha2_password; sem TLS o driver exige este opt-in.
  // Aceitável só em rede privada (Docker/localhost). Em banco remoto, use TLS e deixe false.
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: z.enum(['true', 'false']).default('false'),
});

export const config = schema.parse(process.env);

if (config.NODE_ENV === 'production' && config.JWT_SECRET === DEV_SECRET) {
  throw new Error('Defina JWT_SECRET com um valor forte em produção.');
}
