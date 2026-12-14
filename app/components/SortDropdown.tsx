'use client';

export type ListSortOption = 'alphabetical' | 'recently-updated';

const SortDropdown = ({value, onChange}: {value: ListSortOption, onChange: (value: ListSortOption) => void}) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ListSortOption)}
      aria-label="Sort order"
      className="appearance-none bg-transparent text-[13px] leading-tight text-white whitespace-nowrap pl-1 pr-5 py-2 md:py-1 border-0 border-b border-gray-500 rounded-none cursor-pointer outline-none"
    >
      <option value="recently-updated" className="bg-[#11101b]">Recent</option>
      <option value="alphabetical" className="bg-[#11101b]">A-Z</option>
    </select>
    <span aria-hidden className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-gray-400">▼</span>
  </div>
);

export default SortDropdown;
