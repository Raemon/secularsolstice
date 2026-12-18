import { useEffect, useRef, useState } from 'react';

/** Fetches JSON from `url` (refetching when it changes), resetting to `initial` while loading. */
export const useJson = <T>(url: string, initial: T, select: (data: unknown) => T = data => data as T) => {
  const [value, setValue] = useState<T>(initial);
  const initialRef = useRef(initial);
  const selectRef = useRef(select);
  selectRef.current = select;

  useEffect(() => {
    let cancelled = false;
    setValue(initialRef.current);
    fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`Failed to fetch ${url}`);
        return response.json();
      })
      .then(data => {
        if (!cancelled) setValue(selectRef.current(data));
      })
      .catch(err => console.error(err));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return [value, setValue] as const;
};
