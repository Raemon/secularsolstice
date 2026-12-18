import { NextResponse } from 'next/server';
import { getConfiguredLilypondServerUrl } from '@/lib/lilypondServerClient';

export async function GET() {
  return NextResponse.json({
    // The browser reaches the LilyPond server only through this proxy, which adds the server's secret
    lilypondServerUrl: getConfiguredLilypondServerUrl() ? '/api/lilypond' : null,
  });
}
