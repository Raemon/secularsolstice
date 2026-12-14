import sql from './db';
import type { User } from '@/app/user/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getPublicUserById = async (userId: string): Promise<User | null> => {
  const rows = await sql`SELECT id, username, created_at, performed_program_ids, is_admin, ever_set_username, (password_hash IS NOT NULL OR google_sub IS NOT NULL) AS has_password FROM users WHERE id = ${userId}`;
  return (rows[0] as User | undefined) ?? null;
};

/** An account nobody can log in to: no password, no Google sign-in, and neither an admin's nor an AI's. */
export const getGuestById = async (userId: unknown): Promise<User | null> => {
  if (typeof userId !== 'string' || !UUID.test(userId)) return null;
  const rows = await sql`
    SELECT id, username, created_at, performed_program_ids, is_admin, ever_set_username, false AS has_password
    FROM users
    WHERE id = ${userId} AND password_hash IS NULL AND google_sub IS NULL AND is_admin = false AND is_ai = false
  `;
  return (rows[0] as User | undefined) ?? null;
};
