import { NextResponse } from 'next/server';
import { restoreVersion } from '@/lib/songsRepository';
import { getSessionUser } from '@/lib/session';
import { serverError } from '@/lib/apiErrors';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user?.username) {
    return NextResponse.json({ error: 'Must be logged in to restore a version' }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const version = await restoreVersion(id, user.username);
    return NextResponse.json({ version });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('not found')) return NextResponse.json({ error: 'Version not found' }, { status: 404 });
    if (message.includes('already the current')) return NextResponse.json({ error: message }, { status: 409 });
    return serverError('Failed to restore version', error);
  }
}
