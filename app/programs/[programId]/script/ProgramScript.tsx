'use client';

import { useMemo, type ReactNode } from 'react';
import { CHORDMARK_STYLES } from '@/app/chordmark-converter/chordmarkStyles';
import { ScrollHandler } from './ScrollHandler';
import ProgramScriptContent from './ProgramScriptContent';
import { useProgram, useProgramData } from '../../ProgramDataProvider';
import useProgramFullVersions from '@/app/hooks/useProgramFullVersions';
import { buildProgramEntries } from './scriptEntries';

const Message = ({ children }: { children: ReactNode }) => (
  <div className="min-h-screen bg-[#11101b] text-gray-100 flex items-center justify-center print:bg-white print:text-black">
    <div>{children}</div>
  </div>
);

const ProgramScript = ({ programId }: { programId: string }) => {
  const { programMap, versionMap } = useProgramData();
  const program = useProgram(programId);
  const { versionIds, fullVersions, failed } = useProgramFullVersions(programId, { waitForServer: true });
  // Only the first load waits: songs added later (e.g. from another tab) must not reset scroll.
  const hasContent = versionIds.length === 0 || versionIds.some((id) => id in fullVersions);

  const entries = useMemo(
    () => (program ? buildProgramEntries(program, fullVersions, programMap, versionMap) : []),
    [program, fullVersions, programMap, versionMap],
  );

  if (failed && !hasContent) return <Message>Error: Failed to load songs</Message>;
  if (!program) return <Message>Program not found</Message>;
  if (!hasContent) return <Message><span className="text-gray-400">Loading...</span></Message>;

  return (
    <div className="min-h-screen bg-[#11101b] text-gray-100 flex flex-col lg:flex-row mx-auto lg:justify-center print:block print:bg-white print:text-black">
      <style dangerouslySetInnerHTML={{ __html: CHORDMARK_STYLES }} />
      <ScrollHandler />
      <ProgramScriptContent programId={program.id} entries={entries} />
    </div>
  );
};

export default ProgramScript;
