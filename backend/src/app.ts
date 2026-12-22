import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import { errorHandler } from './errors';
import { requireAuth } from './middleware/auth';
import { authRouter } from './routes/auth';
import { activitiesRouter } from './routes/activities';
import { areasRouter } from './routes/areas';
import { habitsRouter } from './routes/habits';
import { todosRouter } from './routes/todos';
import { insightsRouter } from './routes/insights';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // atrás do Nginx
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN.split(',').map((s) => s.trim()) }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/auth', authRouter);
  app.use('/habits', requireAuth, habitsRouter);
  app.use('/areas', requireAuth, areasRouter);
  app.use('/activities', requireAuth, activitiesRouter);
  app.use('/todos', requireAuth, todosRouter);
  app.use('/', requireAuth, insightsRouter);

  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' } }));
  app.use(errorHandler);
  return app;
}
