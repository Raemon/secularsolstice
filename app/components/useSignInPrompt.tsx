'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUser } from '../contexts/UserContext';
import SignInModal from '../feedback/components/SignInModal';
import type { User } from '../user/types';

const useSignInPrompt = () => {
  const { canEdit, loading, user, setUserFromAuth } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  const justSignedIn = useRef(false);

  const needsLogin = !loading && !canEdit;

  const requireSignIn = (action: () => void) => {
    if (canEdit) {
      action();
      return;
    }
    pendingAction.current = action;
    setIsOpen(true);
  };

  // Lets callers swap in a fresher closure (one that sees the signed-in user) before the pending action runs.
  const updatePendingAction = (action: () => void) => {
    if (pendingAction.current) pendingAction.current = action;
  };

  const handleSuccess = (signedInUser: User) => {
    justSignedIn.current = true;
    setUserFromAuth(signedInUser);
    setIsOpen(false);
    // Deferred so the re-render with the signed-in user (and its fresher gated closure) lands first.
    setTimeout(() => {
      justSignedIn.current = false;
      pendingAction.current?.();
      pendingAction.current = null;
    }, 0);
  };

  const signInModal = isOpen && typeof document !== 'undefined' ? createPortal(
    <div onKeyDown={(e) => e.stopPropagation()}>
      <SignInModal
        visible
        onClose={() => { setIsOpen(false); if (!justSignedIn.current) pendingAction.current = null; }}
        onSuccess={handleSuccess}
        currentUserId={user?.id || null}
      />
    </div>,
    document.body,
  ) : null;

  return { needsLogin, requireSignIn, updatePendingAction, signInModal };
};

export default useSignInPrompt;
