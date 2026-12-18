'use client';

import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import ProgramItem from './ProgramItem';
import SearchInput from '../songs/SearchInput';
import SortDropdown from '../components/SortDropdown';
import { PROGRAM_SORT_CHOICES, sortPrograms, type ProgramSortOption } from './programSort';
import { toolbarButtonClass } from '../components/toolbarButtonClass';
import NewProgramButton from './programBrowser/components/NewProgramButton';
import ImportProgramButton from './assistant/ImportProgramButton';
import { useProgramData } from './ProgramDataProvider';
import ShowArchivedButton from '../components/ShowArchivedButton';

const ProgramsList = () => {
  const { programs, cacheProgram } = useProgramData();
  const searchParams = useSearchParams();
  const cityParam = searchParams.get('city');
  const [search, setSearch] = useState(cityParam || '');
  useEffect(() => { if (cityParam) setSearch(cityParam); }, [cityParam]);
  const [sortOption, setSortOption] = useState<ProgramSortOption>('recently-updated');
  const [showArchived, setShowArchived] = useState(false);

  const topLevelPrograms = useMemo(() => programs.filter((p) => !p.isSubprogram), [programs]);
  const archivedCount = topLevelPrograms.filter((p) => p.archived).length;

  const filteredPrograms = useMemo(() => {
    let result = showArchived ? topLevelPrograms : topLevelPrograms.filter((p) => !p.archived);
    if (search.trim()) {
      const lowerSearch = search.toLowerCase();
      result = result.filter((p) => p.title.toLowerCase().includes(lowerSearch));
    }
    return sortPrograms(result, sortOption);
  }, [topLevelPrograms, search, sortOption, showArchived])

  if (!topLevelPrograms.length) {
    return <div className="p-8 text-gray-400 text-center">No programs yet.</div>
  }

  return (
    <div>
      <div className="mx-auto max-w-[618px]">
        <div className="flex flex-wrap gap-y-2 gap-x-3 items-center sticky top-0 bg-[#11101b] px-3 sm:px-0 py-3 md:py-4 z-10">
          <SearchInput placeholder="Search programs..." searchTerm={search} onSearchChange={setSearch} />
          <SortDropdown choices={PROGRAM_SORT_CHOICES} value={sortOption} onChange={setSortOption} />
          <NewProgramButton buttonText="New Program" className={toolbarButtonClass} onProgramCreated={cacheProgram} />
          <ImportProgramButton />
        </div>
        {filteredPrograms.map((program) => (
          <div key={program.id} className={program.archived ? 'opacity-60' : undefined}>
            <ProgramItem program={program} />
          </div>
        ))}
        <ShowArchivedButton count={archivedCount} shown={showArchived} onToggle={() => setShowArchived(!showArchived)} className="px-3 sm:px-0 py-3" />
        {search && !filteredPrograms.length && (
          <div className="text-gray-400">No programs match "{search}"</div>
        )}
      </div>
    </div>
  );
};

export default ProgramsList;