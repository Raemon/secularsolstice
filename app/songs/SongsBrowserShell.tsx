'use client';

import { useLayoutEffect, useRef } from 'react';
import { useParams, usePathname } from 'next/navigation';
import SongsListPanel from './SongsListPanel';
import PageTitle from '../components/PageTitle';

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
  const pathname = usePathname();
  const hasDetail = Boolean(params?.songId) || pathname.startsWith('/songs/new/');
  useListScrollRestoration(hasDetail);

  return (
    <div className={`min-h-[calc(100vh-250px)] ${hasDetail ? 'pt-2 sm:pt-8' : ''} relative`}>
      <div className={hasDetail ? 'hidden' : ''}>
        <PageTitle>Songs &amp; Speeches</PageTitle>
        <div className="flex justify-center">
          <SongsListPanel hasDetail={hasDetail} />
        </div>
      </div>
      {children}
    </div>
  );
};

export default SongsBrowserShell;
