'use client';

import { useState } from 'react';
import Tooltip from '@/app/components/Tooltip';
import { useUser } from '../../contexts/UserContext';
import SignInModal from './SignInModal';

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
      {userName && <div className={`flex items-center gap-2 px-3 py-1.5 outline outline-1 ${outlineColor} rounded-md`}>
        <span className={`text-xs leading-tight ${textColor}`}>{userName}</span>
      </div>}
      {loading ? null : isGuest ? (
        <>
          <button onClick={() => openModal('login')} className="text-xs leading-tight text-primary hover:bg-white/10 whitespace-nowrap border border-primary rounded-md px-3 py-1.5">Sign In</button>
          <button onClick={() => openModal('register')} className="text-xs leading-tight text-gray-100 hover:bg-white/10 whitespace-nowrap border border-white/40 rounded-md px-3 py-1.5">Create Account</button>
        </>
      ) : (
        <Tooltip content="Logout" placement="bottom"><button onClick={logout} aria-label="Logout" className="text-sm text-gray-300 hover:text-white p-1.5 -m-1">⏻</button></Tooltip>
      )}
      <SignInModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={setUserFromAuth}
        currentUserId={user?.id || null}
        initialMode={modalMode}
      />
    </div>
  );
};

export default UsernameInput;
