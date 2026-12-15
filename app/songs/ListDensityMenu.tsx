'use client';

import { useRef, useState } from 'react';
import CaretDown from '../components/CaretDown';
import { menuItemClass, menuPanelClass } from '../components/menuClasses';
import Tooltip from '../components/Tooltip';
import { useCloseOnOutsideClick } from '../components/useCloseOnOutsideClick';

export type ListDensity = 'compact' | 'expanded';

const DENSITY_CHOICES: { value: ListDensity; label: string; description: string }[] = [
  { value: 'compact', label: 'Dense', description: 'Just song titles' },
  { value: 'expanded', label: 'Expanded', description: 'Show all versions of each song/speech' },
];

// Switches the song list between one line per song and the full list of each song's versions.
// A custom menu rather than a native <select> so each option can carry a tooltip.
const ListDensityMenu = ({density, onChange}: {density: ListDensity; onChange: (density: ListDensity) => void}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useCloseOnOutsideClick(open, ref, close);
  const current = DENSITY_CHOICES.find(choice => choice.value === density);

  return (
    <div className="relative" ref={ref} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`List density: ${current?.label}`}
        className="flex items-center gap-2 text-xs leading-tight whitespace-nowrap pl-1 pr-1 py-2 md:py-1.5 text-gray-300 hover:text-white focus-visible:underline outline-none"
      >
        {current?.label} <CaretDown className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className={`absolute left-0 top-full mt-1.5 min-w-[120px] ${menuPanelClass}`}>
          {DENSITY_CHOICES.map(choice => (
            <Tooltip key={choice.value} content={choice.description} placement="right" inlineBlock wrapperClassName="w-full">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={choice.value === density}
                onClick={() => { onChange(choice.value); close(); }}
                className={`${menuItemClass} ${choice.value === density ? 'bg-white/5 text-white' : ''}`}
              >
                {choice.label}
              </button>
            </Tooltip>
          ))}
        </div>
      )}
    </div>
  );
};

export default ListDensityMenu;
