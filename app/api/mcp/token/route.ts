import { NextRequest, NextResponse } from 'next/server';
import { resolveActor } from '@/lib/assistant/actor';
import { createToken, getSessionUserId } from '@/lib/session';

/** A token that lets an MCP client act as the logged-in user. */
export async function POST(request: NextRequest) {
  const actor = await resolveActor(await getSessionUserId(request));
  if ('error' in actor) return NextResponse.json({ error: actor.error }, { status: actor.status });
  return NextResponse.json({ token: await createToken(actor.userId, 'mcp') }, { headers: { 'Cache-Control': 'no-store' } });
}
