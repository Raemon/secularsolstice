/** Admins and the account that created a song or program may rename, lock, archive or draft it. Shared by API routes
 *  (with the session's user) and the client (with the signed-in user), so both agree on who sees the controls.
 *  Where both the record's creating account and the user's id are known (the API routes for songs), they decide:
 *  a name alone proves nothing once an account has been renamed. Otherwise the names are compared. */
export const isOwnerOrAdmin = (
  record: { createdBy: string | null; createdByUserId?: string | null },
  user: { isAdmin: boolean; username: string | null; id?: string } | null,
): boolean => {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (record.createdByUserId !== undefined && user.id !== undefined) return record.createdByUserId !== null && record.createdByUserId === user.id;
  return Boolean(user.username && record.createdBy === user.username);
};
