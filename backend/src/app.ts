import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import { achievementsOnWrite } from './middleware/achievements';
import { errorHandler } from './errors';
import { requireAuth } from './middleware/auth';
import { authRouter } from './routes/auth';
import { activitiesRouter } from './routes/activities';
import { areasRouter } from './routes/areas';
import { habitsRouter } from './routes/habits';
import { gameRouter } from './routes/game';
import { goalsRouter } from './routes/goals';
import { todosRouter } from './routes/todos';
import { medsRouter } from './routes/meds';
import { screenRouter } from './routes/screen';
import { wellnessRouter } from './routes/wellness';
import { insightsRouter } from './routes/insights';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // atrás do Nginx
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN.split(',').map((s) => s.trim()) }));
  app.use('/auth/photo', express.json({ limit: '150kb' })); // a foto do avatar é a única rota com corpo grande
  app.use(express.json({ limit: '50kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/auth', authRouter);
  app.use('/habits', requireAuth, achievementsOnWrite, habitsRouter);
  app.use('/areas', requireAuth, achievementsOnWrite, areasRouter);
  app.use('/activities', requireAuth, achievementsOnWrite, activitiesRouter);
  app.use('/todos', requireAuth, achievementsOnWrite, todosRouter);
  app.use('/goals', requireAuth, achievementsOnWrite, goalsRouter);
  app.use('/meds', requireAuth, achievementsOnWrite, medsRouter);
  app.use('/screen', requireAuth, achievementsOnWrite, screenRouter);
  app.use('/game', requireAuth, gameRouter);
  app.use(['/water', '/sleep'], requireAuth, achievementsOnWrite);
  app.use('/', requireAuth, wellnessRouter);
  app.use('/', requireAuth, insightsRouter);

  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' } }));
  app.use(errorHandler);
  return app;
}
