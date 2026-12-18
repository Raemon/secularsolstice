'use client';

import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';

// A song's page: title and the versions list above the selected version.
const SongPageLayout = ({songId, title, createdBy, nav, disableClose = false, children}: {
  songId: string;
  title: string;
  createdBy: string | null;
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
          createdBy={createdBy}
          onClose={() => router.push('/songs')}
          disableClose={disableClose}
          hideCloseOnMobile
        />
        <div className="mt-12">{nav}</div>
        {children}
      </main>
    </div>
  );
};

export default SongPageLayout;
