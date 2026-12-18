import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { getProgramById, latestProgramVersionCte } from '@/lib/programsRepository';
import { byId, walkPrograms } from '@/app/programs/programTree';

type ProgramRow = {
  id: string;
  title: string;
  element_ids: string[] | null;
  program_ids: string[] | null;
  is_subprogram: boolean;
};

type VersionRow = {
  id: string;
  song_id: string;
  song_title: string;
  label: string;
  content: string | null;
  rendered_content: { htmlLyricsOnly?: string; plainText?: string } | null;
  tags: string[] | null;
};

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id: programId } = await context.params;
  
  try {
    const currentProgram = await getProgramById(programId);
    if (!currentProgram) {
      return NextResponse.json({ error: 'Program not found' }, { status: 404 });
    }

    // Get all programs in one query (joined with latest versions)
    const allPrograms = await sql`
      with latest_versions as (${latestProgramVersionCte()})
      select p.id, lv.title, lv.element_ids, lv.program_ids, lv.is_subprogram
      from programs p
      join latest_versions lv on lv.program_id = p.id
      where lv.archived = false
    ` as ProgramRow[];

    const programs = allPrograms.map(p => ({
      id: p.id,
      title: p.title,
      elementIds: p.element_ids ?? [],
      programIds: p.program_ids ?? [],
      isSubprogram: p.is_subprogram,
    }));
    const programMap = byId(programs);

    // Element ids in depth-first walk order, each program visited once (duplicates kept, as before).
    const versionIds = Array.from(walkPrograms(programMap[programId], programMap), ({ program }) => program.elementIds).flat();
    
    if (versionIds.length === 0) {
      return NextResponse.json({
        program: currentProgram,
        programs,
        versions: {},
      });
    }

    // Get all versions in ONE query
    const versions = await sql`
      select 
        v.id, 
        v.song_id, 
        s.title as song_title,
        v.label,
        v.content,
        v.rendered_content,
        s.tags
      from song_versions v
      join songs s on v.song_id = s.id
      where v.id = ANY(${versionIds})
    ` as VersionRow[];

    type VersionMapValue = {
      id: string;
      songId: string;
      songTitle: string;
      label: string;
      content: string | null;
      renderedContent: { htmlLyricsOnly?: string; plainText?: string } | null;
      tags: string[];
    };

    const versionsMap: Record<string, VersionMapValue> = {};
    versions.forEach((v) => {
      versionsMap[v.id] = {
        id: v.id,
        songId: v.song_id,
        songTitle: v.song_title,
        label: v.label,
        content: v.content,
        renderedContent: v.rendered_content,
        tags: v.tags || [],
      };
    });

    return NextResponse.json({
      program: currentProgram,
      programs,
      versions: versionsMap,
    });
  } catch (error) {
    console.error('Error loading program script:', error);
    return NextResponse.json({ error: 'Failed to load program script' }, { status: 500 });
  }
}