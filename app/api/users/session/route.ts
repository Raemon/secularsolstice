import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { clearSessionCookie, getSessionUserId, setSessionCookie } from '@/lib/session';

export async function POST(request: NextRequest) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return NextResponse.json({ error: 'Expected JSON' }, { status: 415 });
  try {
    const sessionUserId = await getSessionUserId();
    const { userId } = await request.json();
    const isDev = process.env.NODE_ENV === 'development';
    const id = (isDev && userId) || sessionUserId || userId || null;
    const rows = await sql`SELECT id, username, created_at, performed_program_ids, is_admin AND password_hash IS NOT NULL AS is_admin, ever_set_username, password_hash IS NULL AND is_admin IS NOT TRUE AS passwordless FROM users WHERE id = ${id}`;
    const { passwordless, ...user } = rows[0] ?? {};
    if (!rows.length || !(isDev || id === sessionUserId || passwordless)) {
      return clearSessionCookie(NextResponse.json({ error: 'Not logged in' }, { status: 401 }));
    }
    return setSessionCookie(NextResponse.json(user), user.id);
  } catch {
    return clearSessionCookie(NextResponse.json({ error: 'Not logged in' }, { status: 401 }));
  }
}

export async function DELETE() {
  return clearSessionCookie(NextResponse.json({ success: true }));
}
