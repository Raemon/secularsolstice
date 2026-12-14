'use client';

import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Program } from './types';
import ProgramItem from './ProgramItem';
import SearchInput from '../songs/SearchInput';
import SortDropdown, { LIST_SORT_CHOICES, type ListSortOption } from '../components/SortDropdown';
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
    <div>
      <div className="mx-auto max-w-[618px]">
        <div className="flex flex-wrap gap-y-2 gap-x-3 items-center sticky top-0 bg-[#11101b] px-3 sm:px-0 py-3 md:py-4 z-10">
          <SearchInput placeholder="Search programs..." searchTerm={search} onSearchChange={setSearch} />
          <SortDropdown choices={LIST_SORT_CHOICES} value={sortOption} onChange={setSortOption} />
          <NewProgramButton buttonText="New Program" className={toolbarButtonClass} />
          <ImportProgramButton />
        </div>
        {filteredPrograms.map((program) => (
          <ProgramItem key={program.id} program={program} />
        ))}
        {loadingMore && <span className="text-xs text-gray-400 block py-2">loading...</span>}
        {search && !filteredPrograms.length && (
          <div className="text-gray-400">No programs match "{search}"</div>
        )}
      </div>
    </div>
  );
};

export default ProgramsList;