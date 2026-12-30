import { NextResponse } from 'next/server';
import { restoreVersion } from '@/lib/songsRepository';
import { actorOf } from '@/lib/adminAuth';
import { serverError } from '@/lib/apiErrors';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const version = await restoreVersion(id, (await actorOf(request)).username);
    return NextResponse.json({ version });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('not found')) return NextResponse.json({ error: 'Version not found' }, { status: 404 });
    if (message.includes('already the current')) return NextResponse.json({ error: message }, { status: 409 });
    return serverError('Failed to restore version', error);
  }
}
