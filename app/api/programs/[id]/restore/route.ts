import { NextResponse } from 'next/server';
import { getProgramById, restoreProgramVersion } from '@/lib/programsRepository';
import { getSessionUser } from '@/lib/session';

// Copies an old program version forward as the newest one; nothing is overwritten.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const programVersionId = body?.programVersionId;
  if (typeof programVersionId !== 'string' || !programVersionId) {
    return NextResponse.json({ error: 'programVersionId is required' }, { status: 400 });
  }
  const user = await getSessionUser(request);
  if (!user?.username) {
    return NextResponse.json({ error: 'Must be logged in to restore a version' }, { status: 401 });
  }
  try {
    const existing = await getProgramById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Program not found' }, { status: 404 });
    }
    // Matches PATCH: a locked program's contents can't change until it is unlocked.
    if (existing.locked) {
      return NextResponse.json({ error: 'Unlock the program to restore an older version' }, { status: 403 });
    }
    const program = await restoreProgramVersion(id, programVersionId, user.username);
    return NextResponse.json({ program });
  } catch (error) {
    console.error('Failed to restore program version:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const notFound = errorMessage.includes('not found');
    return NextResponse.json({ error: notFound ? 'Program version not found' : 'Failed to restore program version' }, { status: notFound ? 404 : 500 });
  }
}
