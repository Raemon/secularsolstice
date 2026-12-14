import { NextResponse } from 'next/server';

/** scripts/assertNotProduction.ts compares this with a database URL's host name: change both together. */
export async function GET() {
  const dbUrl = process.env.DATABASE_URL || '';
  const dbId = dbUrl.split('@').pop();
  return  NextResponse.json({ dbId: dbId?.split('.')[0] });

}
