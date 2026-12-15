import { NextResponse } from 'next/server';
import { createVersionWithLineage, getVersionById, mergeVersionRenderedContent } from '@/lib/songsRepository';
import { processVersionLilypondIfNeeded } from '@/lib/savedConversions';
import type { RenderedContent } from '@/lib/songsRepository';
import { authorOf } from '@/lib/adminAuth';
import { isBlobStorageUrl } from '@/lib/blobUtils';
import { CONVERSION_KINDS, conversionUrlKey } from '@/lib/conversionKinds';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { songId, label, content, audioUrl, slidesMovieUrl, slideMovieStart, playMovieAudio, listArchived, bpm, transpose, previousVersionId, renderedContent, slideCredits, programCredits, blobUrl } = body;
    
    if (!songId || !label) {
      return NextResponse.json({ error: 'songId and label are required' }, { status: 400 });
    }

    // The author is whoever's session this is; only admins may name someone else
    const createdBy = (await authorOf(request, body.createdBy)) ?? '';
    if (createdBy.length < 3) {
      return NextResponse.json({ error: 'Please set your username (at least 3 characters) before creating versions' }, { status: 400 });
    }

    if (blobUrl && (typeof blobUrl !== 'string' || !isBlobStorageUrl(blobUrl))) {
      return NextResponse.json({ error: 'blobUrl must be a file uploaded to this site' }, { status: 400 });
    }

    // Clients that don't send listArchived (assistant tools, bulk create) keep the archive status of the file they're editing
    const inheritListArchived = async () => {
      if (!previousVersionId) return false;
      const previous = await getVersionById(previousVersionId);
      return previous !== null && previous.label === label && previous.listArchived;
    };

    const newVersion = await createVersionWithLineage({
      songId,
      label,
      content: content ?? null,
      audioUrl: audioUrl ?? null,
      slidesMovieUrl: slidesMovieUrl ?? null,
      slideMovieStart: slideMovieStart ?? null,
      playMovieAudio: playMovieAudio ?? false,
      listArchived: listArchived ?? await inheritListArchived(),
      bpm: bpm ?? null,
      transpose: transpose ?? null,
      previousVersionId: previousVersionId ?? null,
      createdBy,
      slideCredits: slideCredits ?? null,
      programCredits: programCredits ?? null,
      blobUrl: blobUrl ?? null,
    });

    // Pre-rendered chordmark HTML from the client is kept (it is sanitized when shown); saved-conversion URLs and
    // LilyPond SVGs are only ever written by the server, so a client can't point other people's browsers elsewhere.
    const clientRendered = renderedContent && typeof renderedContent === 'object'
      ? Object.fromEntries(Object.entries(renderedContent as RenderedContent).filter(([key, value]) =>
          typeof value === 'string' && key !== 'lilypond' && !CONVERSION_KINDS.some(kind => key === conversionUrlKey(kind))))
      : {};
    if (Object.keys(clientRendered).length > 0) {
      await mergeVersionRenderedContent(newVersion.id, clientRendered);
      processVersionLilypondIfNeeded(newVersion.id).catch(err => console.error('[versions/route] Background lilypond processing failed:', err));
      return NextResponse.json({ version: { ...newVersion, renderedContent: clientRendered } });
    }

    // Process lilypond in background (don't await to avoid slowing response)
    processVersionLilypondIfNeeded(newVersion.id).catch(err => console.error('[versions/route] Background lilypond processing failed:', err));

    return NextResponse.json({ version: newVersion });
  } catch (error) {
    console.error('Failed to create version:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error('Error details:', { errorMessage, errorStack, hasDatabaseUrl: !!process.env.DATABASE_URL });
    return NextResponse.json({ 
      error: 'Failed to create version',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
    }, { status: 500 });
  }
}
