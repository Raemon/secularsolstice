import { NextResponse } from 'next/server';
import { getVersionContent } from '@/lib/songsRepository';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const content = await getVersionContent(id);
    if (!content) {
      return NextResponse.json({ error: 'Version not found' }, { status: 404 });
    }
    // Content for a given version id is append-only, but archiving/deletion
    // can flip 200->404 (takedowns, third-party lyrics). A bounded cache
    // keeps it fast without serving removed content for long. `public` is
    // fine while the corpus is public; drop it if gated songs are added.
    return NextResponse.json(content, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch (error) {
    console.error('Failed to load version content:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ 
      error: 'Failed to load version content',
      details: process.env.NODE_ENV === 'development' ? errorMessage : undefined
    }, { status: 500 });
  }
}
