'use client';

import Tooltip from '../components/Tooltip';
import { toolbarButtonClass } from '../components/toolbarButtonClass';

export type ListDensity = 'compact' | 'expanded';

const CompactIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M2 3.5h12M2 6.5h12M2 9.5h12M2 12.5h12" />
  </svg>
);

const ExpandedIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M2 3h5M2 7.5h5M2 12h5M9.5 2.5h4.5M9.5 4.5h4.5M9.5 7h4.5M9.5 9h4.5M9.5 11.5h4.5M9.5 13.5h4.5" />
  </svg>
);

// Switches the song list between one line per song and the full list of each song's files.
const ListDensityToggle = ({density, onChange}: {density: ListDensity; onChange: (density: ListDensity) => void}) => {
  const isCompact = density === 'compact';
  const label = isCompact ? 'Show files' : 'Show titles only';
  return (
    <Tooltip content={label} placement="bottom">
      <button
        type="button"
        onClick={() => onChange(isCompact ? 'expanded' : 'compact')}
        aria-label={label}
        aria-pressed={!isCompact}
        className={`${toolbarButtonClass} flex items-center text-gray-400`}
      >
        {isCompact ? <CompactIcon /> : <ExpandedIcon />}
      </button>
    </Tooltip>
  );
};

export default ListDensityToggle;
