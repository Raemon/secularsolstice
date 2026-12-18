import sql from './db';

// Drafts are listed only for the account that created them and for admins. Anyone with a direct link can still open one.

/** Who is looking at a list: null for a logged-out visitor. */
export type DraftViewer = { username: string | null; isAdmin: boolean } | null;

/** For code that needs every draft, such as backups and walking a program's subprograms. */
export const ALL_DRAFTS: DraftViewer = { username: null, isAdmin: true };

type SqlFragment = ReturnType<typeof sql>;

/** SQL condition: the row isn't a draft, or the viewer is an admin, or the viewer is in one of `creatorColumns`. */
export const visibleToViewerSql = (viewer: DraftViewer, draftColumn: SqlFragment, ...creatorColumns: SqlFragment[]) => {
  const username = viewer?.username ?? null;
  const visible = creatorColumns.reduce(
    (condition, column) => sql`${condition} or ${column} = ${username}`,
    sql`${draftColumn} = false or ${viewer?.isAdmin ?? false}`,
  );
  return sql`(${visible})`;
};
