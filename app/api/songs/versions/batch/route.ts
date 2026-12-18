import { NextResponse } from 'next/server';
import { getVersionsByIds, SongVersionRecord } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { versionIds } = body;
    
    if (!Array.isArray(versionIds)) {
      return NextResponse.json({ error: 'versionIds must be an array' }, { status: 400 });
    }
    
    const versions = await getVersionsByIds(versionIds);
    
    const versionsMap: Record<string, SongVersionRecord> = {};
    versions.forEach(version => {
      versionsMap[version.id] = version;
    });
    
    return NextResponse.json({ versions: versionsMap });
  } catch (error) {
    return serverError('Failed to load versions', error, { log: 'Failed to load versions batch' });
  }
}

