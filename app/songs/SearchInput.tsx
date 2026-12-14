import { forwardRef } from 'react';

const SearchInput = forwardRef<HTMLInputElement, {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
}>(({searchTerm, onSearchChange, placeholder = 'Search songs or versions...'}, ref) => {
  return (
    <input
      ref={ref}
      type="text"
      placeholder={placeholder}
      value={searchTerm}
      onChange={(e) => onSearchChange(e.target.value)}
      className="px-0 py-2 md:py-1.5 flex-1 basis-full sm:basis-auto min-w-0 bg-transparent border-0 border-b border-white/25 focus:border-white/60 transition-colors outline-none text-sm placeholder:text-gray-400 sm:max-w-[260px] mr-auto"
    />
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;
