const PRODUCTION_DB_ID_URL = 'https://www.secularsolstice.com/api/db-id';

const withoutPooler = (dbId: string) => dbId.toLowerCase().replace(/-pooler$/, '');

/** Throws if DATABASE_URL is the database the live site uses, or if that can't be found out. */
export const assertNotProduction = async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set.');
  const targetDbId = new URL(databaseUrl).hostname.split('.')[0];

  const response = await fetch(PRODUCTION_DB_ID_URL, { cache: 'no-store' }).catch(() => null);
  const productionDbId: unknown = response?.ok ? (await response.json().catch(() => null))?.dbId : null;
  if (typeof productionDbId !== 'string' || !productionDbId) {
    throw new Error(`Could not check which database is production (${PRODUCTION_DB_ID_URL}), so refusing to continue.`);
  }
  if (withoutPooler(targetDbId) === withoutPooler(productionDbId)) {
    throw new Error('DATABASE_URL is the production database. Point it at a development database first.');
  }
};
