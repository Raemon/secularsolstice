import sql from './db';
import { getProgramsContainingVersion, latestProgramVersionCte } from './programsRepository';

export type CommentProgram = { id: string; title: string; createdAt: string };

export type SongCommentRecord = {
  id: string;
  version_id: string;
  version_label: string;
  content: string;
  created_at: string;
  program: CommentProgram | null;
};

type SongCommentRow = Omit<SongCommentRecord, 'program'> & {
  program_id: string | null;
  program_title: string | null;
  program_created_at: string | null;
};

const mapSongCommentRow = ({ program_id, program_title, program_created_at, ...comment }: SongCommentRow): SongCommentRecord => ({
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

export const getSongComments = async (songId: string): Promise<SongCommentRecord[]> => {
  const rows = await selectSongComments(sql`sv.song_id = ${songId}`);
  return (rows as SongCommentRow[]).map(mapSongCommentRow);
};

/** Only keeps programId if that program actually uses the version (directly or via a subprogram). */
const programIdIfUsesVersion = async (versionId: string, programId: unknown): Promise<string | null> => {
  if (typeof programId !== 'string' || !programId) return null;
  const programs = await getProgramsContainingVersion(versionId);
  return programs.some(program => program.id === programId) ? programId : null;
};

export const createComment = async ({ versionId, programId, content, userId }: { versionId: string; programId: unknown; content: string; userId: string }): Promise<SongCommentRecord & { user_id: string }> => {
  const validProgramId = await programIdIfUsesVersion(versionId, programId);
  const [{ id }] = await sql`
    insert into comments (version_id, program_id, content, created_by, user_id)
    values (${versionId}, ${validProgramId}, ${content}, '', ${userId})
    returning id
  ` as { id: string }[];
  const [row] = await selectSongComments(sql`c.id = ${id}`);
  return { ...mapSongCommentRow(row as SongCommentRow), user_id: userId };
};
