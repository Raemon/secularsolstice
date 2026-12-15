import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';

/** Null if the request's session belongs to an admin, otherwise the error response to return. */
export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  return null;
}

/** Who a new song, version or program is credited to: the session's user. Only admins may credit someone else
 *  (the body's createdBy), e.g. when importing another person's work. */
export async function authorOf(request: Request, requested: unknown): Promise<string | null> {
  const user = await getSessionUser(request);
  if (user?.isAdmin && typeof requested === 'string' && requested.trim()) return requested.trim();
  return user?.username ?? null;
}
