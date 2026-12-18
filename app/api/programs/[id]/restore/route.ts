import { NextResponse } from 'next/server';
import { restoreProgramVersion } from '@/lib/programsRepository';
import { authorizeProgramWrite } from '@/lib/programAuth';
import { serverError } from '@/lib/apiErrors';

// Copies an old program version forward as the newest one; nothing is overwritten.
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const programVersionId = body?.programVersionId;
  if (typeof programVersionId !== 'string' || !programVersionId) {
    return NextResponse.json({ error: 'programVersionId is required' }, { status: 400 });
  }
  try {
    const auth = await authorizeProgramWrite(request, id);
    if (auth.error) return auth.error;
    if (!auth.user?.username) {
      return NextResponse.json({ error: 'Must be logged in to restore a version' }, { status: 401 });
    }
    // Matches PATCH: even its owner must unlock a program before its contents can change.
    if (auth.program.locked) {
      return NextResponse.json({ error: 'Unlock the program to restore an older version' }, { status: 403 });
    }
    const program = await restoreProgramVersion(id, programVersionId, auth.user.username);
    return NextResponse.json({ program });
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ error: 'Program version not found' }, { status: 404 });
    }
    return serverError('Failed to restore program version', error);
  }
}
