import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { mergeVersionRenderedContent } from '@/lib/songsRepository';
import type { RenderedContent } from '@/lib/songsRepository';

// Admin only: rendered_content holds HTML and URLs that other people's browsers load. Only the import tool uses this.
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const adminError = await requireAdmin(request);
  if (adminError) return adminError;
  try {
    const params = await context.params;
    const body = await request.json();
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
