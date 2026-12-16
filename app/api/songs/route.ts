import { NextResponse } from 'next/server';
import { authorOf } from '@/lib/adminAuth';
import { createSong, findVersionBySongTitleAndLabel, listSongsWithVersions, listSongsWithVersionsPaginated, createVersionWithLineage } from '@/lib/songsRepository';

// Serve from cache and revalidate in the background so a stale list never
// blocks navigation. `public` is fine while the corpus is public.
const LIST_CACHE_CONTROL = 'public, s-maxage=15, stale-while-revalidate=60';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const songTitle = searchParams.get('song');
    const fileLabel = searchParams.get('file');

    if (songTitle && fileLabel) {
      const version = await findVersionBySongTitleAndLabel(songTitle, fileLabel);
      if (!version) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }
      if (version.audioUrl) {
        return NextResponse.json({ audioUrl: version.audioUrl });
      }
      if (!version.content) {
        return NextResponse.json({ error: 'No content available' }, { status: 404 });
      }
      return NextResponse.json({ content: version.content });
    }

    // Support pagination with limit/offset
    const limitParam = searchParams.get('limit');
    const offsetParam = searchParams.get('offset');
    const excludeIdsParam = searchParams.get('excludeIds');
    const maxVersionsParam = searchParams.get('maxVersions');
    if (limitParam !== null || offsetParam !== null || maxVersionsParam !== null) {
      const limit = limitParam ? parseInt(limitParam, 10) : undefined;
      const offset = offsetParam ? parseInt(offsetParam, 10) : 0;
      const excludeIds = excludeIdsParam ? excludeIdsParam.split(',').filter(Boolean) : [];
      const maxVersions = maxVersionsParam ? parseInt(maxVersionsParam, 10) : undefined;
      const result = await listSongsWithVersionsPaginated({ limit, offset, excludeIds, maxVersions, includeArchived: searchParams.get('includeArchived') === '1' });
      return NextResponse.json(result, { headers: { 'Cache-Control': LIST_CACHE_CONTROL } });
    }

    const songs = await listSongsWithVersions();
    return NextResponse.json({ songs }, { headers: { 'Cache-Control': LIST_CACHE_CONTROL } });
  } catch (error) {
    console.error('Failed to load songs from database:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error('Error details:', { errorMessage, errorStack, hasDatabaseUrl: !!process.env.DATABASE_URL });
    return NextResponse.json({ 
      error: 'Failed to load songs',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const createdBy = await authorOf(request, body.createdBy);
    const { title, versionLabel, tags, content, slideCredits, programCredits, readme } = body;
    const optionalText = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
    
    if (!title || typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    
    const song = await createSong(title.trim(), createdBy, tags);
    
    let version = null;
    if (versionLabel && typeof versionLabel === 'string' && versionLabel.trim()) {
      version = await createVersionWithLineage({
        songId: song.id,
        label: versionLabel.trim(),
        content: optionalText(content),
        createdBy,
        slideCredits: optionalText(slideCredits),
        programCredits: optionalText(programCredits),
      });
    }
    
    const readmeContent = optionalText(readme);
    if (readmeContent) {
      await createVersionWithLineage({
        songId: song.id,
        label: 'README.md',
        content: readmeContent,
        createdBy,
        slideCredits: null,
        programCredits: null,
      });
    }

    return NextResponse.json({ song, version });
  } catch (error) {
    console.error('Failed to create song:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ 
      error: 'Failed to create song',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
    }, { status: 500 });
  }
}

