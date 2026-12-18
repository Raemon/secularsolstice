'use client';
import { useState } from 'react';
import ProgramItem from './programs/ProgramItem';
import type { Program } from './programs/types';
import Link from 'next/link';
import useProgramsProgressiveLoad from './hooks/useProgramsProgressiveLoad';
import ShowArchivedButton from './components/ShowArchivedButton';

const SHOWN = 4;

type RecentProgramsProps = {
  initialPrograms?: Program[];
};

const RecentPrograms = ({ initialPrograms }: RecentProgramsProps = {}) => {
  const { programs: clientPrograms, loading: clientLoading } = useProgramsProgressiveLoad();
  const programs = initialPrograms || clientPrograms;
  const loading = initialPrograms ? false : clientLoading;
  const [showArchived, setShowArchived] = useState(false);
  // Top-level programs that aren't drafts, newest first
  const listed = programs
    .filter((p) => !p.isSubprogram && !p.draft)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  // Archived programs recent enough to be listed here; the toggle appears only when there are some.
  const archivedCount = listed.slice(0, SHOWN).filter((p) => p.archived).length;
  const recentPrograms = listed.filter((p) => showArchived || !p.archived).slice(0, SHOWN);

  if (loading) return <div className="text-gray-400 text-sm">Loading...</div>;
  if (!recentPrograms.length) return <div className="text-gray-400 text-sm">No recent programs</div>;

  return (
    <div>
      {recentPrograms.map(program => (
        <div key={program.id} className={program.archived ? 'opacity-60' : undefined}>
          <ProgramItem program={program} />
        </div>
      ))}
      <div className="flex items-center justify-between px-3 sm:px-4 py-3">
        <ShowArchivedButton count={archivedCount} shown={showArchived} onToggle={() => setShowArchived(!showArchived)} />
        <Link href="/programs" className="text-gray-400 hover:text-white text-xs ml-auto">View all</Link>
      </div>
    </div>
  );
};

export default RecentPrograms;