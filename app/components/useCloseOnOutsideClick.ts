import { useEffect } from 'react';

export const useCloseOnOutsideClick = (open: boolean, ref: React.RefObject<HTMLElement | null>, close: () => void) => {
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open, ref, close]);
};
