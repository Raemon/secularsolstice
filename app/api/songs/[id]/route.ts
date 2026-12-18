import { NextResponse } from 'next/server';
import { getSongById, getSongWithVersions, updateSongTags, updateSongTitle, archiveSong, setSongDraft } from '@/lib/songsRepository';
import { getSessionUser } from '@/lib/session';
import { isOwnerOrAdmin } from '@/lib/ownership';
import { serverError } from '@/lib/apiErrors';

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const params = await context.params;
    const song = await getSongWithVersions(params.id);
    if (!song) {
      return NextResponse.json({ error: 'Song not found' }, { status: 404 });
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
    
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return NextResponse.json({ error: 'title must be a non-empty string' }, { status: 400 });
      }
      const song = await getSongById(params.id);
      if (!song) return NextResponse.json({ error: 'Song not found' }, { status: 404 });
      if (!isOwnerOrAdmin(song, await getSessionUser(request))) {
        return NextResponse.json({ error: 'Only the song\'s creator or an admin can rename it' }, { status: 403 });
      }
      const updatedSong = await updateSongTitle(params.id, title.trim());
      return NextResponse.json({ song: updatedSong });
    }
    
    if (tags !== undefined) {
      if (!Array.isArray(tags)) {
        return NextResponse.json({ error: 'tags must be an array' }, { status: 400 });
      }
      const updatedSong = await updateSongTags(params.id, tags);
      return NextResponse.json({ song: updatedSong });
    }
    
    if (archived !== undefined) {
      if (typeof archived !== 'boolean') {
        return NextResponse.json({ error: 'archived must be a boolean' }, { status: 400 });
      }
      const updatedSong = await archiveSong(params.id, archived);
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
      const updatedSong = await setSongDraft(params.id, draft);
      return NextResponse.json({ song: updatedSong });
    }
    
    return NextResponse.json({ error: 'No valid update fields provided' }, { status: 400 });
  } catch (error) {
    return serverError('Failed to update song', error);
  }
}

