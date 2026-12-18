'use client';

import CaretDown from './components/CaretDown';
import { menuItemClass } from './components/menuClasses';
import MenuPanel from './components/MenuPanel';
import { useMenu } from './components/useMenu';
import Link from 'next/link';
import { useUser } from './contexts/UserContext';
import { usePathname } from 'next/navigation';
import UsernameInput from './feedback/components/UsernameInput';
import DownloadAllSongsButton from './songs/DownloadAllSongsButton';
import MobileAccountButton from './components/MobileAccountButton';
import { POWER_USER_LINKS, ADMIN_LINKS, isNavHidden } from './navLinks';
import { useMainLinks } from './hooks/useMainLinks';

const DesktopDropdown = ({label, isActive, children}: {label: string; isActive: boolean; children: (close: () => void) => React.ReactNode}) => {
  const menu = useMenu();
  return (
    <div className="relative flex" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
      <button type="button" onClick={menu.toggle} aria-haspopup="menu" aria-expanded={menu.open} className={`flex items-center gap-1.5 text-sm ${isActive || menu.open ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{label} <CaretDown className={menu.open ? 'rotate-180' : ''} /></button>
      {menu.open && (
        <MenuPanel className="absolute mt-2 min-w-[180px] top-full left-0">
          {children(menu.close)}
        </MenuPanel>
      )}
    </div>
  );
};

const DesktopNav = ({pathname, isAdmin}: {pathname: string; isAdmin: boolean}) => {
  const mainLinks = useMainLinks();
  return <nav className="flex gap-7 items-center ml-auto pr-8">
    {mainLinks.map(link => (
      <Link key={link.href} href={link.href} className={`hover:underline text-sm ${link.isActive(pathname) ? 'text-white' : 'text-gray-400 hover:text-white'}`}>{link.label}</Link>
    ))}
    <DesktopDropdown label="Power User" isActive={false}>
      {close => <>
        {POWER_USER_LINKS.map(link => (
          <Link key={link.href} role="menuitem" href={link.href} className={`${menuItemClass} whitespace-nowrap`} onClick={close}>{link.label}</Link>
        ))}
        <DownloadAllSongsButton role="menuitem" className="px-3 py-1.5 text-sm focus-visible:bg-white/10" />
      </>}
    </DesktopDropdown>
    {isAdmin && (
      <DesktopDropdown label="Admin" isActive={pathname.includes('/admin')}>
        {close => ADMIN_LINKS.map(link => (
          <Link key={link.href} role="menuitem" href={link.href} className={`${menuItemClass} whitespace-nowrap ${link.dividerBefore ? 'border-t border-white/15' : ''}`} onClick={close}>{link.label}</Link>
        ))}
      </DesktopDropdown>
    )}
  </nav>
};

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
