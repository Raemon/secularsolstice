import { NextResponse } from 'next/server';
import { getSavedConversion, mergeVersionRenderedContent } from '@/lib/songsRepository';
import type { RenderedContent, SavedConversionKey } from '@/lib/songsRepository';

const SAVED_CONVERSION_KEYS: readonly string[] = ['lilypond', 'lilypondMidi', 'musicXml'] satisfies SavedConversionKey[];

// ?key=<one of the above>: the saved conversion as a JSON string, or null if it hasn't been converted yet
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const key = new URL(request.url).searchParams.get('key') ?? '';
  if (!SAVED_CONVERSION_KEYS.includes(key)) {
    return NextResponse.json({ error: 'Unknown conversion key' }, { status: 400 });
  }
  try {
    const { id } = await context.params;
    return NextResponse.json({ value: await getSavedConversion(id, key as SavedConversionKey) });
  } catch (error) {
    console.error('Failed to load saved conversion:', error);
    return NextResponse.json({ error: 'Failed to load saved conversion' }, { status: 500 });
  }
}

export async function PATCH(_: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const body = await _.json();
    const { renderedContent } = body as { renderedContent: RenderedContent };
    
    if (!renderedContent || typeof renderedContent !== 'object') {
      return NextResponse.json({ error: 'renderedContent is required and must be an object' }, { status: 400 });
    }
    
    const updatedVersion = await mergeVersionRenderedContent(params.id, renderedContent);
    return NextResponse.json({ version: updatedVersion });
  } catch (error) {
    console.error('Failed to update rendered content:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ 
      error: 'Failed to update rendered content',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
    }, { status: 500 });
  }
}





