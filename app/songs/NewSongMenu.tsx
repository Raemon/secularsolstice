'use client';

import { useRouter } from 'next/navigation';
import CaretDown from '../components/CaretDown';
import MenuItem from '../components/MenuItem';
import MenuPanel from '../components/MenuPanel';
import { toolbarButtonClass } from '../components/toolbarButtonClass';
import { useMenu } from '../components/useMenu';
import useSignInPrompt from '../components/useSignInPrompt';
import { useUser } from '../contexts/UserContext';

const NewSongMenu = () => {
  const router = useRouter();
  const { loading } = useUser();
  const { requireSignIn, signInModal } = useSignInPrompt();
  const menu = useMenu();

  const choose = (href: string) => {
    menu.close();
    requireSignIn(() => router.push(href));
  };

  return (
    <div className="relative" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
      <button
        type="button"
        onClick={menu.toggle}
        disabled={loading}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        className={`${toolbarButtonClass} flex items-center gap-2 disabled:opacity-50`}
      >
        New <CaretDown className={`text-gray-400 transition-transform ${menu.open ? 'rotate-180' : ''}`} />
      </button>
      {menu.open && (
        <MenuPanel className="absolute right-0 top-full mt-1.5 min-w-[140px]">
          <MenuItem onSelect={() => choose('/songs/new/song')}>New Song</MenuItem>
          <MenuItem onSelect={() => choose('/songs/new/speech')}>New Speech</MenuItem>
        </MenuPanel>
      )}
      {signInModal}
    </div>
  );
};

export default NewSongMenu;
