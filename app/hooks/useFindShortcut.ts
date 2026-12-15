import { useEffect, type RefObject } from 'react';

// Cmd/Ctrl+F focuses the page's search bar once; the next press (or any press
// while the search bar is already focused) falls through to the browser's find.
const useFindShortcut = (inputRef: RefObject<HTMLInputElement | null>) => {
  useEffect(() => {
    let interceptedLast = false;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      const input = inputRef.current;
      // Hidden inputs (e.g. the songs list while a song is open) can't take focus.
      const usable = input && input.offsetParent !== null && document.activeElement !== input;
      if (!usable || interceptedLast) {
        interceptedLast = false;
        return;
      }
      e.preventDefault();
      interceptedLast = true;
      input.focus();
      input.select();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [inputRef]);
};

export default useFindShortcut;
