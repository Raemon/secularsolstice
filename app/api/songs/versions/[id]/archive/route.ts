import { NextResponse } from 'next/server';
import { archiveVersion } from '@/lib/songsRepository';
import { serverError } from '@/lib/apiErrors';

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const version = await archiveVersion(params.id);
    return NextResponse.json({ version });
  } catch (error) {
    return serverError('Failed to archive version', error, { logDetails: true });
  }
}

