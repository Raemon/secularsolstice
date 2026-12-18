import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import useFindShortcut from '../hooks/useFindShortcut';

const DEBOUNCE_MS = 150;

// Keeps its own text so typing stays instant; reports changes to the parent
// debounced (clearing and Enter report immediately). Also claims Cmd/Ctrl+F.
const SearchInput = forwardRef<HTMLInputElement, {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
}>(({searchTerm, onSearchChange, placeholder = 'Search songs or versions...'}, ref) => {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current!, []);
  useFindShortcut(inputRef);

  const [text, setText] = useState(searchTerm);
  const reported = useRef(searchTerm);
  const onChangeRef = useRef(onSearchChange);
  onChangeRef.current = onSearchChange;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Follow changes the parent makes itself (e.g. a ?city= param).
  if (searchTerm !== reported.current) {
    reported.current = searchTerm;
    setText(searchTerm);
  }

  const report = (value: string) => {
    clearTimeout(timer.current);
    if (value === reported.current) return;
    reported.current = value;
    onChangeRef.current(value);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleChange = (value: string) => {
    setText(value);
    clearTimeout(timer.current);
    if (!value) report(value);
    else timer.current = setTimeout(() => report(value), DEBOUNCE_MS);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      placeholder={placeholder}
      value={text}
      onChange={(e) => handleChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') report(text); }}
      className="px-0 py-2 md:py-1.5 flex-1 basis-full sm:basis-auto min-w-0 bg-transparent border-0 border-b border-white/25 focus:border-white/60 transition-colors outline-none text-sm placeholder:text-gray-400 sm:max-w-[260px] mr-auto"
    />
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;
