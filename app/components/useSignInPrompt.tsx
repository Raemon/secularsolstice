'use client';

import { useEffect, useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import SignInModal from '../feedback/components/SignInModal';
import type { User } from '../user/types';

// Logged-out visitors see the same controls as signed-in users; using one opens
// the sign-in modal and, once signed in, carries on with what they clicked.
// The action runs after the re-render, so refs it reads hold the signed-in state.
// `guestsAllowed` is for voting and commenting, which a guest session does under its own generated name; everything
// else (editing songs and programs) takes an account.
const useSignInPrompt = ({ needsPassword = false, guestsAllowed = false }: { needsPassword?: boolean; guestsAllowed?: boolean } = {}) => {
  const { canEdit, canUseClaude, canVoteAndComment, loading, setUserFromAuth } = useUser();
  const isAllowed = needsPassword ? canUseClaude : guestsAllowed ? canVoteAndComment : canEdit;
  const [isOpen, setIsOpen] = useState(false);
  const [completedSignIns, setCompletedSignIns] = useState(0);
  const pendingAction = useRef<(() => void) | null>(null);
  const actionAfterSignIn = useRef<(() => void) | null>(null);

  useEffect(() => {
    const action = actionAfterSignIn.current;
    actionAfterSignIn.current = null;
    if (action && isAllowed) action();
  }, [completedSignIns, isAllowed]);

  const requireSignIn = (action: () => void) => {
    if (isAllowed) {
      action();
      return;
    }
    if (loading) return;
    pendingAction.current = action;
    setIsOpen(true);
  };

  const handleSuccess = (signedInUser: User) => {
    actionAfterSignIn.current = pendingAction.current;
    pendingAction.current = null;
    setUserFromAuth(signedInUser);
    setIsOpen(false);
    setCompletedSignIns((count) => count + 1);
  };

  const signInModal = (
    <SignInModal
      visible={isOpen}
      onClose={() => { setIsOpen(false); pendingAction.current = null; }}
      onSuccess={handleSuccess}
    />
  );

  return { requireSignIn, signInModal, needsSignIn: !loading && !isAllowed };
};

export default useSignInPrompt;
