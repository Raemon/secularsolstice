import { NextResponse } from 'next/server';
import { createVersionWithLineage, getVersionById, updateVersionRenderedContent } from '@/lib/songsRepository';
import { processVersionLilypondIfNeeded } from '@/lib/lilypondRenderer';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { songId, label, content, audioUrl, slidesMovieUrl, slideMovieStart, playMovieAudio, listArchived, bpm, transpose, previousVersionId, createdBy, renderedContent, slideCredits, programCredits, blobUrl } = body;
    
    if (!songId || !label) {
      return NextResponse.json({ error: 'songId and label are required' }, { status: 400 });
    }

    if (!createdBy || typeof createdBy !== 'string' || createdBy.trim().length < 3) {
      return NextResponse.json({ error: 'createdBy is required and must be at least 3 characters' }, { status: 400 });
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
      createdBy: createdBy.trim(),
      slideCredits: slideCredits ?? null,
      programCredits: programCredits ?? null,
      blobUrl: blobUrl ?? null,
    });

    // If client provided pre-rendered content, save it
    if (renderedContent && Object.keys(renderedContent).length > 0) {
      await updateVersionRenderedContent(newVersion.id, renderedContent);
      // Still try to process lilypond in background if not already rendered
      if (!renderedContent.lilypond) {
        processVersionLilypondIfNeeded(newVersion.id).catch(err => console.error('[versions/route] Background lilypond processing failed:', err));
      }
      return NextResponse.json({ version: { ...newVersion, renderedContent } });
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
