import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { generateUsername } from '@/lib/usernameGenerator';
import { GUEST_CREDENTIALS, getSessionUser, getSessionUserId, startSession } from '@/lib/session';
import { getPublicUserById } from '@/lib/usersRepository';
import { hasReservedMarker, isReservedUsername } from '@/lib/reservedUsernames';
import { renameAuthorshipQueries } from '@/lib/accountMerge';

export async function GET(request: NextRequest) {
  try {
    const userId = await getSessionUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    const user = await getPublicUserById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
  }
}

const MAX_NAME_ATTEMPTS = 10;

/** Starts a guest session. The guest's name is always made here: a visitor used to be able to send one, which let
 *  anyone write under any free name without proving who they were. Choosing a name now takes an account
 *  (/api/users/auth). */
export async function POST() {
  try {
    for (let attempt = 0; attempt < MAX_NAME_ATTEMPTS; attempt++) {
      try {
        const result = await sql`INSERT INTO users (username) VALUES (${generateUsername()}) RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username, false AS has_password`;
        return startSession(NextResponse.json(result[0]), result[0].id, GUEST_CREDENTIALS);
      } catch (insertError: any) {
        // A generated name that is already taken: try another
        if (insertError?.code !== '23505' || insertError?.constraint !== 'users_username_key') throw insertError;
      }
    }
    return NextResponse.json({ error: 'Failed to generate unique username' }, { status: 500 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

const userColumns = sql`id, username, created_at, performed_program_ids, is_admin, ever_set_username`;

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { performedProgramIds } = body;
    const username = typeof body.username === 'string' ? body.username.trim() : body.username;
    const sessionUser = await getSessionUser(request);

    if (!sessionUser) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }
    const userId = sessionUser.id;

    if (username !== undefined) {
      // Only an account someone can log in to may hold a chosen name; a guest keeps the one the site generated
      if (sessionUser.credentials.password_hash === null && sessionUser.credentials.google_sub === null) {
        return NextResponse.json({ error: 'Create an account to choose your name' }, { status: 403 });
      }
      if (typeof username !== 'string' || username.length < 3) {
        return NextResponse.json({ error: 'Username must be at least 3 characters' }, { status: 400 });
      }
      if (hasReservedMarker(username)) {
        return NextResponse.json({ error: 'Usernames can\u2019t contain [ or ]' }, { status: 400 });
      }
      if (isReservedUsername(username)) {
        return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
      }
    }

    let result;
    try {
      if (username !== undefined) {
        // The old name's songs and programs move to the new one in the same step, so the freed name owns nothing
        // that whoever takes it next could claim.
        const renames = sessionUser.username && sessionUser.username !== username ? renameAuthorshipQueries(sessionUser.username, username) : [];
        const update = performedProgramIds !== undefined
          ? sql`UPDATE users SET username = ${username}, performed_program_ids = ${performedProgramIds}, ever_set_username = true WHERE id = ${userId} RETURNING ${userColumns}`
          : sql`UPDATE users SET username = ${username}, ever_set_username = true WHERE id = ${userId} RETURNING ${userColumns}`;
        // The rename goes first: if the name is taken it fails before any authorship has moved
        const results = await sql.transaction([update, ...renames]);
        result = results[0] as Record<string, unknown>[];
      } else if (performedProgramIds !== undefined) {
        result = await sql`UPDATE users SET performed_program_ids = ${performedProgramIds} WHERE id = ${userId} RETURNING ${userColumns}`;
      } else {
        return NextResponse.json({ error: 'username or performedProgramIds is required' }, { status: 400 });
      }
    } catch (updateError: any) {
      // Check if it's a duplicate key error for username
      if (updateError?.code === '23505' && updateError?.constraint === 'users_username_key' && username !== undefined) {
        return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
      }
      throw updateError;
    }
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
