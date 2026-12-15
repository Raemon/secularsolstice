import type { Program, VersionOption } from '../../types';
import type { FullVersion } from '../../ProgramDataProvider';

export type Entry =
  | { type: 'program'; program: Program; level: number }
  | { type: 'programHeading'; program: Program; level: number }
  | { type: 'version'; version: FullVersion; level: number };

export const buildProgramEntries = (
  root: Program,
  versions: Record<string, FullVersion | null>,
  programMap: Record<string, Program>,
  versionMap: Record<string, VersionOption>,
): Entry[] => {
  // Titles and tags belong to the song and can change, so the song list's copy wins over the cached one.
  const withSongInfo = (version: FullVersion): FullVersion => {
    const option = versionMap[version.id];
    return option ? { ...version, songTitle: option.songTitle, tags: option.tags } : version;
  };
  const entries: Entry[] = [];
  const visited = new Set<string>();
  const visit = (program: Program, level: number) => {
    if (visited.has(program.id)) return;
    visited.add(program.id);
    entries.push({ type: level > 0 ? 'programHeading' : 'program', program, level });
    program.elementIds.forEach((id) => {
      const version = versions[id];
      if (version) entries.push({ type: 'version', version: withSongInfo(version), level: level + 1 });
    });
    program.programIds.forEach((childId) => programMap[childId] && visit(programMap[childId], level + 1));
  };
  visit(root, 0);
  return entries;
};
