import { NextResponse } from 'next/server';
import { authorOf } from '@/lib/adminAuth';
import { createSong, findVersionBySongTitleAndLabel, listSongsWithVersions, listSongsWithVersionsPaginated, createVersionWithLineage } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';
import { getSessionUser } from '@/lib/session';

// Serve from cache and revalidate in the background so a stale list never
// blocks navigation. Only logged-out lists are shared: a logged-in one can hold
// the viewer's own drafts, so it must not be cached for anyone else.
const PUBLIC_LIST_CACHE_CONTROL = 'public, s-maxage=15, stale-while-revalidate=60';
const listHeaders = (viewer: unknown) => ({ 'Cache-Control': viewer ? 'private, no-store' : PUBLIC_LIST_CACHE_CONTROL, Vary: 'Cookie' });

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

    const viewer = await getSessionUser(request);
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
      const result = await listSongsWithVersionsPaginated({ limit, offset, excludeIds, maxVersions, includeArchived: searchParams.get('includeArchived') === '1', viewer });
      return NextResponse.json(result, { headers: listHeaders(viewer) });
    }

    const songs = await listSongsWithVersions(viewer);
    return NextResponse.json({ songs }, { headers: listHeaders(viewer) });
  } catch (error) {
    return serverError('Failed to load songs', error, { log: 'Failed to load songs from database', logDetails: true });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const createdBy = await authorOf(request, body.createdBy);
    const { title, versionLabel, tags, content, slideCredits, programCredits, readme, draft } = body;
    const optionalText = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
    
    if (!title || typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    
    const song = await createSong(title.trim(), createdBy, tags, draft === true);
    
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
    return serverError('Failed to create song', error);
  }
}

