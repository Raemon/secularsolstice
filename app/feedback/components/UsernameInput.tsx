'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import SignInModal from './SignInModal';
import Tooltip from '@/app/components/Tooltip';
import MenuPanel from '@/app/components/MenuPanel';
import { menuItemClass } from '@/app/components/menuClasses';
import { useMenu } from '@/app/components/useMenu';
import AccountMenuItems from '@/app/components/AccountMenuItems';

// The signed-in username and its menu. Hovering with a mouse only shows the menu; a click, tap or arrow key opens it
// through useMenu, which moves keyboard focus into it (hovering must not take focus from whatever is being typed in).
const AccountMenu = ({ userName, pillClass }: { userName: string; pillClass: string }) => {
  const menu = useMenu();
  const [hovered, setHovered] = useState(false);
  const shown = menu.open || hovered;
  const close = () => { setHovered(false); menu.close(); };
  return (
    <div
      className="relative"
      ref={menu.rootRef}
      onKeyDown={menu.onKeyDown}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        setHovered(false);
        if (menu.open) menu.toggle();
      }}
    >
      <button type="button" onClick={menu.toggle} aria-haspopup="menu" aria-expanded={shown} className={pillClass}>
        {userName}
      </button>
      {shown && (
        // Padding, not margin, so the pointer stays inside while it moves down to the items.
        <div className="absolute right-0 top-full pt-1 z-10">
          <MenuPanel className="min-w-[140px]">
            <AccountMenuItems close={close} itemClassName={`${menuItemClass} whitespace-nowrap`} />
          </MenuPanel>
        </div>
      )}
    </div>
  );
};

const UsernameInput = ({lightMode = false}: {lightMode?: boolean}) => {
  const { userName, user, setUserFromAuth, loading } = useUser();
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'login' | 'register'>('login');
  const isGuest = !user || !user?.ever_set_username;
  const outlineColor = lightMode ? 'outline-gray-300' : 'outline-white/15';
  const textColor = lightMode ? (isGuest ? 'text-gray-500' : 'text-gray-700') : 'text-gray-400';
  const openModal = (mode: 'login' | 'register') => { setModalMode(mode); setShowModal(true); };
  return (
    <div className="flex items-center gap-2">
      {userName && (loading
        ? <div className={`px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md text-xs leading-tight ${textColor}`}>{userName}</div>
        : isGuest
        // Guests get an auto-generated name; clicking it is how they pick their own, by creating an account.
        ? <Tooltip content="Create an account to choose your name" placement="bottom">
            <button type="button" onClick={() => openModal('register')} className={`px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md text-xs leading-tight ${textColor} hover:text-white`}>
              {userName}
            </button>
          </Tooltip>
        : <AccountMenu userName={userName} pillClass={`px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md text-xs leading-tight ${textColor} hover:text-white`} />)}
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
