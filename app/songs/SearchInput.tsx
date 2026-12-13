import { forwardRef } from 'react';

const SearchInput = forwardRef<HTMLInputElement, {
  searchTerm: string;
  onSearchChange: (value: string) => void;
}>(({searchTerm, onSearchChange}, ref) => {
  return (
    <input
      ref={ref}
      type="text"
      placeholder="Search songs or versions..."
      value={searchTerm}
      onChange={(e) => onSearchChange(e.target.value)}
      className="px-2 py-2 md:py-1 flex-1 basis-full sm:basis-auto min-w-0 bg-transparent border-0 border-b border-gray-500 outline-none text-[14px] placeholder:text-gray-500 sm:max-w-[240px] mr-auto"
    />
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;

