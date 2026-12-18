import path from 'path';
import fs from 'fs/promises';
import { assertDatabaseUrl, ensureMigrationsTable, ensureSchema, getSqlClient, loadEnvFiles, sha256, splitSqlStatements, type SqlClient } from './dbScriptUtils';

const assertDatabaseLooksEmpty = async (sql: SqlClient) => {
  const rows = await sql`select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE';` as unknown as { table_name: string }[];
  const nonMigrationsTables = rows.map(r => r.table_name).filter(t => t !== 'schema_migrations');
  if (nonMigrationsTables.length > 0) {
    throw new Error(`Refusing to bootstrap: database already has tables: ${nonMigrationsTables.sort().join(', ')}`);
  }
};

const runSqlFile = async (sql: SqlClient, filePath: string) => {
  const fileContents = (await fs.readFile(filePath, 'utf-8')).trim();
  if (!fileContents) {
    return;
  }
  const statements = splitSqlStatements(fileContents);
  for (const statement of statements) {
    await sql`${sql.unsafe(`${statement};`)}`;
  }
};

const markAllMigrationsApplied = async (sql: SqlClient) => {
  const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const fileContents = (await fs.readFile(filePath, 'utf-8')).trim();
    const checksum = sha256(fileContents);
    await sql`insert into schema_migrations (filename, checksum) values (${file}, ${checksum}) on conflict (filename) do nothing;`;
  }
};

const bootstrapDb = async () => {
  loadEnvFiles();
  assertDatabaseUrl('bootstrap database');
  const sql = await getSqlClient();
  await ensureSchema(sql);
  await ensureMigrationsTable(sql);
  await assertDatabaseLooksEmpty(sql);

  console.log('Bootstrapping schema from db/schema.sql...');
  await runSqlFile(sql, path.resolve(process.cwd(), 'db/schema.sql'));
  await markAllMigrationsApplied(sql);
  console.log('Bootstrap complete.');
};

bootstrapDb().catch((error) => {
  console.error('Bootstrap failed:', error);
  process.exit(1);
});
