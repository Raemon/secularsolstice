import sql from './db';
import { latestProgramVersionCte } from './programsRepository';
import type { SongComment } from './commentTypes';

type SongCommentRow = Omit<SongComment, 'program'> & {
  program_id: string | null;
  program_title: string | null;
  program_created_at: string | null;
};

const mapSongCommentRow = ({ program_id, program_title, program_created_at, ...comment }: SongCommentRow): SongComment => ({
  ...comment,
  program: program_id ? { id: program_id, title: program_title ?? 'Untitled program', createdAt: program_created_at! } : null,
});

const selectSongComments = (filter: ReturnType<typeof sql>) => sql`
  with latest_versions as (${latestProgramVersionCte()})
  select c.id, c.version_id, sv.label as version_label, c.content, c.created_at,
    c.program_id, lv.title as program_title, p.created_at as program_created_at
  from comments c
  join song_versions sv on c.version_id = sv.id
  left join programs p on p.id = c.program_id
  left join latest_versions lv on lv.program_id = c.program_id
  where sv.archived = false and ${filter}
  order by c.created_at desc
`;

export const getSongComments = async (songId: string): Promise<SongComment[]> => {
  const rows = await selectSongComments(sql`sv.song_id = ${songId}`);
  return (rows as SongCommentRow[]).map(mapSongCommentRow);
};

export class InvalidProgramError extends Error {}

/** A program "uses" a version if it, or one of its subprograms, contains it. */
const programUsesVersion = async (programId: string, versionId: string): Promise<boolean> => {
  const rows = await sql`
    with latest_versions as (${latestProgramVersionCte()})
    select 1 from latest_versions lv
    where lv.program_id = ${programId} and lv.archived = false and (
      ${versionId} = any(lv.element_ids)
      or exists (
        select 1 from latest_versions sub
        where sub.program_id = any(lv.program_ids) and sub.archived = false and ${versionId} = any(sub.element_ids)
      )
    )
    limit 1
  `;
  return rows.length > 0;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const validatedProgramId = async (versionId: string, programId: unknown): Promise<string | null> => {
  if (programId === undefined || programId === null || programId === '') return null;
  if (typeof programId !== 'string' || !UUID_PATTERN.test(programId) || !(await programUsesVersion(programId, versionId))) {
    throw new InvalidProgramError('programId must be a program that uses this version');
  }
  return programId;
};

export const createComment = async ({ versionId, programId, content, userId }: { versionId: string; programId: unknown; content: string; userId: string }): Promise<SongComment & { user_id: string }> => {
  const validProgramId = await validatedProgramId(versionId, programId);
  const [{ id }] = await sql`
    insert into comments (version_id, program_id, content, created_by, user_id)
    values (${versionId}, ${validProgramId}, ${content}, '', ${userId})
    returning id
  ` as { id: string }[];
  const [row] = await selectSongComments(sql`c.id = ${id}`);
  return { ...mapSongCommentRow(row as SongCommentRow), user_id: userId };
};
