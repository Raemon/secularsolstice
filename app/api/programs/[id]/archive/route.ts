import { NextResponse } from 'next/server';
import { archiveProgram } from '@/lib/programsRepository';
import { getUsernameById } from '@/lib/usersRepository';
import { getSessionUserId } from '@/lib/session';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const username = await getUsernameById(await getSessionUserId());
    const program = await archiveProgram(id, username);
    return NextResponse.json({ program });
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
