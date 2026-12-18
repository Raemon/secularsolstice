import { NextResponse } from 'next/server';
import { listSongsWithAllVersions } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const songs = await listSongsWithAllVersions();
    return NextResponse.json({ songs });
  } catch (error) {
    return serverError('Failed to export songs', error);
  }
}

