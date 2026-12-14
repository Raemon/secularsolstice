'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import CaretDown from '../components/CaretDown';
import { menuItemClass, menuPanelClass } from '../components/menuClasses';
import { toolbarButtonClass } from '../components/toolbarButtonClass';
import { useCloseOnOutsideClick } from '../components/useCloseOnOutsideClick';
import useSignInPrompt from '../components/useSignInPrompt';
import { useUser } from '../contexts/UserContext';

const NEW_ITEMS = [
  { href: '/songs/new/song', label: 'New Song' },
  { href: '/songs/new/speech', label: 'New Speech' },
];

const NewSongMenu = () => {
  const router = useRouter();
  const { loading } = useUser();
  const { requireSignIn, signInModal } = useSignInPrompt();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useCloseOnOutsideClick(open, ref, close);

  const choose = (href: string) => {
    close();
    requireSignIn(() => router.push(href));
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => e.key === 'Escape' && close()}
        disabled={loading}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`${toolbarButtonClass} flex items-center gap-2 disabled:opacity-50`}
      >
        New <CaretDown className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className={`absolute right-0 top-full mt-1.5 min-w-[140px] ${menuPanelClass}`}>
          {NEW_ITEMS.map(item => (
            <button key={item.href} type="button" role="menuitem" onClick={() => choose(item.href)} className={menuItemClass}>
              {item.label}
            </button>
          ))}
        </div>
      )}
      {signInModal}
    </div>
  );
};

export default NewSongMenu;
