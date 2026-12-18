import { NextResponse } from 'next/server';
import { listAllVersionsWithSongTitles } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';
import { getSessionUser } from '@/lib/session';

export async function GET(request: Request) {
  try {
    const versions = await listAllVersionsWithSongTitles(await getSessionUser(request));
    return NextResponse.json({ versions });
  } catch (error) {
    return serverError('Failed to load song versions', error, { logDetails: true });
  }
}

