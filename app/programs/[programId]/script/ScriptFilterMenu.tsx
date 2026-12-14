'use client';
import { useCallback, useRef, useState } from 'react';
import Tooltip from '@/app/components/Tooltip';
import { menuPanelClass } from '@/app/components/menuClasses';
import { useCloseOnOutsideClick } from '@/app/components/useCloseOnOutsideClick';

export type ScriptFilterOption = { label: string; checked: boolean; onChange: (checked: boolean) => void };

const FilterIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 5h18l-7 8.5V19l-4 2v-7.5z" />
  </svg>
);

const ScriptFilterMenu = ({options}: {options: ScriptFilterOption[]}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useCloseOnOutsideClick(open, ref, close);
  const isFiltering = options.some(option => !option.checked);

  return (
    <div ref={ref} className="relative">
      <Tooltip content="Filter" placement="bottom-end">
        <button
          onClick={() => setOpen(!open)}
          aria-label="Filter"
          aria-expanded={open}
          className={`flex items-center p-2 -m-2 lg:p-0 lg:m-0 hover:opacity-100 ${isFiltering ? 'text-blue-400 opacity-100' : 'opacity-65'}`}
        >
          <FilterIcon />
        </button>
      </Tooltip>
      {open && (
        <div className={`absolute right-0 mt-2 min-w-36 ${menuPanelClass}`}>
          {options.map(option => (
            <label key={option.label} className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-200 hover:bg-white/10 cursor-pointer">
              <input type="checkbox" checked={option.checked} onChange={e => option.onChange(e.target.checked)} className="accent-blue-500" />
              {option.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

export default ScriptFilterMenu;
