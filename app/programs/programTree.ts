import type { Program } from './types';

export const collectProgramIds = (rootId: string, programMap: Record<string, Program>): string[] => {
  const ids: string[] = [];
  const visit = (id: string) => {
    if (!programMap[id] || ids.includes(id)) return;
    ids.push(id);
    programMap[id].programIds.forEach(visit);
  };
  visit(rootId);
  return ids;
};

export const collectVersionIds = (rootId: string, programMap: Record<string, Program>): string[] =>
  Array.from(new Set(collectProgramIds(rootId, programMap).flatMap((id) => programMap[id].elementIds)));

export const byId = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.fromEntries(items.map((item) => [item.id, item]));
