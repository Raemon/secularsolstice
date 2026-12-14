import { NextRequest, NextResponse } from 'next/server';
import { GUEST_CREDENTIALS, endSession, getSessionUser, startSession } from '@/lib/session';
import { getGuestById, getPublicUserById } from '@/lib/usersRepository';

/** Resumes the browser's session on page load, renewing its cookie. Browsers from before session cookies existed only kept
 *  a user id: guests, who have no password to log in with again, can trade that id for a session; everyone else logs in. */
export async function POST(request: NextRequest) {
  try {
    const { legacyGuestId } = await request.json().catch(() => ({}));
    const sessionUser = await getSessionUser(request);
    const user = sessionUser ? await getPublicUserById(sessionUser.id) : await getGuestById(legacyGuestId);
    const response = NextResponse.json({ user });
    return user ? startSession(response, user.id, sessionUser?.credentials ?? GUEST_CREDENTIALS) : endSession(response);
  } catch (error) {
    console.error('Error resuming session:', error);
    return NextResponse.json({ error: 'Failed to resume session' }, { status: 500 });
  }
}

export async function DELETE() {
  return endSession(NextResponse.json({ success: true }));
}
