// Aplica as migrações de sql/migrations em ordem, uma única vez cada (tabela schema_migrations).
//   npm run migrate   — manual
// A API também chama runMigrations() ao iniciar, então um banco vazio sobe pronto.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import mysql from 'mysql2/promise';
import { config } from './config';

export async function runMigrations(log: (msg: string) => void = console.log): Promise<string[]> {
  const conn = await mysql.createConnection({
    uri: config.DATABASE_URL,
    multipleStatements: true,
    allowPublicKeyRetrieval: config.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  });
  const done: string[] = [];
  try {
    // evita duas instâncias migrando ao mesmo tempo
    await conn.query("SELECT GET_LOCK('habit_sphere_migrate', 30)");
    await conn.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) NOT NULL PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ENGINE=InnoDB',
    );
    const [rows] = await conn.query('SELECT name FROM schema_migrations');
    const applied = new Set((rows as { name: string }[]).map((r) => r.name));
    const dir = join(__dirname, '..', 'sql', 'migrations');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      if (applied.has(file)) continue;
      log(`Aplicando migração ${file}…`);
      await conn.query(readFileSync(join(dir, file), 'utf8'));
      await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
      done.push(file);
    }
    await conn.query("SELECT RELEASE_LOCK('habit_sphere_migrate')");
  } finally {
    await conn.end();
  }
  return done;
}

if (require.main === module) {
  runMigrations()
    .then((done) => console.log(done.length ? 'Schema atualizado.' : 'Schema já está atualizado.'))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
