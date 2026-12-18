'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useUser } from '../contexts/UserContext';
import SignInModal from '../feedback/components/SignInModal';
import Tooltip from './Tooltip';
import MenuPanel from './MenuPanel';
import { useMenu } from './useMenu';

const UserIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

const SignInButton = () => {
  const { user, setUserFromAuth } = useUser();
  const [showModal, setShowModal] = useState(false);
  return <>
    <button onClick={() => setShowModal(true)} className="text-xs leading-tight text-primary hover:bg-primary/25 whitespace-nowrap border border-primary rounded-md px-2.5 py-1.5">Sign In</button>
    <SignInModal visible={showModal} onClose={() => setShowModal(false)} onSuccess={setUserFromAuth} initialMode="login" />
  </>;
};

const UserMenu = () => {
  const { userName, logout } = useUser();
  const menu = useMenu();
  return (
    <div className="relative" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
      <Tooltip content="Account" placement="bottom-end">
        <button type="button" onClick={menu.toggle} aria-label="Account menu" aria-expanded={menu.open} aria-haspopup="menu" className="flex items-center justify-center w-12 h-12 text-gray-300 hover:text-white">
          <UserIcon />
        </button>
      </Tooltip>
      {menu.open && (
        <MenuPanel skin="bg-[#1c2340] border border-[#2e3760] shadow-2xl py-1 z-10" className="absolute right-0 top-full mt-1 min-w-[180px]">
          <Link role="menuitem" href={`/users/${encodeURIComponent(userName)}`} onClick={menu.close} className="block px-4 py-3 text-base text-white truncate outline-none active:bg-white/10 focus-visible:bg-white/10">{userName}</Link>
          <Link role="menuitem" href="/my-content" onClick={menu.close} className="block px-4 py-3 text-base text-gray-300 border-t border-[#2e3760] outline-none active:bg-white/10 focus-visible:bg-white/10">My content</Link>
          <button type="button" role="menuitem" onClick={() => { menu.close(); logout(); }} className="block w-full text-left px-4 py-3 text-base text-gray-300 border-t border-[#2e3760] outline-none active:bg-white/10 focus-visible:bg-white/10">Log out</button>
        </MenuPanel>
      )}
    </div>
  );
};

const MobileAccountButton = () => {
  const { user, loading } = useUser();
  if (loading) return null;
  const isGuest = !user || !user.ever_set_username;
  return isGuest ? <SignInButton /> : <UserMenu />;
};

export default MobileAccountButton;
