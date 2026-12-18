import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { generateUsername } from '@/lib/usernameGenerator';
import { GUEST_CREDENTIALS, getSessionUserId, startSession } from '@/lib/session';
import { getPublicUserById } from '@/lib/usersRepository';
import { isReservedUsername } from '@/lib/reservedUsernames';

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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username } = body;
    if (isReservedUsername(username)) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    // Generate a random username if none provided
    let usernameValue = username || generateUsername();
    const isGenerated = !username;
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      try {
        const result = await sql`INSERT INTO users (username) VALUES (${usernameValue}) RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username`;
        return startSession(NextResponse.json(result[0]), result[0].id, GUEST_CREDENTIALS);
      } catch (insertError: any) {
        // Check if it's a duplicate key error
        if (insertError?.code === '23505' && insertError?.constraint === 'users_username_key') {
          // If username was provided by user, return error
          if (!isGenerated) {
            return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
          }
          // If generated username collides, try again with a new one
          attempts++;
          if (attempts >= maxAttempts) {
            return NextResponse.json({ error: 'Failed to generate unique username' }, { status: 500 });
          }
          usernameValue = generateUsername();
        } else {
          // Re-throw if it's a different error
          throw insertError;
        }
      }
    }

    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, performedProgramIds } = body;
    const userId = await getSessionUserId(request);
    
    if (!userId) {
      return NextResponse.json({ error: 'Not logged in' }, { status: 401 });
    }

    if (isReservedUsername(username)) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    let result;
    try {
      if (username !== undefined && performedProgramIds !== undefined) {
        result = await sql`UPDATE users SET username = ${username}, performed_program_ids = ${performedProgramIds}, ever_set_username = true WHERE id = ${userId} RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username`;
      } else if (username !== undefined) {
        result = await sql`UPDATE users SET username = ${username}, ever_set_username = true WHERE id = ${userId} RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username`;
      } else if (performedProgramIds !== undefined) {
        result = await sql`UPDATE users SET performed_program_ids = ${performedProgramIds} WHERE id = ${userId} RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username`;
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
