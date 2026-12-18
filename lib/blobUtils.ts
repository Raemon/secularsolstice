import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import sql from '@/lib/db';
import { latestProgramVersionCte } from '@/lib/programsRepository';

export const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

export const getSongBlobPrefix = async (songId: string | null): Promise<string> => {
  if (!songId) return 'song-unknown';
  const songs = await sql`SELECT title FROM songs WHERE id = ${songId}::uuid`;
  const title = songs[0]?.title;
  return title ? `${slugify(title)}-${songId}` : `song-${songId}`;
};

export const getProgramBlobPrefix = async (programId: string): Promise<string> => {
  const programs = await sql`
    with latest_versions as (${latestProgramVersionCte()})
    SELECT lv.title FROM programs p
    JOIN latest_versions lv ON lv.program_id = p.id
    WHERE p.id = ${programId}::uuid
  `;
  const title = programs[0]?.title;
  return title ? `${slugify(title)}-${programId}` : `program-${programId}`;
};

export const blobTokenError = (): NextResponse | null =>
  process.env.BLOB_READ_WRITE_TOKEN ? null : NextResponse.json({ error: 'Blob storage token not configured' }, { status: 500 });

/** Call blobTokenError first. Returns the public URL. */
export const putPublicBlob = async (pathname: string, file: File): Promise<string> => {
  const blob = await put(pathname, Buffer.from(await file.arrayBuffer()), { access: 'public', contentType: file.type, token: process.env.BLOB_READ_WRITE_TOKEN });
  return blob.url;
};

/** Uploads go to Vercel Blob. The server later fetches a version's blobUrl, so it must not point anywhere else. */
export const isBlobStorageUrl = (url: string): boolean => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && hostname.endsWith('.blob.vercel-storage.com');
  } catch {
    return false;
  }
};
