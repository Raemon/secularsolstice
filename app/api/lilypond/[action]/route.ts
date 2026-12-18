import { NextResponse } from 'next/server';
import { lilypondServerHeaders, getConfiguredLilypondServerUrl } from '@/lib/lilypondServerClient';

// The browser's way to the LilyPond server, which only accepts requests carrying LILYPOND_SERVER_SECRET.
// Anyone can still save a LilyPond file and have it converted, so this is a choke point, not a security boundary:
// the server itself is what has to be contained (see lilypond-server/Dockerfile).

export const maxDuration = 300;

const ACTIONS = new Set(['convert', 'convert-midi', 'convert-mscz', 'check']);

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  if (!ACTIONS.has(action)) return NextResponse.json({ error: 'Unknown action' }, { status: 404 });
  const serverUrl = getConfiguredLilypondServerUrl();
  if (!serverUrl) return NextResponse.json({ error: 'No LilyPond server configured' }, { status: 503 });

  const contentType = request.headers.get('content-type');
  const response = await fetch(`${serverUrl}/${action}`, {
    method: 'POST',
    headers: { ...lilypondServerHeaders(), ...(contentType ? { 'Content-Type': contentType } : {}) },
    body: await request.arrayBuffer(),
  });
  return new NextResponse(response.body, {
    status: response.status,
    headers: { 'Content-Type': response.headers.get('content-type') ?? 'application/octet-stream' },
  });
}
