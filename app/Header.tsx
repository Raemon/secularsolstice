'use client';

import Link from 'next/link';
import { useUser } from './contexts/UserContext';
import { usePathname } from 'next/navigation';
import UsernameInput from './feedback/components/UsernameInput';
import { useState, useRef } from 'react';
import DownloadAllSongsButton from './songs/DownloadAllSongsButton';
import MobileAccountButton from './components/MobileAccountButton';
import { useCloseOnOutsideClick } from './components/useCloseOnOutsideClick';
import { MAIN_LINKS, POWER_USER_LINKS, ADMIN_LINKS, isNavHidden } from './navLinks';

const DesktopDropdown = ({label, isActive, children}: {label: string; isActive: boolean; children: (close: () => void) => React.ReactNode}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useCloseOnOutsideClick(open, ref, close);
  return (
    <div className="relative -mt-[2px]" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`hover:underline text-sm ${isActive ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{label} ▼</button>
      {open && (
        <div className="absolute bg-black z-10 mt-1 border border-gray-500 shadow-lg min-w-[150px] top-full left-0">
          {children(close)}
        </div>
      )}
    </div>
  );
};

const DesktopNav = ({pathname, isAdmin}: {pathname: string; isAdmin: boolean}) => (
  <nav className="flex gap-6 items-center ml-auto pr-8">
    {MAIN_LINKS.map(link => (
      <Link key={link.href} href={link.href} className={`hover:underline text-sm ${link.isActive(pathname) ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{link.label}</Link>
    ))}
    <DesktopDropdown label="Power User" isActive={false}>
      {close => <>
        {POWER_USER_LINKS.map(link => (
          <Link key={link.href} href={link.href} className="block px-2 py-1 text-sm hover:bg-gray-800 text-gray-200" onClick={close}>{link.label}</Link>
        ))}
        <DownloadAllSongsButton />
      </>}
    </DesktopDropdown>
    {isAdmin && (
      <DesktopDropdown label="Admin" isActive={pathname.includes('/admin')}>
        {close => ADMIN_LINKS.map(link => (
          <Link key={link.href} href={link.href} className={`block px-2 py-1 text-sm hover:bg-gray-800 text-gray-200 ${link.dividerBefore ? 'border-t border-gray-500' : ''}`} onClick={close}>{link.label}</Link>
        ))}
      </DesktopDropdown>
    )}
  </nav>
);

const Header = () => {
  const pathname = usePathname() ?? '';
  const { isAdmin } = useUser();

  if (isNavHidden(pathname)) {
    return null;
  }

  const isHomePage = pathname === '/';

  return (
    <header className="relative lg:absolute top-0 left-0 right-0 z-[100] print:hidden">
      <div className="flex lg:hidden items-center justify-between h-14 pl-4 pr-1">
        <Link href="/" className="font-georgia text-2xl text-nowrap">Secular Solstice</Link>
        <MobileAccountButton />
      </div>

      <div className="hidden lg:flex items-center justify-between px-4 pt-3 pb-2">
        {!isHomePage && <h1 className="font-georgia text-2xl text-nowrap"><Link href="/">Secular Solstice</Link></h1>}
        <DesktopNav pathname={pathname} isAdmin={isAdmin} />
        <UsernameInput />
      </div>
    </header>
  );
};

export default Header;
