import { NextRequest, NextResponse } from 'next/server';
import { resolveActor } from '@/lib/assistant/actor';
import { createToken, getSessionUser } from '@/lib/session';

/** A token that lets an MCP client act as the logged-in user. */
export async function POST(request: NextRequest) {
  const sessionUser = await getSessionUser(request);
  if (!sessionUser) return NextResponse.json({ error: 'Log in to use Claude.' }, { status: 401 });
  const actor = await resolveActor(sessionUser.id);
  if ('error' in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  return NextResponse.json({ token: createToken(actor.userId, 'mcp', sessionUser.credentials) }, { headers: { 'Cache-Control': 'no-store' } });
}
