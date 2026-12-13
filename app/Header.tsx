'use client';

import Link from 'next/link';
import { useUser } from './contexts/UserContext';
import { usePathname } from 'next/navigation';
import UsernameInput from './feedback/components/UsernameInput';
import { useState, useRef, useEffect } from 'react';
import DownloadAllSongsButton from './songs/DownloadAllSongsButton';
import Tooltip from './components/Tooltip';

type NavLink = { href: string; label: string; isActive: (pathname: string) => boolean };

const MAIN_LINKS: NavLink[] = [
  { href: '/songs', label: 'Songs/Speeches', isActive: p => p.includes('/songs') },
  { href: '/programs', label: 'Programs', isActive: p => p.includes('/programs') },
  { href: '/blog', label: 'Blog', isActive: p => p.includes('/blog') },
];

const POWER_USER_LINKS = [
  { href: '/changelog', label: 'Changelog' },
  { href: '/public-backups', label: 'Public Backups' },
];

const ADMIN_LINKS = [
  { href: '/db-backups', label: 'Database Backups' },
  { href: '/blobs', label: 'Blob Storage' },
  { href: '/test-lilypond', label: 'Test Lilypond' },
  { href: '/tools/import-secular-solstice', label: 'Import solstice.github.io' },
  { href: '/bulk-create-versions', label: 'Bulk Import from Doc' },
  { href: '/comments', label: 'All Comments', dividerBefore: true },
  { href: '/votes', label: 'All Votes' },
  { href: '/users/all', label: 'All Users' },
];

const useCloseOnOutsideClick = (open: boolean, ref: React.RefObject<HTMLElement | null>, close: () => void) => {
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open, ref, close]);
};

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

const MobileMenuSection = ({title, children}: {title?: string; children: React.ReactNode}) => (
  <div className="py-2 border-t border-[#2e3760] first:border-t-0">
    {title && <div className="px-4 pt-1 pb-1 text-xs uppercase tracking-wider text-gray-400">{title}</div>}
    {children}
  </div>
);

const mobileLinkClass = (active: boolean) =>
  `block px-4 py-3 text-base ${active ? 'text-white bg-white/5' : 'text-gray-300 active:bg-white/10'}`;

const MobileMenu = ({open, pathname, isAdmin, onNavigate}: {open: boolean; pathname: string; isAdmin: boolean; onNavigate: () => void}) => (
  <div
    id="mobile-nav-menu"
    aria-hidden={!open}
    className={`lg:hidden absolute left-0 right-0 top-full bg-[#1c2340] border-y border-[#2e3760] shadow-2xl max-h-[calc(100dvh-3.5rem)] overflow-y-auto origin-top transition-[opacity,transform,visibility] duration-200 ease-out ${open ? 'opacity-100 translate-y-0 visible' : 'opacity-0 -translate-y-2 invisible pointer-events-none'}`}
  >
    <MobileMenuSection>
      {MAIN_LINKS.map(link => (
        <Link key={link.href} href={link.href} onClick={onNavigate} className={`${mobileLinkClass(link.isActive(pathname))} font-georgia text-xl`}>{link.label}</Link>
      ))}
    </MobileMenuSection>
    <MobileMenuSection title="Power User">
      {POWER_USER_LINKS.map(link => (
        <Link key={link.href} href={link.href} onClick={onNavigate} className={mobileLinkClass(pathname === link.href)}>{link.label}</Link>
      ))}
      <DownloadAllSongsButton className="px-4 py-3 text-base" />
    </MobileMenuSection>
    {isAdmin && (
      <MobileMenuSection title="Admin">
        {ADMIN_LINKS.map(link => (
          <Link key={link.href} href={link.href} onClick={onNavigate} className={mobileLinkClass(pathname === link.href)}>{link.label}</Link>
        ))}
      </MobileMenuSection>
    )}
    <MobileMenuSection title="Account">
      <div className="px-4 py-2">
        <UsernameInput />
      </div>
    </MobileMenuSection>
  </div>
);

const MenuIcon = ({open}: {open: boolean}) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {open
      ? <><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></>
      : <><line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" /></>}
  </svg>
);

const Header = () => {
  const pathname = usePathname() ?? '';
  const { isAdmin } = useUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const closeMobile = () => setMobileOpen(false);
  useCloseOnOutsideClick(mobileOpen, headerRef, closeMobile);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (pathname.includes('/print') || pathname.match(/\/programs\/[^/]+\/slides/)) {
    return null;
  }

  const isHomePage = pathname === '/';

  return (
    <header ref={headerRef} className="relative lg:absolute top-0 left-0 right-0 z-[100] print:hidden">
      <div className="flex lg:hidden items-center justify-between h-14 pl-4 pr-1">
        <Link href="/" className="font-georgia text-2xl text-nowrap">Secular Solstice</Link>
        <Tooltip content={mobileOpen ? 'Close menu' : 'Menu'} placement="bottom-end">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            className="flex items-center justify-center w-12 h-12 text-gray-300 hover:text-white"
          >
            <MenuIcon open={mobileOpen} />
          </button>
        </Tooltip>
      </div>
      <MobileMenu open={mobileOpen} pathname={pathname} isAdmin={isAdmin} onNavigate={closeMobile} />

      <div className="hidden lg:flex items-center justify-between px-4 pt-3 pb-2">
        {!isHomePage && <h1 className="font-georgia text-2xl text-nowrap"><Link href="/">Secular Solstice</Link></h1>}
        <DesktopNav pathname={pathname} isAdmin={isAdmin} />
        <UsernameInput />
      </div>
    </header>
  );
};

export default Header;
