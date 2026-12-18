import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { latestProgramVersionCte, mapProgramRow, type ProgramRow } from '@/lib/programsRepository';
import { serverError } from '@/lib/apiErrors';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : 10;
    const rows = await sql`
      with latest_versions as (${latestProgramVersionCte()})
      select p.id, lv.title, lv.element_ids, lv.program_ids, lv.created_at, lv.is_subprogram, lv.created_by, lv.archived, lv.video_url, lv.print_program_foreword, lv.print_program_epitaph, lv.program_date, lv.locked, lv.draft
      from programs p
      join latest_versions lv on lv.program_id = p.id
      where lv.archived = false and lv.is_subprogram = false and lv.draft = false
      order by lv.created_at desc
      limit ${limit}
    `;
    const programs = (rows as ProgramRow[]).map(mapProgramRow);
    return NextResponse.json({ programs });
  } catch (error) {
    return serverError('Failed to load recent programs', error);
  }
}
