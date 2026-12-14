'use client';

import { useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import SignInModal from '../feedback/components/SignInModal';
import type { User } from '../user/types';

const useSignInPrompt = () => {
  const { canEdit, user, setUserFromAuth } = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const afterSignIn = useRef<(() => void) | null>(null);

  const requireSignIn = (action: () => void) => {
    if (canEdit) {
      action();
      return;
    }
    afterSignIn.current = action;
    setIsOpen(true);
  };

  const handleSuccess = (signedInUser: User) => {
    setUserFromAuth(signedInUser);
    setIsOpen(false);
    afterSignIn.current?.();
    afterSignIn.current = null;
  };

  const signInModal = (
    <SignInModal
      visible={isOpen}
      onClose={() => { setIsOpen(false); afterSignIn.current = null; }}
      onSuccess={handleSuccess}
      currentUserId={user?.id || null}
    />
  );

  return { requireSignIn, signInModal };
};

export default useSignInPrompt;
