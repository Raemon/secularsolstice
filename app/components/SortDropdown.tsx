'use client';

import InlineSelect, { type InlineSelectChoice } from './InlineSelect';

export type ListSortOption = 'alphabetical' | 'recently-updated';

export const LIST_SORT_CHOICES: InlineSelectChoice<ListSortOption>[] = [
  { value: 'recently-updated', label: 'Recent' },
  { value: 'alphabetical', label: 'A–Z' },
];

const SortDropdown = <T extends string>(props: {value: T, choices: InlineSelectChoice<T>[], onChange: (value: T) => void}) => (
  <InlineSelect {...props} ariaLabel="Sort order" />
);

export default SortDropdown;
