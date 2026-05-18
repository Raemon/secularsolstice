'use client';

import { useParams } from 'next/navigation';
import SongsListPanel from './SongsListPanel';

// Persistent shell: the list panel stays mounted; only `children` (the
// detail slot) changes when a song or version is selected.
const SongsBrowserShell = ({ children }: { children: React.ReactNode }) => {
  const params = useParams<{ songId?: string }>();
  const hasDetail = Boolean(params?.songId);

  return (
    <div className="min-h-[calc(100vh-250px)] pt-8 relative">
      {!hasDetail && (
        <h2 className="text-5xl font-georgia mx-auto text-center my-12">Songs &amp; Speeches</h2>
      )}
      <div className="flex gap-4 justify-center px-2 md:px-0">
        <SongsListPanel hasDetail={hasDetail} />
        {children}
      </div>
    </div>
  );
};

export default SongsBrowserShell;
