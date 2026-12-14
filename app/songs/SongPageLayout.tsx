'use client';

import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';

// A song's page: title, tags and the versions list above the selected version.
const SongPageLayout = ({songId, title, tags, nav, disableClose = false, children}: {
  songId: string;
  title: string;
  tags: string[];
  nav: React.ReactNode;
  disableClose?: boolean;
  children: React.ReactNode;
}) => {
  const router = useRouter();
  return (
    <div className="w-full px-4 sm:px-8 pb-24">
      <main className="min-w-0 max-w-[680px] mx-auto w-full">
        <SongInfoHeader
          songId={songId}
          title={title}
          tags={tags}
          onClose={() => router.push('/songs')}
          disableClose={disableClose}
          hideCloseOnMobile
        />
        <div className="mt-8">{nav}</div>
        {children}
      </main>
    </div>
  );
};

export default SongPageLayout;
