'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Program } from '../programs/types';
import ProgramItem from '../programs/ProgramItem';
import SortDropdown from '../components/SortDropdown';
import { PROGRAM_SORT_CHOICES, sortPrograms, type ProgramSortOption } from '../programs/programSort';

export const FeedbackProgramList = () => {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<ProgramSortOption>('recently-performed');
  const sortedPrograms = useMemo(() => sortPrograms(programs, sortOption), [programs, sortOption]);

  const loadPrograms = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/programs');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load programs');
      }
      const data = await response.json();
      setPrograms((data.programs || []).filter((p: Program) => !p.isSubprogram && !p.archived));
      setError(null);
    } catch (err) {
      console.error('Failed to load programs:', err);
      setError(err instanceof Error ? err.message : 'Failed to load programs');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  if (isLoading) {
    return <div className="p-8 text-gray-400 text-center">Loading programs...</div>;
  }

  if (error) {
    return <div className="p-8 text-red-400 text-center">Error: {error}</div>;
  }

  if (!programs.length) {
    return <div className="p-8 text-gray-400 text-center">No programs yet.</div>;
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex justify-end px-3 sm:px-0 py-3 md:py-4">
        <SortDropdown choices={PROGRAM_SORT_CHOICES} value={sortOption} onChange={setSortOption} />
      </div>
      <div>
        {sortedPrograms.map((program) => (
          <ProgramItem key={program.id} program={program} href={`/programs/${program.id}/feedback`} />
        ))}
      </div>
    </div>
  );
};