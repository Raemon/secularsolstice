import { useEffect, useRef } from 'react';
import { useProgramViewsBar } from '../ProgramViews';

const SCROLLBAR_FADE_DELAY_MS = 800;

export const useStickyTocScroll = () => {
  const tocRef = useRef<HTMLDivElement>(null);
  const { bar } = useProgramViewsBar();

  useEffect(() => {
    const toc = tocRef.current;
    if (!toc || !bar) return;

    const stayBelowViewLinks = () => {
      toc.style.setProperty('--toc-top', `${Math.max(0, bar.getBoundingClientRect().bottom)}px`);
    };
    const barResized = new ResizeObserver(stayBelowViewLinks);

    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const revealScrollbarWhileScrolling = () => {
      toc.classList.add('is-scrolling');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => toc.classList.remove('is-scrolling'), SCROLLBAR_FADE_DELAY_MS);
    };

    stayBelowViewLinks();
    barResized.observe(bar);
    window.addEventListener('scroll', stayBelowViewLinks, { passive: true });
    toc.addEventListener('scroll', revealScrollbarWhileScrolling, { passive: true });
    return () => {
      clearTimeout(fadeTimer);
      barResized.disconnect();
      window.removeEventListener('scroll', stayBelowViewLinks);
      toc.removeEventListener('scroll', revealScrollbarWhileScrolling);
    };
  }, [bar]);

  return tocRef;
};
