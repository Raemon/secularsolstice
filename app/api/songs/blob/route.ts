import { NextRequest, NextResponse } from 'next/server';
import { blobTokenError, getSongBlobPrefix, putPublicBlob } from '@/lib/blobUtils';
import { storedFilename } from '@/lib/storedFilename';

const MAX_FILE_SIZE_MB = 4.5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const songId = formData.get('songId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({ error: `File size exceeds ${MAX_FILE_SIZE_MB}MB limit` }, { status: 400 });
    }

    const tokenError = blobTokenError();
    if (tokenError) return tokenError;

    const prefix = await getSongBlobPrefix(songId);
    const url = await putPublicBlob(`${prefix}/${storedFilename('blob', file.name)}`, file);
    return NextResponse.json({ url });
  } catch (error) {
    console.error('Error uploading blob:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
