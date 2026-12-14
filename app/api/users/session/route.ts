import { NextRequest, NextResponse } from 'next/server';
import { endSession, getSessionUserId, startSession } from '@/lib/session';
import { getGuestById, getPublicUserById } from '@/lib/usersRepository';

/** Resumes the browser's session on page load, renewing its cookie. Browsers from before session cookies existed only kept
 *  a user id: guests, who have no password to log in with again, can trade that id for a session; everyone else logs in. */
export async function POST(request: NextRequest) {
  try {
    const { legacyGuestId } = await request.json().catch(() => ({}));
    const sessionUserId = await getSessionUserId(request);
    const user = (sessionUserId && await getPublicUserById(sessionUserId)) || (legacyGuestId && await getGuestById(legacyGuestId));
    const response = NextResponse.json({ user: user || null });
    return user ? startSession(response, user.id) : endSession(response);
  } catch (error) {
    console.error('Error resuming session:', error);
    return NextResponse.json({ error: 'Failed to resume session' }, { status: 500 });
  }
}

export async function DELETE() {
  return endSession(NextResponse.json({ success: true }));
}
