'use client';
import { GlobePopupShell } from './GlobePopupShell';
import Link from 'next/link';
import type { ProgramWithLocation } from '../../lib/programLocations';

export const ProgramsPopup = ({programs, city, screenCoords, onClose}: {
  programs: ProgramWithLocation[];
  city: string;
  screenCoords: { x: number; y: number };
  onClose: () => void;
}) => {
  if (!programs.length) return null;

  return (
    <GlobePopupShell screenCoords={screenCoords} className="max-w-[280px]">
      <div className="font-georgia font-semibold text-lg mb-2">{city} Solstice Programs</div>
      <div className="flex flex-col gap-1 max-h-[300px] overflow-y-auto">
        {programs.map((program) => (
          <Link
            key={program.id}
            href={`/programs/${program.id}/script`}
            className="text-sm text-link hover:underline"
          >
            {program.title}
          </Link>
        ))}
        <span className="text-xs text-gray-300 italic mt-2">Click to read</span>
      </div>
    </GlobePopupShell>
  );
};