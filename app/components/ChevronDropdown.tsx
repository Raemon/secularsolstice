'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import CaretDown from './CaretDown';
import { menuItemClass, menuPanelClass } from './menuClasses';

type ChevronDropdownOption = {
  value: string;
  label: string;
};

const ChevronDropdown = ({value, options, onChange, placeholder, footer}: {value: string | null, options: ChevronDropdownOption[], onChange: (value: string | null) => void, placeholder?: string, footer?: ReactNode}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);


  return (
    <div className="relative flex items-center gap-1" ref={dropdownRef}>
      <button type="button" onClick={() => setIsOpen(!isOpen)} aria-label="Show options" aria-expanded={isOpen} className="flex items-center justify-center h-7 w-7 text-gray-400 hover:text-white">
        <CaretDown className={isOpen ? 'rotate-180' : ''} />
      </button>
      {isOpen && (
        <div className={`absolute mt-1 min-w-[220px] top-full left-0 ${menuPanelClass}`}>
          <div className="max-h-[300px] overflow-y-auto">
            {placeholder && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                }}
                className={`${menuItemClass} ${!value ? 'text-primary font-semibold' : ''}`}
              >
                {placeholder}
              </button>
            )}
            {options.map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={`${menuItemClass} ${option.value === value ? 'text-primary font-semibold' : ''}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {footer && (
            <div className="border-t border-white/15 w-full text-left px-3 py-1.5 text-sm text-link hover:bg-white/10 cursor-pointer">
              {footer}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ChevronDropdown;

