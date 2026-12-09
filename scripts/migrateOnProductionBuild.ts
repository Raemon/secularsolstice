// Runs before `next build`. Vercel production deploys apply pending migrations, so merged code never runs against an
// older schema; previews and local builds skip it, since they may share the production database.

if (process.env.VERCEL_ENV === 'production') {
  console.log('Production build: running database migrations.');
  void import('./runMigrations');
} else {
  console.log(`Skipping database migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}).`);
}
