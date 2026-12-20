import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

// Load .env manually if DATABASE_URL isn't already in process.env
const envPath = path.join(serverRoot, '.env');
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const dbUrl = process.env.DATABASE_URL || 'file:./dev.db';
const isSqlite = dbUrl.startsWith('file:');
const pgSchemaPath = path.join(serverRoot, 'prisma', 'schema.prisma');
const sqliteSchemaPath = path.join(serverRoot, 'prisma', 'schema.sqlite.prisma');

let activeSchema = pgSchemaPath;
if (isSqlite) {
  const pgContent = fs.readFileSync(pgSchemaPath, 'utf8');
  const sqliteContent = pgContent.replace(
    'provider = "postgresql"',
    'provider = "sqlite"',
  );
  fs.writeFileSync(sqliteSchemaPath, sqliteContent, 'utf8');
  activeSchema = sqliteSchemaPath;
}

const action = process.argv[2] || 'generate';
const cmd =
  action === 'push'
    ? `npx prisma db push --schema="${activeSchema}" --skip-generate`
    : `npx prisma generate --schema="${activeSchema}"`;

console.log(`[prisma-sync] Mode: ${isSqlite ? 'SQLite (local/test)' : 'PostgreSQL (Supabase/Prod)'}`);
console.log(`[prisma-sync] Running: ${cmd}`);
execSync(cmd, { cwd: serverRoot, stdio: 'inherit', env: { ...process.env, DATABASE_URL: dbUrl } });
