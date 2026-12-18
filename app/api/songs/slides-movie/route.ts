import { NextRequest, NextResponse } from 'next/server';
import { blobTokenError, getSongBlobPrefix, putPublicBlob } from '@/lib/blobUtils';

const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const movieFile = formData.get('movie') as File | null;
    const songId = formData.get('songId') as string | null;

    if (!movieFile) {
      return NextResponse.json({ error: 'No movie file provided' }, { status: 400 });
    }

    if (movieFile.size > MAX_FILE_SIZE_BYTES) {
      const sizeMB = (movieFile.size / (1024 * 1024)).toFixed(1);
      return NextResponse.json({ error: `Movie file size (${sizeMB}MB) exceeds ${MAX_FILE_SIZE_MB}MB limit` }, { status: 400 });
    }

    const tokenError = blobTokenError();
    if (tokenError) return tokenError;

    const prefix = await getSongBlobPrefix(songId);
    const extension = movieFile.name.includes('.') ? movieFile.name.split('.').pop() : 'mp4';
    const url = await putPublicBlob(`${prefix}/slides-movie-${Date.now()}.${extension}`, movieFile);
    return NextResponse.json({ url });
  } catch (error) {
    console.error('Error uploading slides movie:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to upload slides movie';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
