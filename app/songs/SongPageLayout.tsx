'use client';

import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';

// A song's page: the versions list on the left (under the title on small
// screens) and the selected version centered, nudged slightly right.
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
    <div className="w-full px-4 sm:px-8 pb-24 lg:grid lg:grid-cols-[minmax(11rem,1fr)_minmax(0,52rem)_minmax(0,0.6fr)] lg:gap-x-10">
      <aside className="hidden lg:block justify-self-end w-full max-w-[16rem] sticky top-8 self-start pt-2">
        {nav}
      </aside>
      <main className="min-w-0 max-w-[52rem] mx-auto w-full">
        <SongInfoHeader
          songId={songId}
          title={title}
          tags={tags}
          onClose={() => router.push('/songs')}
          disableClose={disableClose}
        />
        <div className="lg:hidden mt-6">{nav}</div>
        {children}
      </main>
    </div>
  );
};

export default SongPageLayout;
