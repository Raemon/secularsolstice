'use client';

import { useLayoutEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import SongsListPanel from './SongsListPanel';

// The song list stays mounted (hidden) while a song is open, so its search
// and sort survive, and going back restores where you were scrolled to.
const useListScrollRestoration = (hasDetail: boolean) => {
  const listScrollY = useRef(0);
  const wasDetail = useRef(hasDetail);
  useLayoutEffect(() => {
    const onScroll = () => { if (!wasDetail.current) listScrollY.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    if (hasDetail === wasDetail.current) return;
    wasDetail.current = hasDetail;
    window.scrollTo(0, hasDetail ? 0 : listScrollY.current);
  }, [hasDetail]);
};

const SongsBrowserShell = ({ children }: { children: React.ReactNode }) => {
  const params = useParams<{ songId?: string }>();
  const hasDetail = Boolean(params?.songId);
  useListScrollRestoration(hasDetail);

  return (
    <div className="min-h-[calc(100vh-250px)] pt-2 sm:pt-8 relative">
      <div className={hasDetail ? 'hidden' : ''}>
        <h2 className="text-4xl sm:text-5xl font-georgia mx-auto text-center my-6 sm:my-12">Songs &amp; Speeches</h2>
        <div className="flex justify-center">
          <SongsListPanel hasDetail={hasDetail} />
        </div>
      </div>
      {children}
    </div>
  );
};

export default SongsBrowserShell;
