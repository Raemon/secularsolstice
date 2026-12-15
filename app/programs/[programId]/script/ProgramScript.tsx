'use client';

import { useMemo } from 'react';
import { CHORDMARK_STYLES } from '@/app/chordmark-converter/chordmarkStyles';
import { ScrollHandler } from './ScrollHandler';
import ProgramScriptContent from './ProgramScriptContent';
import type { Program } from '../../types';
import { useProgramData, useProgramFullVersions, type FullVersion } from '../../ProgramDataProvider';

type ProgramScriptProps = {
  programId: string;
};

type ScriptSongVersion = FullVersion & { songTitle: string };

type Entry =
  | { type: 'program'; program: Program; level: number }
  | { type: 'programHeading'; program: Program; level: number }
  | { type: 'version'; version: ScriptSongVersion; level: number };

function buildProgramEntries(
  selectedProgram: Program,
  versions: Record<string, FullVersion>,
  programMap: Record<string, Program>,
): Entry[] {
  const entries: Entry[] = [];
  const stack = [{ program: selectedProgram, level: 0 }];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || visited.has(current.program.id)) continue;

    visited.add(current.program.id);
    const { program, level } = current;

    entries.push({ type: level > 0 ? 'programHeading' : 'program', program, level });

    program.elementIds.forEach((versionId) => {
      const version = versions[versionId];
      if (version) {
        entries.push({ type: 'version', version: { ...version, songTitle: version.songTitle ?? '' }, level: level + 1 });
      }
    });

    const childPrograms = program.programIds
      .map((childId) => programMap[childId])
      .filter(Boolean);

    for (let i = childPrograms.length - 1; i >= 0; i--) {
      stack.push({ program: childPrograms[i], level: level + 1 });
    }
  }

  return entries;
}

const Message = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-[#11101b] text-gray-100 flex items-center justify-center print:bg-white print:text-black">
    <div>{children}</div>
  </div>
);

const ProgramScript = ({ programId }: ProgramScriptProps) => {
  const { programs, programMap, fullVersions, error } = useProgramData();
  const { isLoaded, failed } = useProgramFullVersions(programId);
  const selectedProgram = programMap[programId];

  const entries = useMemo(
    () => (selectedProgram && isLoaded ? buildProgramEntries(selectedProgram, fullVersions, programMap) : []),
    [selectedProgram, isLoaded, fullVersions, programMap],
  );

  if (error || failed) return <Message>Error: {error ?? 'Failed to load program'}</Message>;
  if (!programs) return <Message><span className="text-gray-400">Loading program…</span></Message>;
  if (!selectedProgram) return <Message>Program not found</Message>;
  if (!isLoaded) return <Message><span className="text-gray-400">Loading {selectedProgram.title}…</span></Message>;

  return (
    <div className="min-h-screen bg-[#11101b] text-gray-100 flex flex-col lg:flex-row mx-auto lg:justify-center print:block print:bg-white print:text-black">
      <style dangerouslySetInnerHTML={{ __html: CHORDMARK_STYLES }} />
      <ScrollHandler />
      <ProgramScriptContent
        programId={selectedProgram.id}
        contentEntries={entries}
        tocEntries={entries}
      />
    </div>
  );
};

export default ProgramScript;
