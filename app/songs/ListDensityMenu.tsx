'use client';

import CaretDown from '../components/CaretDown';
import MenuItem from '../components/MenuItem';
import MenuPanel from '../components/MenuPanel';
import { useMenu } from '../components/useMenu';

export type ListDensity = 'compact' | 'expanded';

// Switches the song list between one line per song and the full list of each song's versions.
const ListDensityMenu = ({density, onChange}: {density: ListDensity; onChange: (density: ListDensity) => void}) => {
  const menu = useMenu();
  const densityName = density === 'compact' ? 'Dense' : 'Expanded';

  const choose = (chosen: ListDensity) => {
    onChange(chosen);
    menu.close();
  };

  return (
    <div className="relative" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
      <button
        type="button"
        onClick={menu.toggle}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-label={`List density: ${densityName}`}
        className="flex items-center gap-2 text-xs leading-tight whitespace-nowrap pl-1 pr-1 py-2 md:py-1.5 text-gray-300 hover:text-white focus-visible:underline outline-none"
      >
        {densityName} <CaretDown className={`text-gray-400 transition-transform ${menu.open ? 'rotate-180' : ''}`} />
      </button>
      {menu.open && (
        <MenuPanel className="absolute left-0 top-full mt-1.5 min-w-[120px]">
          <MenuItem checked={density === 'compact'} onSelect={() => choose('compact')} tip="Just song titles">Dense</MenuItem>
          <MenuItem checked={density === 'expanded'} onSelect={() => choose('expanded')} tip="Show all versions of each song/speech">Expanded</MenuItem>
        </MenuPanel>
      )}
    </div>
  );
};

export default ListDensityMenu;
