'use client';

import CaretDown from './CaretDown';

export type ListSortOption = 'alphabetical' | 'recently-updated';

type SortChoice<T extends string> = { value: T; label: string };

export const LIST_SORT_CHOICES: SortChoice<ListSortOption>[] = [
  { value: 'recently-updated', label: 'Recent' },
  { value: 'alphabetical', label: 'A–Z' },
];

const SortDropdown = <T extends string>({value, choices, onChange, ariaLabel = 'Sort order'}: {value: T, choices: SortChoice<T>[], onChange: (value: T) => void, ariaLabel?: string}) => (
  <div className="relative text-gray-300 hover:text-white">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      aria-label={ariaLabel}
      className="appearance-none bg-transparent text-xs leading-tight whitespace-nowrap pl-1 pr-5 py-2 md:py-1.5 border-0 rounded-none cursor-pointer outline-none [field-sizing:content] focus-visible:underline"
    >
      {choices.map(choice => <option key={choice.value} value={choice.value} className="bg-[#11101b]">{choice.label}</option>)}
    </select>
    <CaretDown className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-gray-400" />
  </div>
);

export default SortDropdown;
