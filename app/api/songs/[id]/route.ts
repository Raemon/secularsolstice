import { NextResponse } from 'next/server';
import { getSongById, getSongWithVersions, listSongChanges, updateSongTags, updateSongTitle, archiveSong, setSongDraft } from '@/lib/songsRepository';
import { authorOf } from '@/lib/adminAuth';
import { getSessionUser } from '@/lib/session';
import { isOwnerOrAdmin } from '@/lib/ownership';
import { serverError } from '@/lib/apiErrors';

/** An archived song is returned like any other, marked `archived`. ?changes=1 adds the log of its title, tag, archive
 *  and draft changes, newest first. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const song = await getSongWithVersions(params.id);
    if (!song) {
      return NextResponse.json({ error: 'Song not found' }, { status: 404 });
    }
    if (new URL(request.url).searchParams.get('changes') === '1') {
      return NextResponse.json({ song, changes: await listSongChanges(params.id) });
    }
    return NextResponse.json({ song });
  } catch (error) {
    return serverError('Failed to load song', error, { logDetails: true });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const body = await request.json();
    const { tags, title, archived, draft } = body;
    // Every change is recorded in the song's change log under this name: the session's user, or an AI account for a
    // caller without a session.
    const changedBy = await authorOf(request, undefined);
    if (changedBy.length < 3) {
      return NextResponse.json({ error: 'Please set your username (at least 3 characters) before changing songs' }, { status: 400 });
    }


    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return NextResponse.json({ error: 'title must be a non-empty string' }, { status: 400 });
      }
      const song = await getSongById(params.id);
      if (!song) return NextResponse.json({ error: 'Song not found' }, { status: 404 });
      if (!isOwnerOrAdmin(song, await getSessionUser(request))) {
        return NextResponse.json({ error: 'Only the song\'s creator or an admin can rename it' }, { status: 403 });
      }
      const updatedSong = await updateSongTitle(params.id, title.trim(), changedBy);
      return NextResponse.json({ song: updatedSong });
    }
    
    if (tags !== undefined) {
      if (!Array.isArray(tags)) {
        return NextResponse.json({ error: 'tags must be an array' }, { status: 400 });
      }
      if (tags.some((tag) => typeof tag !== 'string')) {
        return NextResponse.json({ error: 'tags must be strings' }, { status: 400 });
      }
      if (!await getSongById(params.id)) return NextResponse.json({ error: 'Song not found' }, { status: 404 });
      const updatedSong = await updateSongTags(params.id, tags, changedBy);
      return NextResponse.json({ song: updatedSong });
    }
    
    if (archived !== undefined) {
      if (typeof archived !== 'boolean') {
        return NextResponse.json({ error: 'archived must be a boolean' }, { status: 400 });
      }
      if (!await getSongById(params.id)) return NextResponse.json({ error: 'Song not found' }, { status: 404 });
      const updatedSong = await archiveSong(params.id, archived, changedBy);
      return NextResponse.json({ song: updatedSong });
    }
    
    if (draft !== undefined) {
      if (typeof draft !== 'boolean') {
        return NextResponse.json({ error: 'draft must be a boolean' }, { status: 400 });
      }
      const song = await getSongById(params.id);
      if (!song) return NextResponse.json({ error: 'Song not found' }, { status: 404 });
      if (!isOwnerOrAdmin(song, await getSessionUser(request))) {
        return NextResponse.json({ error: 'Only the creator or an admin can change whether a song is a draft' }, { status: 403 });
      }
      const updatedSong = await setSongDraft(params.id, draft, changedBy);
      return NextResponse.json({ song: updatedSong });
    }
    
    return NextResponse.json({ error: 'No valid update fields provided' }, { status: 400 });
  } catch (error) {
    return serverError('Failed to update song', error);
  }
}

