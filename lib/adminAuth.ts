import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/session';
import { anonymousCallerName } from '@/lib/assistant/aiIdentity';

/** Null if the request's session belongs to an admin, otherwise the error response to return. */
export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  return null;
}

/** Who a new song, version or program is credited to: the session's user. Only admins may credit someone else
 *  (the body's createdBy), e.g. when importing another person's work. A caller with no session is credited as an AI
 *  account (see anonymousCallerName), so agents can write without signing up and still stand out in the changelogs. */
export async function authorOf(request: Request, requested: unknown): Promise<string> {
  const user = await getSessionUser(request);
  if (user?.isAdmin && typeof requested === 'string' && requested.trim()) return requested.trim();
  // A person whose session has no username yet gets '' (routes that need a name reject it), not an AI's name
  return user ? (user.username ?? '') : anonymousCallerName(request, requested);
}
