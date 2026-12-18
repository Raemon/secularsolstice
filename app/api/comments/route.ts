import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { getSessionUser, getSessionUserId } from '@/lib/session';
import { fileArchivedSql, visibleDraftsFilter } from '@/lib/songsRepository';
import { createComment, getSongComments, InvalidProgramError } from '@/lib/commentsRepository';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const songId = searchParams.get('songId');
    const songIds = searchParams.get('songIds');

    // Return all comments if no query parameters provided, leaving out drafts the viewer can't see listed
    if (!songId && !songIds) {
      const result = await sql`
        SELECT 
          c.id, 
          c.version_id, 
          c.content, 
          c.created_at,
          sv.label as version_label,
          sv.song_id,
          s.title as song_title
        FROM comments c
        JOIN song_versions sv ON c.version_id = sv.id
        JOIN songs s ON sv.song_id = s.id
        WHERE NOT ${fileArchivedSql(sql`sv`)} AND s.archived = false AND ${visibleDraftsFilter(await getSessionUser(request))}
        ORDER BY c.created_at DESC
      `;

      return NextResponse.json(result);
    }

    // Handle batch request with multiple songIds
    if (songIds) {
      const songIdArray = songIds.split(',').filter(Boolean);
      if (songIdArray.length === 0) {
        return NextResponse.json({ error: 'songIds cannot be empty' }, { status: 400 });
      }

      const result = await sql`
        SELECT c.id, c.version_id, c.content, c.created_at, sv.label as version_label
        FROM comments c
        JOIN song_versions sv ON c.version_id = sv.id
        WHERE sv.song_id = ANY(${songIdArray})
        ORDER BY c.created_at DESC
      `;

      return NextResponse.json(result);
    }

    return NextResponse.json(await getSongComments(songId!));
  } catch (error) {
    console.error('Error fetching comments:', error);
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { versionId, content, programId } = body;
    const userId = await getSessionUserId(request);

    if (!versionId || !content) {
      return NextResponse.json(
        { error: 'versionId and content are required' },
        { status: 400 }
      );
    }

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    return NextResponse.json(await createComment({ versionId, programId, content, userId }));
  } catch (error) {
    if (error instanceof InvalidProgramError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error creating comment:', error);
    return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, content } = body;
    const userId = await getSessionUserId(request);

    if (!commentId || !content) {
      return NextResponse.json(
        { error: 'commentId and content are required' },
        { status: 400 }
      );
    }

    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    const result = await sql`
      UPDATE comments
      SET content = ${content}
      WHERE id = ${commentId} AND user_id = ${userId}
      RETURNING id, version_id, content, user_id, created_at
    `;

    if (result.length === 0) {
      return NextResponse.json(
        { error: 'Comment not found or unauthorized' },
        { status: 404 }
      );
    }

    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating comment:', error);
    return NextResponse.json({ error: 'Failed to update comment' }, { status: 500 });
  }
}

