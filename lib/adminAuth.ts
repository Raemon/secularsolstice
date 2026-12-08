import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { getSessionUserId } from '@/lib/session';

export async function requireAdmin(): Promise<NextResponse | null> {
  const requestingUserId = await getSessionUserId();
  if (!requestingUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const user = await sql`SELECT is_admin, password_hash IS NOT NULL AS has_password FROM users WHERE id = ${requestingUserId}`;
  if (user.length === 0 || !user[0].is_admin || !user[0].has_password) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  return null;
}


