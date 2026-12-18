/** Admins and the account that created a song or program may rename, lock, archive or draft it. Shared by API routes
 *  (with the session's user) and the client (with the signed-in user), so both agree on who sees the controls. */
export const isOwnerOrAdmin = (record: { createdBy: string | null }, user: { isAdmin: boolean; username: string | null } | null): boolean =>
  Boolean(user?.isAdmin || (user?.username && record.createdBy === user.username));
