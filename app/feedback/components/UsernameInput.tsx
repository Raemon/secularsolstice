'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useUser } from '../../contexts/UserContext';
import SignInModal from './SignInModal';
import MenuPanel from '@/app/components/MenuPanel';
import { menuItemClass } from '@/app/components/menuClasses';
import { useMenu } from '@/app/components/useMenu';

// The signed-in username, which opens its menu on hover (or click, or the arrow keys).
const AccountMenu = ({ userName, pillClass, onLogout }: { userName: string; pillClass: string; onLogout: () => void }) => {
  const menu = useMenu();
  return (
    <div
      className="relative"
      ref={menu.rootRef}
      onKeyDown={menu.onKeyDown}
      onMouseEnter={() => { if (!menu.open) menu.toggle(); }}
      onMouseLeave={() => { if (menu.open) menu.toggle(); }}
    >
      <button type="button" onClick={() => { if (!menu.open) menu.toggle(); }} aria-haspopup="menu" aria-expanded={menu.open} className={pillClass}>
        {userName}
      </button>
      {menu.open && (
        // Padding, not margin, so the pointer stays inside while it moves down to the items.
        <div className="absolute right-0 top-full pt-1 z-10">
          <MenuPanel className="min-w-[140px]">
            <Link role="menuitem" href="/my-content" onClick={menu.close} className={`${menuItemClass} whitespace-nowrap`}>My content</Link>
            <button type="button" role="menuitem" onClick={() => { menu.close(); onLogout(); }} className={`${menuItemClass} whitespace-nowrap`}>Log out</button>
          </MenuPanel>
        </div>
      )}
    </div>
  );
};

const UsernameInput = ({lightMode = false}: {lightMode?: boolean}) => {
  const { userName, user, setUserFromAuth, logout, loading } = useUser();
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'login' | 'register'>('login');
  const isGuest = !user || !user?.ever_set_username;
  const outlineColor = lightMode ? 'outline-gray-300' : 'outline-white/15';
  const textColor = lightMode ? (isGuest ? 'text-gray-500' : 'text-gray-700') : 'text-gray-400';
  const openModal = (mode: 'login' | 'register') => { setModalMode(mode); setShowModal(true); };
  return (
    <div className="flex items-center gap-2">
      {userName && (isGuest || loading
        ? <div className={`flex items-center gap-2 px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md`}>
            <span className={`text-xs leading-tight ${textColor}`}>{userName}</span>
          </div>
        : <AccountMenu userName={userName} onLogout={logout} pillClass={`px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md text-xs leading-tight ${textColor} hover:text-white`} />)}
      {loading || !isGuest ? null : (
        <>
          <button onClick={() => openModal('login')} className="text-xs leading-tight text-primary hover:bg-white/10 whitespace-nowrap border border-primary rounded-md px-3 py-1.5">Sign In</button>
          <button onClick={() => openModal('register')} className="text-xs leading-tight text-gray-100 hover:bg-white/10 whitespace-nowrap border border-white/40 rounded-md px-3 py-1.5">Create Account</button>
        </>
      )}
      <SignInModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={setUserFromAuth}
        initialMode={modalMode}
      />
    </div>
  );
};

export default UsernameInput;
