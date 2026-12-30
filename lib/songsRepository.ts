import groupBy from 'lodash/groupBy';
import sql from './db';
import { visibleToViewerSql, type DraftViewer } from './drafts';
import { latestProgramVersionCte } from './programsRepository';
import type { CurrentVersionSummary } from '@/app/songs/types';

export type RenderedContent = {
  htmlFull?: string;
  htmlChordsOnly?: string;
  htmlLyricsOnly?: string;
  htmlChordsFirstLyricLine?: string;
  plainText?: string;
  slides?: string;
  legacy?: string;
  [key: string]: string | undefined;
};

export type SongRecord = {
  id: string;
  title: string;
  createdBy: string | null;
  /** The account behind createdBy, where it is one. Only getSongById loads it, for ownership checks. */
  createdByUserId?: string | null;
  createdAt: string;
  archived: boolean;
  draft: boolean;
  tags: string[];
};

export type SongVersionRecord = {
  id: string;
  songId: string;
  label: string;
  content: string | null;
  audioUrl: string | null;
  slidesMovieUrl: string | null;
  slideMovieStart: number | null;
  playMovieAudio: boolean;
  previousVersionId: string | null;
  nextVersionId: string | null;
  originalVersionId: string | null;
  renderedContent: RenderedContent | null;
  bpm: number | null;
  transpose: number | null;
  archived: boolean;
  createdBy: string | null;
  createdAt: string;
  dbCreatedAt: string;
  songTitle?: string;
  tags?: string[];
  slideCredits: string | null;
  programCredits: string | null;
  blobUrl: string | null;
};

export type SongWithVersions = SongRecord & {
  versions: SongVersionRecord[];
};

type SongVersionQueryRow = {
  song_id: string;
  title: string;
  song_created_by: string | null;
  song_created_at: string;
  song_archived: boolean | null;
  song_draft: boolean | null;
  song_tags: string[] | null;
  version_id: string | null;
  label: string | null;
  content: string | null;
  audio_url: string | null;
  previous_version_id: string | null;
  next_version_id: string | null;
  original_version_id: string | null;
  rendered_content: RenderedContent | null;
  bpm: number | null;
  transpose: number | null;
  archived: boolean | null;
  version_created_by: string | null;
  version_created_at: string | null;
  version_db_created_at: string | null;
  slides_movie_url: string | null;
  slide_movie_start: number | null;
  play_movie_audio: boolean;
  slide_credits: string | null;
  program_credits: string | null;
  blob_url: string | null;
};

type SongRowResult = {
  id: string;
  title: string;
  createdBy: string | null;
  createdAt: string;
  archived: boolean;
  draft: boolean;
  tags: string[];
};

type SongVersionResult = {
  id: string;
  songId: string;
  label: string;
  content: string | null;
  audioUrl: string | null;
  slidesMovieUrl: string | null;
  slideMovieStart: number | null;
  playMovieAudio: boolean;
  previousVersionId: string | null;
  nextVersionId: string | null;
  originalVersionId: string | null;
  renderedContent: RenderedContent | null;
  bpm: number | null;
  transpose: number | null;
  archived: boolean;
  createdBy: string | null;
  createdAt: string;
  dbCreatedAt: string;
  songTitle?: string;
  slideCredits: string | null;
  programCredits: string | null;
  blobUrl: string | null;
};

const mapSongRow = (row: SongVersionQueryRow): SongRecord => ({
  id: row.song_id,
  title: row.title,
  createdBy: row.song_created_by,
  createdAt: row.song_created_at,
  archived: Boolean(row.song_archived),
  draft: Boolean(row.song_draft),
  tags: row.song_tags || [],
});

const mapVersionRow = (row: SongVersionQueryRow): SongVersionRecord => ({
  id: row.version_id as string,
  songId: row.song_id,
  label: row.label as string,
  content: row.content,
  audioUrl: row.audio_url,
  previousVersionId: row.previous_version_id,
  nextVersionId: row.next_version_id,
  originalVersionId: row.original_version_id,
  renderedContent: row.rendered_content,
  bpm: row.bpm,
  transpose: row.transpose,
  archived: Boolean(row.archived),
  createdBy: row.version_created_by,
  createdAt: row.version_created_at as string,
  dbCreatedAt: row.version_db_created_at as string,
  slidesMovieUrl: row.slides_movie_url,
  slideMovieStart: row.slide_movie_start,
  playMovieAudio: Boolean(row.play_movie_audio),
  slideCredits: row.slide_credits,
  programCredits: row.program_credits,
  blobUrl: row.blob_url,
});

const hasVersionData = (row: SongVersionQueryRow): row is SongVersionQueryRow & Required<Pick<SongVersionQueryRow, 'version_id' | 'label' | 'version_created_at'>> => Boolean(row.version_id);

// Reusable SQL fragments to avoid repetition across queries
// Version columns with camelCase aliases for SongVersionResult type
const versionSelectColumns = () => sql`
  v.id as "id",
  v.song_id as "songId",
  v.label,
  v.content,
  v.audio_url as "audioUrl",
  v.slides_movie_url as "slidesMovieUrl",
  v.slide_movie_start as "slideMovieStart",
  v.play_movie_audio as "playMovieAudio",
  v.bpm,
  v.transpose,
  v.previous_version_id as "previousVersionId",
  v.next_version_id as "nextVersionId",
  v.original_version_id as "originalVersionId",
  v.rendered_content as "renderedContent",
  v.archived as "archived",
  v.created_by as "createdBy",
  v.created_at as "createdAt",
  v.db_created_at as "dbCreatedAt",
  v.slide_credits as "slideCredits",
  v.program_credits as "programCredits",
  v.blob_url as "blobUrl"
`;

// Version columns for song+version JOIN queries (snake_case for SongVersionQueryRow)
const songVersionJoinColumns = () => sql`
  s.id as song_id,
  s.title,
  s.created_by as song_created_by,
  s.created_at as song_created_at,
  s.archived as song_archived,
  s.draft as song_draft,
  s.tags as song_tags,
  v.id as version_id,
  v.label,
  v.content,
  v.audio_url,
  v.slides_movie_url,
  v.slide_movie_start,
  v.play_movie_audio,
  v.previous_version_id,
  v.next_version_id,
  v.original_version_id,
  v.rendered_content,
  v.bpm,
  v.transpose,
  v.archived,
  v.created_by as version_created_by,
  v.created_at as version_created_at,
  v.db_created_at as version_db_created_at,
  v.slide_credits,
  v.program_credits,
  v.blob_url
`;

// RETURNING clause for version mutations
const versionReturningClause = sql`id, song_id as "songId", label, content, audio_url as "audioUrl", slides_movie_url as "slidesMovieUrl", slide_movie_start as "slideMovieStart", play_movie_audio as "playMovieAudio", bpm, transpose, previous_version_id as "previousVersionId", next_version_id as "nextVersionId", original_version_id as "originalVersionId", rendered_content as "renderedContent", archived, created_by as "createdBy", created_at as "createdAt", db_created_at as "dbCreatedAt", slide_credits as "slideCredits", program_credits as "programCredits", blob_url as "blobUrl"`;

// Helper to group song+version rows into SongWithVersions[]
const groupSongVersionRows = (rows: SongVersionQueryRow[]): SongWithVersions[] => {
  const grouped = groupBy(rows, (row: SongVersionQueryRow) => row.song_id);
  return Object.values(grouped).map((group: SongVersionQueryRow[]) => ({
    ...mapSongRow(group[0]!),
    versions: group.filter(hasVersionData).map(mapVersionRow),
  }));
};

// Reusable CTE for getting the latest version per (song_id, label) pair based on created_at.
// A file is archived when its latest version is: archiving saves a new version, so the archived ones are kept here.
export const latestVersionPerLabelCte = () => sql`
  select distinct on (song_id, label) *
  from song_versions
  order by song_id, label, created_at desc
`;

/** Whether the file that version row `alias` belongs to is archived now, whichever of its versions the row is. */
export const fileArchivedSql = (alias: ReturnType<typeof sql> = sql`v`) => sql`coalesce((
  select cur.archived from song_versions cur
  where cur.song_id = ${alias}.song_id and cur.label = ${alias}.label
  order by cur.created_at desc limit 1
), false)`;

// The newest version of the file (a song's label) that the given version belongs to.
export const getCurrentVersionOfFile = async (versionId: string): Promise<CurrentVersionSummary | null> => {
  const rows = await sql`
    select cur.id, cur.label, cur.created_at as "createdAt", cur.created_by as "createdBy", cur.archived
    from song_versions v
    join song_versions cur on cur.song_id = v.song_id and cur.label = v.label
    where v.id = ${versionId}
    order by cur.created_at desc
    limit 1
  `;
  return (rows[0] as CurrentVersionSummary | undefined) ?? null;
};

// Get the ID of the most recently created version for a song (from among latest-per-label versions)
export const getLatestVersionIdForSong = async (songId: string): Promise<string | null> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select id from latest_per_label
    where song_id = ${songId}
    order by created_at desc
    limit 1
  `;
  return rows.length > 0 ? (rows[0] as { id: string }).id : null;
};

// Drafts the viewer can't see (see lib/drafts) are left out, so a list for a logged-out visitor has no drafts.
export const visibleDraftsFilter = (viewer: DraftViewer) => visibleToViewerSql(viewer, sql`s.draft`, sql`s.created_by`);

export const listSongsWithVersions = async (viewer: DraftViewer = null): Promise<SongWithVersions[]> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select ${songVersionJoinColumns()}
    from songs s
    left join latest_per_label v on v.song_id = s.id
    where s.archived = false and ${visibleDraftsFilter(viewer)}
    order by s.title asc, v.created_at desc nulls last
  `;
  return groupSongVersionRows(rows as SongVersionQueryRow[]);
};

export type PaginatedSongsResult = {
  songs: SongWithVersions[];
  total: number;
  hasMore: boolean;
};

// Archived songs are left out unless asked for: lists that include them hide them behind "Show archived".
export const listSongsWithVersionsPaginated = async (options: { limit?: number; offset?: number; excludeIds?: string[]; maxVersions?: number; includeArchived?: boolean; viewer?: DraftViewer } = {}): Promise<PaginatedSongsResult> => {
  const { limit, offset = 0, excludeIds = [], maxVersions, includeArchived = false, viewer = null } = options;
  const archivedFilter = includeArchived ? visibleDraftsFilter(viewer) : sql`s.archived = false and ${visibleDraftsFilter(viewer)}`;
  // Get total count first
  const countResult = await sql`
    select count(*)::int as total from songs s where ${archivedFilter}
  `;
  const total = (countResult as { total: number }[])[0].total;
  // Build the query - order by most recent version update, with README-only songs at bottom
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    ),
    ranked_songs as (
      select
        s.id as song_id,
        s.title,
        s.created_by as song_created_by,
        s.created_at as song_created_at,
        s.archived as song_archived,
        s.draft as song_draft,
        s.tags as song_tags,
        max(v.created_at) as latest_version_at,
        (count(v.id) = 1 and bool_and(v.label = 'README.md')) as only_readme
      from songs s
      left join latest_per_label v on v.song_id = s.id
      where ${archivedFilter} ${excludeIds.length > 0 ? sql`and s.id != ALL(${excludeIds})` : sql``}
      group by s.id
      order by only_readme asc, latest_version_at desc nulls last
      ${limit !== undefined ? sql`limit ${limit} offset ${offset}` : sql``}
    )
    select
      rs.song_id,
      rs.title,
      rs.song_created_by,
      rs.song_created_at,
      rs.song_archived,
      rs.song_draft,
      rs.song_tags,
      v.id as version_id,
      v.label,
      v.content,
      v.audio_url,
      v.slides_movie_url,
      v.slide_movie_start,
      v.play_movie_audio,
      v.previous_version_id,
      v.next_version_id,
      v.original_version_id,
      v.rendered_content,
      v.bpm,
      v.transpose,
      v.archived,
      v.created_by as version_created_by,
      v.created_at as version_created_at,
      v.db_created_at as version_db_created_at,
      v.slide_credits,
      v.program_credits,
      v.blob_url
    from ranked_songs rs
    left join lateral (
      select * from latest_per_label lpl
      where lpl.song_id = rs.song_id
      order by lpl.created_at desc
      ${maxVersions !== undefined ? sql`limit ${maxVersions}` : sql``}
    ) v on true
    order by rs.only_readme asc, rs.latest_version_at desc nulls last, v.created_at desc nulls last
  `;
  const songs = groupSongVersionRows(rows as SongVersionQueryRow[]);
  const loadedCount = offset + songs.length + excludeIds.length;
  return { songs, total, hasMore: loadedCount < total };
};

export const listSongsWithAllVersions = async (viewer: DraftViewer = null): Promise<SongWithVersions[]> => {
  const rows = await sql`
    select ${songVersionJoinColumns()}
    from songs s
    left join song_versions v on v.song_id = s.id
    where s.archived = false and ${visibleDraftsFilter(viewer)}
    order by s.title asc, v.created_at desc nulls last
  `;
  return groupSongVersionRows(rows as SongVersionQueryRow[]);
};

export const getSongWithVersions = async (songId: string): Promise<SongWithVersions | null> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select ${songVersionJoinColumns()}
    from songs s
    left join latest_per_label v on v.song_id = s.id
    where s.id = ${songId}
    order by v.created_at desc nulls last
  `;
  const typedRows = rows as SongVersionQueryRow[];
  if (typedRows.length === 0) return null;
  return groupSongVersionRows(typedRows)[0];
};

/** Songs `username` created or added a file to, drafts included, most recently changed first. */
export const listSongsTouchedBy = async (username: string): Promise<SongWithVersions[]> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select ${songVersionJoinColumns()}
    from songs s
    left join latest_per_label v on v.song_id = s.id
    where s.archived = false
      and (s.created_by = ${username} or exists (select 1 from song_versions sv where sv.song_id = s.id and sv.created_by = ${username}))
    order by v.created_at desc nulls last
  `;
  // Grouping keeps each song where its first (newest) row was.
  return groupSongVersionRows(rows as SongVersionQueryRow[]);
};

export const createSong = async (title: string, createdBy?: string | null, tags: string[] = ['song'], draft = false): Promise<SongRecord> => {
  const rows = await sql`
    insert into songs (title, created_by, tags, draft)
    values (${title}, ${createdBy ?? null}, ${tags}::text[], ${draft})
    returning id, title, created_by as "createdBy", created_at as "createdAt", archived, draft, tags
  `;
  return (rows as SongRowResult[])[0];
};

export const createVersion = async (params: { songId: string; label: string; content: string | null; audioUrl?: string | null; slidesMovieUrl?: string | null; slideMovieStart?: number | null; playMovieAudio?: boolean; archived?: boolean; bpm?: number | null; transpose?: number | null; previousVersionId?: string | null; nextVersionId?: string | null; originalVersionId?: string | null; createdBy?: string | null; slideCredits?: string | null; programCredits?: string | null; blobUrl?: string | null; createdAt?: string | Date | null; dbCreatedAt?: string | Date | null; }): Promise<SongVersionRecord> => {
  // No createdAt: both timestamps are now(). Otherwise dbCreatedAt defaults to createdAt.
  const timestamps = params.createdAt === undefined ? sql`now(), now()` : sql`${params.createdAt}, ${params.dbCreatedAt ?? params.createdAt}`;
  const rows = await sql`
    insert into song_versions (song_id, label, content, audio_url, slides_movie_url, slide_movie_start, play_movie_audio, archived, bpm, transpose, previous_version_id, next_version_id, original_version_id, created_by, slide_credits, program_credits, blob_url, created_at, db_created_at)
    values (${params.songId}, ${params.label}, ${params.content}, ${params.audioUrl ?? null}, ${params.slidesMovieUrl ?? null}, ${params.slideMovieStart ?? null}, ${params.playMovieAudio ?? false}, ${params.archived ?? false}, ${params.bpm ?? null}, ${params.transpose ?? null}, ${params.previousVersionId ?? null}, ${params.nextVersionId ?? null}, ${params.originalVersionId ?? null}, ${params.createdBy ?? null}, ${params.slideCredits ?? null}, ${params.programCredits ?? null}, ${params.blobUrl ?? null}, ${timestamps})
    returning ${versionReturningClause}
  `;
  return (rows as SongVersionResult[])[0];
};

export const findVersionBySongTitleAndLabel = async (songTitle: string, label: string): Promise<SongVersionRecord | null> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select ${versionSelectColumns()}
    from latest_per_label v
    join songs s on s.id = v.song_id
    where LOWER(s.title) = LOWER(${songTitle}) and v.label = ${label} and s.archived = false
  `;
  const typedRows = rows as SongVersionResult[];
  return typedRows.length > 0 ? typedRows[0] : null;
};

export const updateVersionNextId = async (versionId: string, nextVersionId: string): Promise<SongVersionRecord> => {
  const rows = await sql`
    update song_versions set next_version_id = ${nextVersionId} where id = ${versionId}
    returning ${versionReturningClause}
  `;
  const typedRows = rows as SongVersionResult[];
  if (typedRows.length === 0) throw new Error(`Version ${versionId} not found`);
  return typedRows[0];
};

export const getVersionById = async (versionId: string): Promise<SongVersionRecord | null> => {
  const rows = await sql`
    select ${versionSelectColumns()}, s.title as "songTitle"
    from song_versions v
    join songs s on v.song_id = s.id
    where v.id = ${versionId}
  `;
  const typedRows = rows as SongVersionResult[];
  return typedRows.length > 0 ? typedRows[0] : null;
};

// Get version metadata without the large content fields (for faster initial load)
export const getVersionByIdWithoutContent = async (versionId: string): Promise<SongVersionRecord | null> => {
  const rows = await sql`
    select
      v.id as "id",
      v.song_id as "songId",
      v.label,
      null as "content",
      v.audio_url as "audioUrl",
      v.slides_movie_url as "slidesMovieUrl",
      v.slide_movie_start as "slideMovieStart",
      v.play_movie_audio as "playMovieAudio",
      v.bpm,
      v.transpose,
      v.previous_version_id as "previousVersionId",
      v.next_version_id as "nextVersionId",
      v.original_version_id as "originalVersionId",
      null as "renderedContent",
      v.archived as "archived",
      v.created_by as "createdBy",
      v.created_at as "createdAt",
      v.db_created_at as "dbCreatedAt",
      v.slide_credits as "slideCredits",
      v.program_credits as "programCredits",
      v.blob_url as "blobUrl",
      s.title as "songTitle"
    from song_versions v
    join songs s on v.song_id = s.id
    where v.id = ${versionId}
  `;
  const typedRows = rows as SongVersionResult[];
  return typedRows.length > 0 ? typedRows[0] : null;
};

// Get just the content and renderedContent for a version (for lazy loading)
export const getVersionContent = async (versionId: string): Promise<{ content: string | null; renderedContent: RenderedContent | null } | null> => {
  const rows = await sql`
    select content, rendered_content as "renderedContent"
    from song_versions
    where id = ${versionId}
  `;
  if (rows.length === 0) return null;
  const row = rows[0] as { content: string | null; renderedContent: RenderedContent | null };
  return { content: row.content, renderedContent: row.renderedContent };
};

export const getVersionsByIds = async (versionIds: string[]): Promise<SongVersionRecord[]> => {
  if (versionIds.length === 0) return [];
  const rows = await sql`
    select ${versionSelectColumns()}, s.title as "songTitle", s.tags
    from song_versions v
    join songs s on v.song_id = s.id
    where v.id = ANY(${versionIds})
  `;
  return rows as SongVersionRecord[];
};

export const getPreviousVersionsChain = async (versionId: string): Promise<SongVersionRecord[]> => {
  const currentVersion = await getVersionById(versionId);
  if (!currentVersion) return [];
  const originalVersionId = currentVersion.originalVersionId || currentVersion.id;
  const rows = await sql`
    select ${versionSelectColumns()}
    from song_versions v
    where v.original_version_id = ${originalVersionId}
      and v.label = ${currentVersion.label}
      and v.id != ${versionId}
      and v.created_at < ${currentVersion.createdAt}
    order by v.created_at desc
  `;
  return rows as SongVersionRecord[];
};

export const createVersionWithLineage = async (params: { songId: string; label: string; content: string | null; audioUrl?: string | null; slidesMovieUrl?: string | null; slideMovieStart?: number | null; playMovieAudio?: boolean; archived?: boolean; bpm?: number | null; transpose?: number | null; previousVersionId?: string | null; createdBy?: string | null; slideCredits?: string | null; programCredits?: string | null; blobUrl?: string | null; createdAt?: string | Date | null; dbCreatedAt?: string | Date | null; }): Promise<SongVersionRecord> => {
  let originalVersionId: string | null = null;
  
  if (params.previousVersionId) {
    const previousVersion = await getVersionById(params.previousVersionId);
    if (previousVersion && previousVersion.songId !== params.songId) {
      throw new Error(`Version ${params.previousVersionId} belongs to a different song`);
    }
    if (previousVersion) {
      originalVersionId = previousVersion.originalVersionId || previousVersion.id;
    }
  } else {
    originalVersionId = null;
  }
  
  const newVersion = await createVersion({
    songId: params.songId,
    label: params.label,
    content: params.content,
    audioUrl: params.audioUrl,
    slidesMovieUrl: params.slidesMovieUrl,
    slideMovieStart: params.slideMovieStart,
    playMovieAudio: params.playMovieAudio,
    archived: params.archived,
    bpm: params.bpm,
    transpose: params.transpose,
    previousVersionId: params.previousVersionId,
    originalVersionId: originalVersionId,
    createdBy: params.createdBy,
    slideCredits: params.slideCredits,
    programCredits: params.programCredits,
    blobUrl: params.blobUrl,
    createdAt: params.createdAt,
    dbCreatedAt: params.dbCreatedAt,
  });
  
  if (params.previousVersionId) {
    await updateVersionNextId(params.previousVersionId, newVersion.id);
  }
  
  if (!originalVersionId) {
    const rows = await sql`
      update song_versions set original_version_id = ${newVersion.id} where id = ${newVersion.id}
      returning ${versionReturningClause}
    `;
    return (rows as SongVersionResult[])[0];
  }
  return newVersion;
};

// Copies an old version forward as the newest version of its file; nothing is overwritten.
export const restoreVersion = async (versionId: string, createdBy: string): Promise<SongVersionRecord> => {
  const [old, current] = await Promise.all([getVersionById(versionId), getCurrentVersionOfFile(versionId)]);
  if (!old || !current) throw new Error(`Version ${versionId} not found`);
  if (current.id === old.id) throw new Error('This is already the current version');
  const restored = await createVersionWithLineage({
    songId: old.songId,
    label: old.label,
    content: old.content,
    audioUrl: old.audioUrl,
    slidesMovieUrl: old.slidesMovieUrl,
    slideMovieStart: old.slideMovieStart,
    playMovieAudio: old.playMovieAudio,
    // Whether the file is archived is a separate setting from its contents, so it stays as it is now.
    archived: current.archived,
    bpm: old.bpm,
    transpose: old.transpose,
    previousVersionId: current.id,
    createdBy,
    slideCredits: old.slideCredits,
    programCredits: old.programCredits,
    blobUrl: old.blobUrl,
  });
  if (old.renderedContent && Object.keys(old.renderedContent).length > 0) {
    return mergeVersionRenderedContent(restored.id, old.renderedContent);
  }
  return restored;
};

export const updateVersion = async (versionId: string, updates: { label?: string; content?: string | null; audioUrl?: string | null; slidesMovieUrl?: string | null; slideMovieStart?: number | null; playMovieAudio?: boolean; bpm?: number | null; transpose?: number | null; previousVersionId?: string | null; nextVersionId?: string | null; slideCredits?: string | null; programCredits?: string | null; blobUrl?: string | null; }): Promise<SongVersionRecord> => {
  // Get current version first
  const current = await getVersionById(versionId);
  if (!current) {
    throw new Error(`Version ${versionId} not found`);
  }

  // Determine final values (use update values if provided, otherwise keep current)
  const finalLabel = updates.label !== undefined ? updates.label : current.label;
  const finalContent = updates.content !== undefined ? updates.content : current.content;
  const finalAudioUrl = updates.audioUrl !== undefined ? updates.audioUrl : current.audioUrl;
  const finalSlidesMovieUrl = updates.slidesMovieUrl !== undefined ? updates.slidesMovieUrl : current.slidesMovieUrl;
  const finalSlideMovieStart = updates.slideMovieStart !== undefined ? updates.slideMovieStart : current.slideMovieStart;
  const finalPlayMovieAudio = updates.playMovieAudio !== undefined ? updates.playMovieAudio : current.playMovieAudio;
  const finalBpm = updates.bpm !== undefined ? updates.bpm : current.bpm;
  const finalTranspose = updates.transpose !== undefined ? updates.transpose : current.transpose;
  const finalPreviousVersionId = updates.previousVersionId !== undefined ? updates.previousVersionId : current.previousVersionId;
  const finalNextVersionId = updates.nextVersionId !== undefined ? updates.nextVersionId : current.nextVersionId;
  const finalSlideCredits = updates.slideCredits !== undefined ? updates.slideCredits : current.slideCredits;
  const finalProgramCredits = updates.programCredits !== undefined ? updates.programCredits : current.programCredits;
  const finalBlobUrl = updates.blobUrl !== undefined ? updates.blobUrl : current.blobUrl;

  const rows = await sql`
    update song_versions
    set 
      label = ${finalLabel},
      content = ${finalContent},
      audio_url = ${finalAudioUrl},
      slides_movie_url = ${finalSlidesMovieUrl},
      slide_movie_start = ${finalSlideMovieStart},
      play_movie_audio = ${finalPlayMovieAudio},
      bpm = ${finalBpm},
      transpose = ${finalTranspose},
      previous_version_id = ${finalPreviousVersionId},
      next_version_id = ${finalNextVersionId},
      slide_credits = ${finalSlideCredits},
      program_credits = ${finalProgramCredits},
      blob_url = ${finalBlobUrl}
    where id = ${versionId}
    returning ${versionReturningClause}
  `;
  const typedRows = rows as SongVersionResult[];
  if (typedRows.length === 0) throw new Error(`Version ${versionId} not found`);
  return typedRows[0];
};

// Merges into rendered_content, so that saving one rendering keeps the others
export const mergeVersionRenderedContent = async (versionId: string, renderedContent: RenderedContent): Promise<SongVersionRecord> => {
  const rows = await sql`
    update song_versions set rendered_content = coalesce(rendered_content, '{}'::jsonb) || ${JSON.stringify(renderedContent)}::jsonb where id = ${versionId}
    returning ${versionReturningClause}
  `;
  const typedRows = rows as SongVersionResult[];
  if (typedRows.length === 0) throw new Error(`Version ${versionId} not found`);
  return typedRows[0];
};

/** Archives or unarchives the file a version belongs to by saving a new version of it, the same as its newest one
 *  but for the flag. Nothing is changed in place, so the history shows who archived it and when. */
export const setFileArchived = async (versionId: string, archived: boolean, createdBy: string): Promise<SongVersionRecord> => {
  const current = await getCurrentVersionOfFile(versionId);
  const head = current && await getVersionById(current.id);
  if (!head) throw new Error(`Version ${versionId} not found`);
  if (head.archived === archived) return head;
  const { id, nextVersionId: _next, originalVersionId: _original, renderedContent, createdAt: _createdAt, dbCreatedAt: _dbCreatedAt, songTitle: _songTitle, tags: _tags, ...fields } = head;
  const saved = await createVersionWithLineage({ ...fields, archived, previousVersionId: id, createdBy });
  return renderedContent && Object.keys(renderedContent).length > 0 ? mergeVersionRenderedContent(saved.id, renderedContent) : saved;
};

type VersionOptionRecord = { id: string; songId: string; label: string; songTitle: string; songCreatedBy: string | null; createdAt: string; nextVersionId: string | null; programCredits: string | null; slideMovieStart: number | null; tags: string[]; archived: boolean; };

const versionOptionColumns = () => sql`
  v.id,
  v.song_id as "songId",
  v.label,
  s.title as "songTitle",
  s.created_by as "songCreatedBy",
  v.created_at as "createdAt",
  v.next_version_id as "nextVersionId",
  v.program_credits as "programCredits",
  v.slide_movie_start as "slideMovieStart",
  s.tags,
  (s.archived or ${fileArchivedSql()}) as "archived"
`;

// Also keeps a draft song's files that a program's latest version uses, so the program can still show them.
// Archived files and songs come back marked `archived`: pickers and search leave them out until asked, and a program
// that already uses one still finds it here.
export const listAllVersionsWithSongTitles = async (viewer: DraftViewer = null) => {
  const rows = await sql`
    select ${versionOptionColumns()}
    from song_versions v
    join songs s on s.id = v.song_id
    where (${visibleDraftsFilter(viewer)} or v.id in (select unnest(lv.element_ids) from (${latestProgramVersionCte()}) lv where lv.archived = false))
    order by s.title asc, v.label asc
  `;
  return rows as VersionOptionRecord[];
};

export const listVersionOptionsByIds = async (versionIds: string[]) => {
  if (versionIds.length === 0) return [];
  const rows = await sql`
    select ${versionOptionColumns()}
    from song_versions v
    join songs s on s.id = v.song_id
    where v.id = ANY(${versionIds})
  `;
  return rows as VersionOptionRecord[];
};

// Prefers text over files such as PDFs and MIDIs, which programs can't show as lyrics or slides
export const getLatestVersionBySongTitle = async (songTitle: string): Promise<SongVersionRecord | null> => {
  const rows = await sql`
    with latest_per_label as (
      ${latestVersionPerLabelCte()}
    )
    select ${versionSelectColumns()}, s.title as "songTitle"
    from latest_per_label v
    join songs s on v.song_id = s.id
    where LOWER(s.title) = LOWER(${songTitle}) and s.archived = false
    order by v.archived, (v.content is null), v.created_at desc
    limit 1
  `;
  const typedRows = rows as SongVersionResult[];
  return typedRows.length > 0 ? typedRows[0] : null;
};

const songReturningColumns = sql`id, title, created_by as "createdBy", created_at as "createdAt", archived, draft, tags`;

export type SongChange = { id: string; songId: string; field: string; oldValue: unknown; newValue: unknown; createdBy: string | null; createdAt: string };

/** Changes one of a song's own fields and records the change in song_changes (who, when, from what to what), which
 *  is only ever added to. Songs have no versions of their own, so this is their history. */
const changeSongField = async (songId: string, field: 'title' | 'tags' | 'archived' | 'draft', value: string | string[] | boolean, changedBy: string | null): Promise<SongRecord> => {
  const column = { title: sql`title`, tags: sql`tags`, archived: sql`archived`, draft: sql`draft` }[field];
  // Cast, since to_jsonb can't tell what type a bare parameter is
  const typedValue = field === 'tags' ? sql`${value}::text[]` : field === 'title' ? sql`${value}::text` : sql`${value}::boolean`;
  const [, rows] = await sql.transaction([
    sql`
      insert into song_changes (song_id, field, old_value, new_value, created_by)
      select id, ${field}, to_jsonb(${column}), to_jsonb(${typedValue}), ${changedBy}
      from songs where id = ${songId} and ${column} is distinct from ${typedValue}
    `,
    sql`update songs set ${column} = ${typedValue} where id = ${songId} returning ${songReturningColumns}`,
  ]);
  const typedRows = rows as SongRowResult[];
  if (typedRows.length === 0) throw new Error(`Song ${songId} not found`);
  return typedRows[0];
};

export const updateSongTags = (songId: string, tags: string[], changedBy: string | null) => changeSongField(songId, 'tags', tags, changedBy);
export const updateSongTitle = (songId: string, title: string, changedBy: string | null) => changeSongField(songId, 'title', title, changedBy);
export const setSongDraft = (songId: string, draft: boolean, changedBy: string | null) => changeSongField(songId, 'draft', draft, changedBy);
export const archiveSong = (songId: string, archived: boolean, changedBy: string | null) => changeSongField(songId, 'archived', archived, changedBy);

export const listSongChanges = async (songId: string): Promise<SongChange[]> => {
  const rows = await sql`
    select id, song_id as "songId", field, old_value as "oldValue", new_value as "newValue", created_by as "createdBy", created_at as "createdAt"
    from song_changes where song_id = ${songId} order by created_at desc
  `;
  return rows as SongChange[];
};

export const addSongTags = async (songId: string, newTags: string[]): Promise<SongRecord> => {
  if (newTags.length === 0) return getSongById(songId) as Promise<SongRecord>;
  const rows = await sql`
    update songs
    set tags = (select array_agg(distinct elem) from unnest(coalesce(tags, array[]::text[]) || ${newTags}::text[]) as elem)
    where id = ${songId}
    returning id, title, created_by as "createdBy", created_at as "createdAt", archived, draft, tags
  `;
  const typedRows = rows as SongRowResult[];
  if (typedRows.length === 0) {
    throw new Error(`Song ${songId} not found`);
  }
  return typedRows[0];
};

export const getSongById = async (songId: string): Promise<SongRecord | null> => {
  const rows = await sql`
    select id, title, created_by as "createdBy", created_by_user_id as "createdByUserId", created_at as "createdAt", archived, draft, tags
    from songs where id = ${songId}
  `;
  const typedRows = rows as SongRowResult[];
  return typedRows.length > 0 ? typedRows[0] : null;
};

export type ChangelogVersionRecord = {
  id: string;
  songId: string;
  songTitle: string;
  label: string;
  content: string | null;
  previousContent: string | null;
  previousVersionId: string | null;
  /** Whether this version left its file archived, and whether the one before it did: a difference is an archive or unarchive. */
  archived: boolean;
  previousArchived: boolean | null;
  createdBy: string | null;
  createdAt: string;
};

type ChangelogOptions = {
  songId?: string;
  filename?: string;
  username?: string;
  excludeUsername?: string;
  limit?: number;
  offset?: number;
  viewer?: DraftViewer;
};

// A song's own history is shown to whoever can open it; the site-wide changelog leaves out archived songs and drafts
// the viewer can't see.
export const listVersionsForChangelog = async ({ songId, filename, username, excludeUsername, limit, offset, viewer = null }: ChangelogOptions = {}): Promise<ChangelogVersionRecord[]> => {
  const rows = await sql`
    select
      v.id,
      v.song_id as "songId",
      s.title as "songTitle",
      v.label,
      v.content,
      prev.content as "previousContent",
      v.previous_version_id as "previousVersionId",
      v.archived,
      prev.archived as "previousArchived",
      v.created_by as "createdBy",
      v.created_at as "createdAt"
    from song_versions v
    join songs s on s.id = v.song_id
    left join song_versions prev on prev.id = v.previous_version_id
    where true
      ${songId ? sql`and v.song_id = ${songId}` : sql`and s.archived = false and ${visibleDraftsFilter(viewer)}`}
      ${filename ? sql`and v.label = ${filename}` : sql``}
      ${username ? sql`and v.created_by = ${username}` : sql``}
      ${excludeUsername ? sql`and v.created_by != ${excludeUsername}` : sql``}
    order by v.created_at desc
    ${limit ? sql`limit ${limit}` : sql``}
    ${offset ? sql`offset ${offset}` : sql``}
  `;
  return rows as ChangelogVersionRecord[];
};
