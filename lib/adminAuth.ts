import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';

/** Null if the request's session belongs to an admin, otherwise the error response to return. */
export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  return null;
}
