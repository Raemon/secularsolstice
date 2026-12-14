'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import SignInModal from '../feedback/components/SignInModal';
import Tooltip from './Tooltip';
import { useCloseOnOutsideClick } from './useCloseOnOutsideClick';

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
    <button onClick={() => setShowModal(true)} className="text-[13px] leading-tight text-primary hover:bg-primary/25 whitespace-nowrap border border-primary rounded-md px-2.5 py-1.5">Sign In</button>
    <SignInModal visible={showModal} onClose={() => setShowModal(false)} onSuccess={setUserFromAuth} currentUserId={user?.id || null} initialMode="login" />
  </>;
};

const UserMenu = ({onOpen}: {onOpen: () => void}) => {
  const { userName, logout } = useUser();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useCloseOnOutsideClick(open, ref, close);
  const toggle = () => {
    if (!open) onOpen();
    setOpen(!open);
  };
  return (
    <div className="relative" ref={ref}>
      <Tooltip content="Account" placement="bottom-end">
        <button onClick={toggle} aria-label="Account menu" aria-expanded={open} aria-haspopup="menu" className="flex items-center justify-center w-12 h-12 text-gray-300 hover:text-white">
          <UserIcon />
        </button>
      </Tooltip>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 min-w-[180px] bg-[#1c2340] border border-[#2e3760] shadow-2xl py-1 z-10">
          <Link role="menuitem" href={`/users/${encodeURIComponent(userName)}`} onClick={close} className="block px-4 py-3 text-base text-white truncate active:bg-white/10">{userName}</Link>
          <button role="menuitem" onClick={() => { close(); logout(); }} className="block w-full text-left px-4 py-3 text-base text-gray-300 border-t border-[#2e3760] active:bg-white/10">Log out</button>
        </div>
      )}
    </div>
  );
};

const MobileAccountButton = ({onOpen}: {onOpen: () => void}) => {
  const { user, loading } = useUser();
  if (loading) return null;
  const isGuest = !user || !user.ever_set_username;
  return isGuest ? <SignInButton /> : <UserMenu onOpen={onOpen} />;
};

export default MobileAccountButton;
