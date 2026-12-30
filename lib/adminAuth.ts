import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { anonymousCallerActor } from '@/lib/assistant/aiIdentity';
import { hasReservedMarker } from '@/lib/reservedUsernames';

/** Null if the request's session belongs to an admin, otherwise the error response to return. */
export async function requireAdmin(request: Request): Promise<NextResponse | null> {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  return null;
}

/** Who a change to a song or program is credited to. `username` is what goes in created_by. */
export type WriteActor = { userId: string; username: string; isAi: boolean };

/** Who is making this request, for every route that writes a song or program. Decided here, on the server, and
 *  never taken from the request body:
 *  - a session that logged in with a password or Google is that person;
 *  - a session of one of the server's own AI accounts (how the assistant and MCP tools call the API) is that account;
 *  - anything else gets an AI account, whose name ends in " [AI]": a caller with no session (a script, an agent using
 *    the REST API) and also a browser's guest session, which anyone can obtain and so proves nothing. `claimedName`
 *    only fills in the "for whom" part of that account's name.
 *  Votes and comments don't go through this: they belong to the session's own account, guests included. */
export async function actorOf(request: Request, claimedName?: unknown): Promise<WriteActor> {
  const user = await getSessionUser(request);
  const loggedIn = user && (user.credentials.password_hash !== null || user.credentials.google_sub !== null);
  if (user?.username && (loggedIn || user.isAi)) return { userId: user.id, username: user.username, isAi: user.isAi };
  const ai = await anonymousCallerActor(request, claimedName ?? user?.username);
  return { userId: ai.userId, username: ai.username, isAi: true };
}

/** The created_by for a new song, version or program: the caller (see actorOf). Only admins may credit someone else
 *  (the body's createdBy), e.g. when importing another person's work: either an existing account by its exact name, or
 *  a name without the brackets that mark automated accounts, so not even an admin can make up an "[AI]" author or
 *  dress one up as a person. */
export async function authorOf(request: Request, requested: unknown): Promise<string> {
  const user = await getSessionUser(request);
  const name = typeof requested === 'string' ? requested.trim() : '';
  if (user?.isAdmin && name) {
    if (!hasReservedMarker(name)) return name;
    const existing = await sql`SELECT 1 FROM users WHERE username = ${name}`;
    if (existing.length > 0) return name;
  }
  return (await actorOf(request, requested)).username;
}
