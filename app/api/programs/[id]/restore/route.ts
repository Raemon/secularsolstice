import { NextResponse } from 'next/server';
import { getProgramById, restoreProgramVersion } from '@/lib/programsRepository';
import { getSessionUser } from '@/lib/session';

// Copies an old program version forward as the newest one; nothing is overwritten.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { programVersionId } = await request.json();
    if (typeof programVersionId !== 'string' || !programVersionId) {
      return NextResponse.json({ error: 'programVersionId is required' }, { status: 400 });
    }
    const user = await getSessionUser(request);
    if (!user?.username) {
      return NextResponse.json({ error: 'Must be logged in to restore a version' }, { status: 401 });
    }
    const existing = await getProgramById(id);
    if (existing?.locked && !user.isAdmin && existing.createdBy !== user.username) {
      return NextResponse.json({ error: 'Program is locked' }, { status: 403 });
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
