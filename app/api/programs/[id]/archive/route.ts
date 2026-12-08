import { NextResponse } from 'next/server';
import { archiveProgram, getProgramById } from '@/lib/programsRepository';
import { getUsernameById } from '@/lib/usersRepository';
import { getSessionUserId } from '@/lib/session';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) return NextResponse.json({ error: 'Must be logged in' }, { status: 401 });
    const program = await getProgramById(id);
    if (program?.locked) return NextResponse.json({ error: 'Program is locked' }, { status: 403 });
    const username = await getUsernameById(sessionUserId);
    return NextResponse.json({ program: await archiveProgram(id, username) });
  } catch (error) {
    console.error('Failed to archive program:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const status = errorMessage.includes('not found') ? 404 : 500;
    return NextResponse.json({
      error: errorMessage.includes('not found') ? 'Program not found' : 'Failed to archive program',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined,
    }, { status });
  }
}
