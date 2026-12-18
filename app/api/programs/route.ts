import { NextResponse } from 'next/server';
import { authorOf } from '@/lib/adminAuth';
import { createProgram, listProgramsForViewer } from '@/lib/programsRepository';
import { serverError } from '@/lib/apiErrors';
import { getSessionUser } from '@/lib/session';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const programs = await listProgramsForViewer({
      includeArchived: searchParams.get('includeArchived') === '1',
      viewer: await getSessionUser(request),
      openProgramId: searchParams.get('programId'),
    });
    return NextResponse.json({ programs });
  } catch (error) {
    return serverError('Failed to load programs', error, { logDetails: true });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
    const createdBy = await authorOf(request, body.createdBy);
    const isSubprogram = body.isSubprogram === true;
    const draft = body.draft === true;
    if (!rawTitle) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 });
    }
    const program = await createProgram(rawTitle, createdBy, isSubprogram, false, undefined, undefined, draft);
    return NextResponse.json({ program });
  } catch (error) {
    return serverError('Failed to create program', error, { logDetails: true });
  }
}












