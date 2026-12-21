import { createApp } from './app';
import { closeCache } from './cache';
import { config } from './config';
import { pool } from './db';
import { runMigrations } from './migrate';

async function main() {
  await runMigrations();
  const server = createApp().listen(config.PORT, () => {
    console.log(`Habit Sphere API em http://localhost:${config.PORT}`);
  });

  async function shutdown() {
    server.close();
    await Promise.allSettled([pool.end(), closeCache()]);
    process.exit(0);
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
