import path from 'path';
import fs from 'fs/promises';
import { generateSchemaSnapshot } from './generateSchemaSnapshot';
import { assertDatabaseUrl, ensureMigrationsTable, ensureSchema, getSqlClient, loadEnvFiles, sha256, splitSqlStatements, type SqlClient } from './dbScriptUtils';

const getAppliedMigrations = async (sql: SqlClient) => {
  const rows = await sql`select filename, checksum from schema_migrations order by filename;` as unknown as { filename: string, checksum: string }[];
  const byFilename: Record<string, string> = {};
  for (const row of rows) {
    byFilename[row.filename] = row.checksum;
  }
  return byFilename;
};

const runMigrations = async () => {
  loadEnvFiles();
  assertDatabaseUrl('run migrations');
  const sql = await getSqlClient();
  await ensureSchema(sql);
  await ensureMigrationsTable(sql);
  const applied = await getAppliedMigrations(sql);
  const migrationsDir = path.resolve(process.cwd(), 'db/migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.log('No migrations to run.');
    return;
  }

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const fileContents = (await fs.readFile(filePath, 'utf-8')).trim();
    const checksum = sha256(fileContents);

    if (applied[file]) {
      if (applied[file] !== checksum) {
        throw new Error(`Migration ${file} was already applied, but its contents have changed.`);
      }
      console.log(`Skipping already-applied migration ${file}`);
      continue;
    }

    if (!fileContents) {
      console.log(`Skipping empty migration ${file}`);
      continue;
    }

    console.log(`Running migration ${file}...`);
    const statements = splitSqlStatements(fileContents).map(statement => sql`${sql.unsafe(`${statement};`)}`);
    const record = sql`insert into schema_migrations (filename, checksum) values (${file}, ${checksum});`;
    if (/\bconcurrently\b/i.test(fileContents)) {
      // Postgres refuses CREATE INDEX CONCURRENTLY inside a transaction, so these run one by one
      for (const statement of statements) await statement;
      await record;
    } else {
      // All or nothing: a failure partway leaves the database as it was, and the migration unrecorded
      await sql.transaction([...statements, record]);
    }
    console.log(`Finished migration ${file}`);
  }

  console.log('All migrations complete.');
  await generateSchemaSnapshot();
};

runMigrations().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
