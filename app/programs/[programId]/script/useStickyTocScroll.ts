import { useEffect, useRef } from 'react';

const HEADER_OFFSET_PX = 50;
const SCROLLBAR_FADE_DELAY_MS = 800;

export const useStickyTocScroll = () => {
  const tocRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const toc = tocRef.current;
    if (!toc) return;

    const followHeaderOutOfView = () => {
      toc.style.setProperty('--toc-top', `${Math.max(0, HEADER_OFFSET_PX - window.scrollY)}px`);
    };

    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const revealScrollbarWhileScrolling = () => {
      toc.classList.add('is-scrolling');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => toc.classList.remove('is-scrolling'), SCROLLBAR_FADE_DELAY_MS);
    };

    followHeaderOutOfView();
    window.addEventListener('scroll', followHeaderOutOfView, { passive: true });
    toc.addEventListener('scroll', revealScrollbarWhileScrolling, { passive: true });
    return () => {
      clearTimeout(fadeTimer);
      window.removeEventListener('scroll', followHeaderOutOfView);
      toc.removeEventListener('scroll', revealScrollbarWhileScrolling);
    };
  }, []);

  return tocRef;
};
