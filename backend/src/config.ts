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
  // E-mail (recuperar senha). Sem SMTP_URL o link aparece só no log do servidor. Ex.: smtps://usuario:senha@smtp.exemplo.com:465
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('Habit Sphere <no-reply@localhost>'),
  // endereço público do app, usado nos links dos e-mails
  APP_URL: z.string().optional(),
  // custo do bcrypt (12 é o padrão; só os testes usam um valor baixo, para rodarem rápido)
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: z.enum(['true', 'false']).default('false'),
});

export const config = schema.parse(process.env);
export const appUrl = (config.APP_URL || config.CORS_ORIGIN.split(',')[0]).trim().replace(/\/$/, '');

if (config.NODE_ENV === 'production' && config.BCRYPT_COST < 10) {
  throw new Error('BCRYPT_COST abaixo de 10 não é permitido em produção.');
}
if (config.NODE_ENV === 'production' && (config.JWT_SECRET === DEV_SECRET || config.JWT_SECRET.length < 32)) {
  throw new Error('Defina JWT_SECRET com um valor forte em produção (mínimo de 32 caracteres). Gere com: openssl rand -hex 32');
}
