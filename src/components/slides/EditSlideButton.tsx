'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import SlideControlButton from './SlideControlButton';
import SignInModal from '../../../app/feedback/components/SignInModal';
import { useUser } from '../../../app/contexts/UserContext';

const EditSlideButton = ({ onClick, disabledReason }: { onClick: () => void; disabledReason?: string }) => {
  const { canEdit, user, setUserFromAuth, loading } = useUser();
  const [showSignIn, setShowSignIn] = useState(false);
  const needsLogin = !disabledReason && !loading && !canEdit;

  return (
    <>
      <SlideControlButton
        label={disabledReason ?? (needsLogin ? 'Log in to edit' : 'Edit')}
        onClick={needsLogin ? () => setShowSignIn(true) : onClick}
        disabled={!!disabledReason || loading}
        dimmed={needsLogin}
      >
        <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
      </SlideControlButton>
      {showSignIn && createPortal(
        // Keep keys typed in the modal from also driving the slideshow underneath.
        <div onKeyDown={(e) => e.stopPropagation()}>
        <SignInModal
          visible
          onClose={() => setShowSignIn(false)}
          onSuccess={(signedInUser) => {
            setUserFromAuth(signedInUser);
            onClick();
          }}
          currentUserId={user?.id || null}
        />
        </div>,
        document.body,
      )}
    </>
  );
};

export default EditSlideButton;
