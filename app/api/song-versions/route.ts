import { NextResponse } from 'next/server';
import { listAllVersionsWithSongTitles } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';

export async function GET() {
  try {
    const versions = await listAllVersionsWithSongTitles();
    return NextResponse.json({ versions });
  } catch (error) {
    return serverError('Failed to load song versions', error, { logDetails: true });
  }
}

