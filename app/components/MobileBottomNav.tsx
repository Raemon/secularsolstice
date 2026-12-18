'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import DownloadAllSongsButton from '../songs/DownloadAllSongsButton';
import { useCloseOnOutsideClick } from './useCloseOnOutsideClick';
import { POWER_USER_LINKS, ADMIN_LINKS, isNavHidden } from '../navLinks';
import { useMainLinks } from '../hooks/useMainLinks';

const iconProps = {
  width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
};

const SongsIcon = () => (
  <svg {...iconProps}>
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <line x1="12" y1="18" x2="12" y2="22" />
  </svg>
);

const ProgramsIcon = () => (
  <svg {...iconProps}>
    <line x1="9" y1="6" x2="20" y2="6" />
    <line x1="9" y1="12" x2="20" y2="12" />
    <line x1="9" y1="18" x2="20" y2="18" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </svg>
);

const BlogIcon = () => (
  <svg {...iconProps}>
    <path d="M8 3h9a2 2 0 0 1 2 2v12" />
    <rect x="4" y="7" width="11" height="14" rx="2" />
    <line x1="7" y1="12" x2="12" y2="12" />
    <line x1="7" y1="16" x2="12" y2="16" />
  </svg>
);

const MoreIcon = () => (
  <svg {...iconProps} fill="currentColor" stroke="none">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

const FeedbackIcon = () => (
  <svg {...iconProps}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const MAIN_ICONS: Record<string, () => React.ReactElement> = {
  '/songs': SongsIcon,
  '/programs': ProgramsIcon,
  '/feedback': FeedbackIcon,
  '/blog': BlogIcon,
};

const tabClass = (active: boolean) =>
  `flex-1 flex flex-col items-center justify-center gap-0.5 h-14 text-2xs leading-tight select-none transition-colors active:bg-white/10 ${active ? 'text-white' : 'text-gray-400'}`;

const sheetLinkClass = (active: boolean) =>
  `block px-5 py-4 text-base ${active ? 'text-white bg-white/5' : 'text-gray-300 active:bg-white/10'}`;

const SheetSection = ({title, children}: {title: string; children: React.ReactNode}) => (
  <div className="py-2 border-t border-[#2e3760] first:border-t-0">
    <div className="px-5 pt-1 pb-1 text-xs uppercase tracking-wider text-gray-400">{title}</div>
    {children}
  </div>
);

const MoreSheet = ({open, pathname, isAdmin, onNavigate}: {open: boolean; pathname: string; isAdmin: boolean; onNavigate: () => void}) => (
  <div
    id="mobile-more-menu"
    aria-hidden={!open}
    className={`absolute left-0 right-0 bottom-full bg-[#1c2340] border-t border-[#2e3760] shadow-2xl max-h-[70dvh] overflow-y-auto origin-bottom transition-[opacity,transform,visibility] duration-200 ease-out ${open ? 'opacity-100 translate-y-0 visible' : 'opacity-0 translate-y-2 invisible pointer-events-none'}`}
  >
    <SheetSection title="Power User">
      {POWER_USER_LINKS.map(link => (
        <Link key={link.href} href={link.href} onClick={onNavigate} className={sheetLinkClass(pathname === link.href)}>{link.label}</Link>
      ))}
      <DownloadAllSongsButton className="px-5 py-4 text-base" />
    </SheetSection>
    {isAdmin && (
      <SheetSection title="Admin">
        {ADMIN_LINKS.map(link => (
          <Link key={link.href} href={link.href} onClick={onNavigate} className={sheetLinkClass(pathname === link.href)}>{link.label}</Link>
        ))}
      </SheetSection>
    )}
  </div>
);

const MobileBottomNav = () => {
  const pathname = usePathname() ?? '';
  const { isAdmin } = useUser();
  const mainLinks = useMainLinks();
  const [moreOpen, setMoreOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const closeMore = () => setMoreOpen(false);
  useCloseOnOutsideClick(moreOpen, navRef, closeMore);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  if (isNavHidden(pathname)) return null;

  return (
    <>
      <div className="lg:hidden h-[calc(3.5rem+env(safe-area-inset-bottom))] print:hidden" aria-hidden="true" />
      <nav
        ref={navRef}
        aria-label="Main"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[100] bg-[#1c2340] border-t border-[#2e3760] pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <MoreSheet open={moreOpen} pathname={pathname} isAdmin={isAdmin} onNavigate={closeMore} />
        <div className="flex">
          {mainLinks.map(link => {
            const Icon = MAIN_ICONS[link.href];
            const active = link.isActive(pathname);
            return (
              <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
                <Icon />
                <span>{link.shortLabel}</span>
              </Link>
            );
          })}
          <button
            onClick={() => setMoreOpen(!moreOpen)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-menu"
            className={tabClass(moreOpen)}
          >
            <MoreIcon />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
};

export default MobileBottomNav;
