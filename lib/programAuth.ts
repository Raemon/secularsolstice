import { NextResponse } from 'next/server';
import { getProgramById, type ProgramRecord } from '@/lib/programsRepository';
import { getSessionUser, type SessionUser } from '@/lib/session';

/** Guests' sessions can be had with just their id, so only accounts with a password or Google login count as someone. */
export const canLogIn = (user: SessionUser | null): user is SessionUser =>
  user !== null && (user.credentials.password_hash !== null || user.credentials.google_sub !== null);

/** A locked program can be changed only by an admin or the account that owns it. */
export const canModifyLocked = (program: { locked: boolean; createdBy: string | null }, user: SessionUser | null): boolean => {
  if (!program.locked) return true;
  if (user?.isAdmin) return true;
  return Boolean(user?.username && program.createdBy === user.username);
};

/** The program and acting user if this request may change the program, otherwise the error response to return.
 *  Every route that changes a program goes through this (or, for the main PATCH, through canModifyLocked). */
export const authorizeProgramWrite = async (request: Request, programId: string):
  Promise<{ program: ProgramRecord; user: SessionUser | null; error?: never } | { error: NextResponse }> => {
  const program = await getProgramById(programId);
  if (!program) return { error: NextResponse.json({ error: 'Program not found' }, { status: 404 }) };
  const user = await getSessionUser(request);
  if (!canModifyLocked(program, user)) return { error: NextResponse.json({ error: 'Program is locked' }, { status: 403 }) };
  return { program, user };
};
