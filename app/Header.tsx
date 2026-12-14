'use client';

import CaretDown from './components/CaretDown';
import { menuItemClass, menuPanelClass } from './components/menuClasses';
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
    <div className="relative flex" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`flex items-center gap-1.5 text-sm ${isActive || open ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{label} <CaretDown className={open ? 'rotate-180' : ''} /></button>
      {open && (
        <div className={`absolute mt-2 min-w-[180px] top-full left-0 ${menuPanelClass}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
};

const DesktopNav = ({pathname, isAdmin}: {pathname: string; isAdmin: boolean}) => (
  <nav className="flex gap-7 items-center ml-auto pr-8">
    {MAIN_LINKS.map(link => (
      <Link key={link.href} href={link.href} className={`hover:underline text-sm ${link.isActive(pathname) ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{link.label}</Link>
    ))}
    <DesktopDropdown label="Power User" isActive={false}>
      {close => <>
        {POWER_USER_LINKS.map(link => (
          <Link key={link.href} href={link.href} className={`${menuItemClass} whitespace-nowrap`} onClick={close}>{link.label}</Link>
        ))}
        <DownloadAllSongsButton className="px-3 py-1.5 text-sm" />
      </>}
    </DesktopDropdown>
    {isAdmin && (
      <DesktopDropdown label="Admin" isActive={pathname.includes('/admin')}>
        {close => ADMIN_LINKS.map(link => (
          <Link key={link.href} href={link.href} className={`${menuItemClass} whitespace-nowrap ${link.dividerBefore ? 'border-t border-white/15' : ''}`} onClick={close}>{link.label}</Link>
        ))}
      </DesktopDropdown>
    )}
  </nav>
);

const siteTitleClassName = "font-georgia text-xl text-nowrap [font-variant:small-caps] tracking-wide";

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
        <Link href="/" className={siteTitleClassName}>Secular Solstice</Link>
        <MobileAccountButton />
      </div>

      <div className="hidden lg:flex items-center justify-between px-5 h-14">
        {!isHomePage && <h1 className={siteTitleClassName}><Link href="/">Secular Solstice</Link></h1>}
        <DesktopNav pathname={pathname} isAdmin={isAdmin} />
        <UsernameInput />
      </div>
    </header>
  );
};

export default Header;
