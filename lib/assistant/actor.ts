import sql from '@/lib/db';

/** The user Claude acts as: the chat's reader, the owner of an MCP token, or an AI's own account (see aiIdentity). */
export type Actor = { userId: string; username: string; isAdmin: boolean; isAi?: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Claude runs on the site's API key, so only accounts with a password may use it, not the guests /feedback makes. */
export const resolveActor = async (userId: unknown): Promise<Actor | { error: string; status: number }> => {
  if (typeof userId !== 'string' || !UUID.test(userId)) return { error: 'Log in to use Claude.', status: 401 };
  const rows = await sql`SELECT id, username, is_admin, (password_hash IS NOT NULL OR google_sub IS NOT NULL) AS has_password FROM users WHERE id = ${userId}`;
  if (rows.length === 0) return { error: 'Log in to use Claude.', status: 401 };
  const row = rows[0];
  if (!row.has_password) return { error: 'Set a password or sign in with Google to use Claude.', status: 403 };
  return { userId: row.id, username: row.username, isAdmin: row.is_admin === true };
};
