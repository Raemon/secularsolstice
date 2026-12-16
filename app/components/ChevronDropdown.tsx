'use client';

import CaretDown from './CaretDown';
import { menuItemClass } from './menuClasses';
import MenuPanel from './MenuPanel';
import { useMenu } from './useMenu';

type ChevronDropdownOption = {
  value: string;
  label: string;
};

const ChevronDropdown = ({value, options, onChange, placeholder}: {value: string | null, options: ChevronDropdownOption[], onChange: (value: string | null) => void, placeholder?: string}) => {
  const menu = useMenu();

  const choices = placeholder ? [{ value: null, label: placeholder }, ...options] : options;
  const choose = (chosen: string | null) => {
    onChange(chosen);
    menu.close();
  };

  return (
    <div className="relative flex items-center gap-1" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
      <button type="button" onClick={menu.toggle} aria-label="Show options" aria-haspopup="menu" aria-expanded={menu.open} className="flex items-center justify-center h-7 w-7 text-gray-400 hover:text-white">
        <CaretDown className={menu.open ? 'rotate-180' : ''} />
      </button>
      {menu.open && (
        <MenuPanel className="absolute mt-1 min-w-[220px] top-full left-0 max-h-[300px] overflow-y-auto">
          {choices.map(choice => {
            const selected = choice.value === null ? !value : choice.value === value;
            return (
              <button
                key={choice.value ?? '\0placeholder'}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => choose(choice.value)}
                className={`${menuItemClass} ${selected ? 'text-primary font-semibold' : ''}`}
              >
                {choice.label}
              </button>
            );
          })}
        </MenuPanel>
      )}
    </div>
  );
};

export default ChevronDropdown;
