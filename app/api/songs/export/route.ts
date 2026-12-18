import { NextResponse } from 'next/server';
import { listSongsWithAllVersions } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';
import { getSessionUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const songs = await listSongsWithAllVersions(await getSessionUser(request));
    return NextResponse.json({ songs });
  } catch (error) {
    return serverError('Failed to export songs', error);
  }
}

