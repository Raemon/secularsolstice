import { useEffect } from 'react';

const MIN_INTERVAL_MS = 10_000;

// Long-lived providers never remount, so they refetch when the tab is looked at again.
const useRevalidateOnFocus = (revalidate: () => void) => {
  useEffect(() => {
    let last = Date.now();
    const onFocus = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < MIN_INTERVAL_MS) return;
      last = Date.now();
      revalidate();
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [revalidate]);
};

export default useRevalidateOnFocus;
