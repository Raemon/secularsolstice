import { NextResponse } from 'next/server';
import { listPrograms } from '@/lib/programsRepository';
import { toProgramsWithLocations } from '@/lib/programLocations';
import { getSessionUser } from '@/lib/session';

export async function GET(request: Request) {
  try {
    return NextResponse.json({ programs: toProgramsWithLocations(await listPrograms({ viewer: await getSessionUser(request) })) });
  } catch (error) {
    console.error('Failed to fetch programs with locations:', error);
    return NextResponse.json({ error: 'Failed to fetch programs' }, { status: 500 });
  }
}