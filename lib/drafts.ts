// Drafts are listed only for the account that created them and for admins. Anyone with a direct link can still open one.

/** Who is looking at a list: null for a logged-out visitor. */
export type DraftViewer = { username: string | null; isAdmin: boolean } | null;

/** For code that needs every draft, such as backups and walking a program's subprograms. */
export const ALL_DRAFTS: DraftViewer = { username: null, isAdmin: true };
