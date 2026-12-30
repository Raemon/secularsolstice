import { NextResponse } from 'next/server';
import { getVotesSummary, upsertVote, retractVote } from '@/lib/votesRepository';
import { fileArchivedSql, getVersionById, visibleDraftsFilter } from '@/lib/songsRepository';
import sql from '@/lib/db';
import { getSessionUser, getSessionUserId } from '@/lib/session';

const VALID_WEIGHTS = new Set([-3, -1, 0, 1, 2, 3]);
const VALID_TYPES = new Set(['Hate', 'Dislike', 'Eh', 'Like', 'Love', 'Easy', 'Med', 'Hard']);
const VALID_CATEGORIES = new Set(['quality', 'singability']);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const versionId = searchParams.get('versionId');
    const category = searchParams.get('category');

    // Return all votes if no versionId provided (user_id excluded for privacy), leaving out drafts the viewer can't see listed
    if (!versionId) {
      const result = await sql`
        SELECT 
          v.id, 
          v.weight, 
          v.type,
          v.category,
          v.version_id, 
          v.created_at,
          sv.label as version_label,
          sv.song_id,
          s.title as song_title
        FROM votes v
        JOIN song_versions sv ON v.version_id = sv.id
        JOIN songs s ON sv.song_id = s.id
        WHERE v.retracted_at IS NULL AND NOT ${fileArchivedSql(sql`sv`)} AND s.archived = false AND ${visibleDraftsFilter(await getSessionUser(request))}
        ORDER BY v.created_at DESC
      `;
      return NextResponse.json(result);
    }

    const userId = await getSessionUserId(request); // For checking if user has voted
    const summary = await getVotesSummary(versionId, category || undefined, userId || undefined);
    return NextResponse.json(summary);
  } catch (error) {
    console.error('Failed to load votes:', error);
    return NextResponse.json({ error: 'Failed to load votes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { versionId, weight, type, category } = body;
    const userId = await getSessionUserId(request);

    if (!versionId) {
      return NextResponse.json({ error: 'versionId is required' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    if (typeof weight !== 'number' || !VALID_WEIGHTS.has(weight)) {
      return NextResponse.json({ error: 'weight is invalid' }, { status: 400 });
    }

    if (!type || typeof type !== 'string' || !VALID_TYPES.has(type)) {
      return NextResponse.json({ error: 'type is invalid' }, { status: 400 });
    }

    if (!category || typeof category !== 'string' || !VALID_CATEGORIES.has(category)) {
      return NextResponse.json({ error: 'category is invalid' }, { status: 400 });
    }

    // The song comes from the version, never the body, so a vote can't be filed under another song
    const version = await getVersionById(versionId);
    if (!version) {
      return NextResponse.json({ error: 'Version not found' }, { status: 404 });
    }

    await upsertVote({
      versionId,
      songId: version.songId,
      userId,
      weight,
      type,
      category,
    });

    const summary = await getVotesSummary(versionId, category, userId);
    return NextResponse.json(summary);
  } catch (error) {
    console.error('Failed to save vote:', error);
    return NextResponse.json({ error: 'Failed to save vote' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const versionId = searchParams.get('versionId');
    const userId = await getSessionUserId(request);
    const category = searchParams.get('category');

    if (!versionId) {
      return NextResponse.json({ error: 'versionId is required' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    if (!category || !VALID_CATEGORIES.has(category)) {
      return NextResponse.json({ error: 'category is invalid' }, { status: 400 });
    }

    await retractVote(versionId, userId, category);

    // Pass userId to get user's vote status
    const summary = await getVotesSummary(versionId, category, userId);
    return NextResponse.json(summary);
  } catch (error) {
    console.error('Failed to retract vote:', error);
    return NextResponse.json({ error: 'Failed to remove vote' }, { status: 500 });
  }
}

