import { NextResponse } from 'next/server';
import { listPrograms } from '../../../../lib/programsRepository';
import { toProgramsWithLocations } from '../../../../lib/programLocations';

export async function GET() {
  try {
    return NextResponse.json({ programs: toProgramsWithLocations(await listPrograms()) });
  } catch (error) {
    console.error('Failed to fetch programs with locations:', error);
    return NextResponse.json({ error: 'Failed to fetch programs' }, { status: 500 });
  }
}