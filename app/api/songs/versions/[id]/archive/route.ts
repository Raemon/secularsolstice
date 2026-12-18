import { NextResponse } from 'next/server';
import { setFileArchived } from '@/lib/songsRepository';
import { authorOf } from '@/lib/adminAuth';
import { serverError } from '@/lib/apiErrors';

/** Archives the file this version belongs to (or unarchives it, with {archived: false}) by saving a new version of it.
 *  Anyone may, as with any other edit: it is undone the same way, and the new version says who did it. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    if (body.archived !== undefined && typeof body.archived !== 'boolean') {
      return NextResponse.json({ error: 'archived must be a boolean' }, { status: 400 });
    }
    const createdBy = await authorOf(request, body.createdBy);
    if (createdBy.length < 3) {
      return NextResponse.json({ error: 'Please set your username (at least 3 characters) before archiving versions' }, { status: 400 });
    }
    const version = await setFileArchived(id, body.archived ?? true, createdBy);
    return NextResponse.json({ version });
  } catch (error) {
    if (error instanceof Error && error.message.includes('not found')) return NextResponse.json({ error: 'Version not found' }, { status: 404 });
    return serverError('Failed to archive version', error, { logDetails: true });
  }
}
