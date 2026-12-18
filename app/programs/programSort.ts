import type { InlineSelectChoice } from '../components/InlineSelect';
import { compareProgramDatesDesc } from '@/lib/programDate';
import type { Program } from './types';

export type ProgramSortOption = 'recently-updated' | 'recently-performed' | 'alphabetical';

export const PROGRAM_SORT_CHOICES: InlineSelectChoice<ProgramSortOption>[] = [
  { value: 'recently-updated', label: 'Last updated' },
  { value: 'recently-performed', label: 'Recently Performed' },
  { value: 'alphabetical', label: 'A–Z' },
];

// A program's createdAt is when its latest version was saved, i.e. when it was last updated.
const byLastUpdated = (a: Program, b: Program) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

export const sortPrograms = (programs: Program[], option: ProgramSortOption): Program[] => {
  const compare = {
    'recently-updated': byLastUpdated,
    'recently-performed': (a: Program, b: Program) => compareProgramDatesDesc(a.programDate, b.programDate) || byLastUpdated(a, b),
    'alphabetical': (a: Program, b: Program) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()),
  }[option];
  return [...programs].sort(compare);
};
