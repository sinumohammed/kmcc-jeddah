// Runs in the Vercel build (vercel.json installCommand, from server/): applies new database migrations on PRODUCTION
// deploys only, so a merged change needs no hand-run `prisma migrate deploy`. A preview deploy (a branch, not main) never
// touches the database - KMCC has one database for everything. Outside Vercel it does nothing.
// Migrations need Neon's direct connection: DIRECT_URL, or DATABASE_URL without "-pooler".
const { execFileSync } = require('node:child_process');

if (process.env.VERCEL_ENV !== 'production') {
  console.log(`[migrate] skipped (${process.env.VERCEL_ENV || 'not on Vercel'}) - migrations run only on production deploys`);
  process.exit(0);
}
const url = process.env.DATABASE_URL;
if (!url) { console.error('[migrate] DATABASE_URL is not set'); process.exit(1); }
const env = { ...process.env, DIRECT_URL: process.env.DIRECT_URL || url.replace('-pooler.', '.') };
execFileSync('npx', ['prisma', 'migrate', 'deploy', '--schema', '../prisma/schema.prisma'], { stdio: 'inherit', env });
