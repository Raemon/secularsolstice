import type { Program } from '../../types';
import type { FullVersion } from '../../ProgramDataProvider';

export type Entry =
  | { type: 'program'; program: Program; level: number }
  | { type: 'programHeading'; program: Program; level: number }
  | { type: 'version'; version: FullVersion; level: number };

export const buildProgramEntries = (
  root: Program,
  versions: Record<string, FullVersion | null>,
  programMap: Record<string, Program>,
): Entry[] => {
  const entries: Entry[] = [];
  const visited = new Set<string>();
  const visit = (program: Program, level: number) => {
    if (visited.has(program.id)) return;
    visited.add(program.id);
    entries.push({ type: level > 0 ? 'programHeading' : 'program', program, level });
    program.elementIds.forEach((id) => {
      const version = versions[id];
      if (version) entries.push({ type: 'version', version, level: level + 1 });
    });
    program.programIds.forEach((childId) => programMap[childId] && visit(programMap[childId], level + 1));
  };
  visit(root, 0);
  return entries;
};
