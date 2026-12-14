'use client';

import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Program } from './types';
import ProgramItem from './ProgramItem';
import SortDropdown, { type ListSortOption } from '../components/SortDropdown';
import { toolbarButtonClass } from '../components/toolbarButtonClass';
import NewProgramButton from './programBrowser/components/NewProgramButton';
import ImportProgramButton from './assistant/ImportProgramButton';
import useProgramsProgressiveLoad from '../hooks/useProgramsProgressiveLoad';

type ProgramsListProps = {
  initialPrograms?: Program[];
};

const ProgramsList = ({ initialPrograms }: ProgramsListProps = {}) => {
  const { programs: clientPrograms, loading: clientLoading, loadingMore, error } = useProgramsProgressiveLoad();
  const programs = initialPrograms || clientPrograms;
  const isLoading = initialPrograms ? false : clientLoading;
  const searchParams = useSearchParams();
  const cityParam = searchParams.get('city');
  const [search, setSearch] = useState(cityParam || '');
  useEffect(() => { if (cityParam) setSearch(cityParam); }, [cityParam]);
  const [sortOption, setSortOption] = useState<ListSortOption>('recently-updated');

  const topLevelPrograms = useMemo(() => programs.filter((p) => !p.isSubprogram && !p.archived), [programs]);

  const filteredPrograms = useMemo(() => {
    let result = topLevelPrograms;
    if (search.trim()) {
      const lowerSearch = search.toLowerCase();
      result = result.filter((p) => p.title.toLowerCase().includes(lowerSearch));
    }
    return result.sort((a, b) => {
      if (sortOption === 'alphabetical') {
        return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
      } else {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [topLevelPrograms, search, sortOption])

  if (isLoading) {
    return <div className="p-8 text-gray-400 text-center">Loading programs...</div>
  }

  if (error) {
    return <div className="p-8 text-red-600">Error: {error}</div>
  }

  if (!topLevelPrograms.length) {
    return <div className="p-8 text-gray-400 text-center">No programs yet.</div>
  }

  return (
    <div className="pt-2 sm:pt-8 sm:px-4">
      <div className="mx-auto max-w-xl">
        <div className="flex flex-wrap gap-2 items-center sticky top-0 bg-[#11101b] px-3 sm:px-0 py-4 z-10">
          <input
            type="text"
            placeholder="Search programs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-2 py-1 w-full max-w-md bg-transparent border-0 border-b border-gray-500 outline-none text-sm max-w-[200px] min-w-[140px] flex-1 mr-auto"
          />
          <SortDropdown value={sortOption} onChange={setSortOption} />
          <NewProgramButton buttonText="New Program" className={toolbarButtonClass} />
          <ImportProgramButton />
        </div>
        {filteredPrograms.map((program) => (
          <ProgramItem key={program.id} program={program} />
        ))}
        {loadingMore && <span className="text-xs text-gray-500 block py-2">loading...</span>}
        {search && !filteredPrograms.length && (
          <div className="text-gray-400">No programs match "{search}"</div>
        )}
      </div>
    </div>
  );
};

export default ProgramsList;