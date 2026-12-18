import type { Program } from './types';

type ProgramNode = { id: string; elementIds: string[]; programIds: string[] };

/**
 * How a program reached twice is handled. Both stop cycles.
 * - 'once': each program is visited at most once (first occurrence, preorder).
 * - 'path': a program is skipped only when it is its own ancestor, so a subprogram shared by two siblings appears under each.
 */
export type ProgramDedupe = 'once' | 'path';

/** Depth-first preorder walk from `root`; depth 0 is the root. Child ids missing from `programMap` are skipped. */
export function* walkPrograms<P extends ProgramNode>(
  root: P | null | undefined,
  programMap: Record<string, P>,
  dedupe: ProgramDedupe = 'once',
): Generator<{ program: P; depth: number }> {
  const seen = new Set<string>();
  function* visit(program: P, depth: number): Generator<{ program: P; depth: number }> {
    if (seen.has(program.id)) return;
    seen.add(program.id);
    yield { program, depth };
    for (const childId of program.programIds) {
      if (programMap[childId]) yield* visit(programMap[childId], depth + 1);
    }
    if (dedupe === 'path') seen.delete(program.id);
  }
  if (root) yield* visit(root, 0);
}

export const collectProgramIds = (rootId: string, programMap: Record<string, Program>): string[] =>
  Array.from(walkPrograms(programMap[rootId], programMap), ({ program }) => program.id);

/** Element (version) ids across the tree in walk order, each once. */
export const collectVersionIds = (rootId: string, programMap: Record<string, Program>): string[] =>
  Array.from(new Set(Array.from(walkPrograms(programMap[rootId], programMap)).flatMap(({ program }) => program.elementIds)));

export const byId = <T extends { id: string }>(items: T[]): Record<string, T> =>
  Object.fromEntries(items.map((item) => [item.id, item]));
