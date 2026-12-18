import { NextRequest, NextResponse } from 'next/server';
import { getProgramById, updateProgramElementIds, updateProgram } from '../../../../lib/programsRepository';
import { getSessionUser } from '@/lib/session';
import { actorOf, authorOf } from '@/lib/adminAuth';
import { canLogIn, canModifyLocked } from '@/lib/programAuth';
import { isOwnerOrAdmin } from '@/lib/ownership';
import { isValidProgramDate } from '@/lib/programDate';

export async function GET(request: NextRequest, {params}: {params: Promise<{id: string}>}) {
  try {
    const {id} = await params;
    const program = await getProgramById(id);
    if (!program) {
      return NextResponse.json({error: 'Program not found'}, {status: 404});
    }
    return NextResponse.json({program});
  } catch (error) {
    console.error('Failed to load program:', error);
    return NextResponse.json({error: 'Failed to load program'}, {status: 500});
  }
}

export async function PATCH(request: NextRequest, {params}: {params: Promise<{id: string}>}) {
  try {
    const {id} = await params;
    const body = await request.json();

    // From the session - never trust client-sent userId/isAdmin/userName
    const verifiedUser = await getSessionUser(request);
    
    // Handle element/program ID updates (reordering)
    if ('elementIds' in body || 'programIds' in body) {
      const existingProgram = await getProgramById(id);
      if (!existingProgram) {
        return NextResponse.json({error: 'Program not found'}, {status: 404});
      }
      // If program is locked, no one can rearrange elements/programs
      if (existingProgram.locked) {
        return NextResponse.json({error: 'Cannot rearrange elements in a locked program'}, {status: 403});
      }
      const {elementIds, programIds} = body;
      if (!Array.isArray(elementIds) || !Array.isArray(programIds)) {
        return NextResponse.json({error: 'elementIds and programIds must be arrays'}, {status: 400});
      }
      const program = await updateProgramElementIds(id, elementIds, programIds, (await actorOf(request)).username);
      return NextResponse.json({program});
    }

    const existingProgram = await getProgramById(id);
    if (!existingProgram) {
      return NextResponse.json({error: 'Program not found'}, {status: 404});
    }

    // Handle other field updates
    const canModify = canModifyLocked(existingProgram, verifiedUser);
    
    // If program is locked and user can't modify it, reject all changes
    if (existingProgram.locked && !canModify) {
      return NextResponse.json({error: 'Program is locked'}, {status: 403});
    }

    // If program is locked and user CAN modify it, only allow changing the locked, archived and draft fields
    if (existingProgram.locked && canModify) {
      const allowedKeys = ['locked', 'archived', 'draft', 'userId'];
      const hasDisallowedKeys = Object.keys(body).some(key => !allowedKeys.includes(key));
      if (hasDisallowedKeys) {
        return NextResponse.json({error: 'Can only change locked, archived or draft status on a locked program'}, {status: 403});
      }
    }

    // Locking makes the locker the owner, so it takes a real account: anyone can get a guest session
    if (body.locked === true && !existingProgram.locked && !canLogIn(verifiedUser)) {
      return NextResponse.json({error: 'Sign in with a password or Google to lock a program'}, {status: 401});
    }

    if ('draft' in body && body.draft !== existingProgram.draft && !isOwnerOrAdmin(existingProgram, verifiedUser)) {
      return NextResponse.json({error: 'Only the creator or an admin can change whether a program is a draft'}, {status: 403});
    }

    if ('archived' in body && !isOwnerOrAdmin(existingProgram, verifiedUser)) {
      return NextResponse.json({error: 'Only the creator or an admin can archive a program'}, {status: 403});
    }

    // Only admins can change createdBy
    if ('createdBy' in body && !verifiedUser?.isAdmin) {
      return NextResponse.json({error: 'Only admins can change createdBy'}, {status: 403});
    }
  
    if ('programDate' in body && body.programDate !== null && !(typeof body.programDate === 'string' && isValidProgramDate(body.programDate))) {
      return NextResponse.json({error: 'programDate must be a year (YYYY) or a date (YYYY-MM-DD)'}, {status: 400});
    }

    const updates: Parameters<typeof updateProgram>[1] = {};
    if ('title' in body) updates.title = body.title;
    if ('printProgramForeword' in body) updates.printProgramForeword = body.printProgramForeword;
    if ('printProgramEpitaph' in body) updates.printProgramEpitaph = body.printProgramEpitaph;
    if ('programDate' in body) updates.programDate = body.programDate;
    if ('videoUrl' in body) updates.videoUrl = body.videoUrl;
    if ('isSubprogram' in body) updates.isSubprogram = body.isSubprogram === true;
    if ('locked' in body) updates.locked = body.locked === true;
    if ('archived' in body) updates.archived = body.archived === true;
    if ('draft' in body) updates.draft = body.draft === true;
    const editor = (await actorOf(request)).username;
    // An admin's createdBy goes through the same rule as everywhere else: an existing account, or a name without
    // the brackets that mark automated accounts. A name that breaks it is credited to the admin.
    if ('createdBy' in body) updates.createdBy = typeof body.createdBy === 'string' && body.createdBy.trim() ? await authorOf(request, body.createdBy) : body.createdBy;
    const program = await updateProgram(id, updates, editor);
    return NextResponse.json({program});
  } catch (error) {
    console.error('Failed to update program:', error);
    return NextResponse.json({error: 'Failed to update program'}, {status: 500});
  }
}