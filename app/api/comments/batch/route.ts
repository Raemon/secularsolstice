import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { getSessionUserId } from '@/lib/session';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { versionIds } = body;
    const userId = await getSessionUserId(request);

    if (!versionIds || !Array.isArray(versionIds) || versionIds.length === 0) {
      return NextResponse.json({ error: 'versionIds array is required' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    const result = await sql`
      SELECT c.id, c.version_id, c.content, c.user_id, c.created_at, sv.label as version_label
      FROM comments c
      JOIN song_versions sv ON c.version_id = sv.id
      WHERE c.version_id = ANY(${versionIds}) AND c.user_id = ${userId} AND sv.archived = false
      ORDER BY c.created_at DESC
    `;

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching batch comments:', error);
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
  }
}
