import path from 'path';
import { existsSync } from 'fs';
import dotenv from 'dotenv';
import crypto from 'crypto';

export const loadEnvFiles = () => {
  const envFiles = ['.env', '.env.local'];
  for (const file of envFiles) {
    const envPath = path.resolve(process.cwd(), file);
    if (existsSync(envPath)) {
      dotenv.config({ path: envPath, override: true });
    }
  }
};

/** `action` completes "Cannot ...", e.g. 'run migrations'. */
export const assertDatabaseUrl = (action: string) => {
  if (!process.env.DATABASE_URL) {
    throw new Error(`DATABASE_URL is not set. Cannot ${action}.`);
  }
};

// Imported lazily so lib/db reads DATABASE_URL after loadEnvFiles.
export const getSqlClient = async () => {
  const module = await import('../lib/db');
  return module.default;
};

export type SqlClient = Awaited<ReturnType<typeof getSqlClient>>;

export const ensureSchema = async (sql: SqlClient) => {
  await sql`create schema if not exists public;`;
  await sql`set search_path to public;`;
};

export const ensureMigrationsTable = async (sql: SqlClient) => {
  await sql`create table if not exists schema_migrations (
    filename text primary key,
    checksum text not null,
    applied_at timestamptz not null default now()
  );`;
};

export const sha256 = (input: string) => {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
};

export const splitSqlStatements = (sqlText: string) => {
  const statements: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inLineComment = false;
  let inBlockComment = false;
  let dollarTag: string | null = null;

  const startsWithAt = (idx: number, needle: string) => sqlText.slice(idx, idx + needle.length) === needle;

  for (let i = 0; i < sqlText.length; i += 1) {
    const ch = sqlText[i];
    const next = i + 1 < sqlText.length ? sqlText[i + 1] : '';

    if (inLineComment) {
      current += ch;
      if (ch === '\n') {
        inLineComment = false;
      }
      continue;
    }

    if (inBlockComment) {
      current += ch;
      if (ch === '*' && next === '/') {
        current += next;
        i += 1;
        inBlockComment = false;
      }
      continue;
    }

    if (!inSingleQuote && !inDoubleQuote && !dollarTag) {
      if (ch === '-' && next === '-') {
        current += ch + next;
        i += 1;
        inLineComment = true;
        continue;
      }
      if (ch === '/' && next === '*') {
        current += ch + next;
        i += 1;
        inBlockComment = true;
        continue;
      }
    }

    if (!inSingleQuote && !inDoubleQuote) {
      if (dollarTag) {
        if (startsWithAt(i, dollarTag)) {
          current += dollarTag;
          i += dollarTag.length - 1;
          dollarTag = null;
          continue;
        }
        current += ch;
        continue;
      }

      if (ch === '$') {
        let j = i + 1;
        while (j < sqlText.length) {
          const c = sqlText[j];
          if (c === '$') {
            const tag = sqlText.slice(i, j + 1);
            current += tag;
            i = j;
            dollarTag = tag;
            break;
          }
          if (!/[A-Za-z0-9_]/.test(c)) {
            break;
          }
          j += 1;
        }
        if (dollarTag) {
          continue;
        }
      }
    }

    if (!dollarTag) {
      if (!inDoubleQuote && ch === '\'' && !inSingleQuote) {
        inSingleQuote = true;
        current += ch;
        continue;
      }
      if (inSingleQuote && ch === '\'') {
        if (next === '\'') {
          current += ch + next;
          i += 1;
          continue;
        }
        inSingleQuote = false;
        current += ch;
        continue;
      }

      if (!inSingleQuote && ch === '"' && !inDoubleQuote) {
        inDoubleQuote = true;
        current += ch;
        continue;
      }
      if (inDoubleQuote && ch === '"') {
        inDoubleQuote = false;
        current += ch;
        continue;
      }
    }

    if (!inSingleQuote && !inDoubleQuote && !dollarTag && ch === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const trimmed = current.trim();
  if (trimmed) {
    statements.push(trimmed);
  }
  return statements;
};
