'use client';

import SlideControlButton from './SlideControlButton';
import useSignInPrompt from '../../../app/components/useSignInPrompt';
import { useUser } from '../../../app/contexts/UserContext';

const EditSlideButton = ({ onClick, disabledReason }: { onClick: () => void; disabledReason?: string }) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();

  return (
    <>
      <SlideControlButton
        label={disabledReason ?? (needsSignIn ? 'Log in to edit' : 'Edit')}
        onClick={() => requireSignIn(onClick)}
        disabled={!!disabledReason || loading}
      >
        <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
      </SlideControlButton>
      {/* Keep keys typed in the modal from also driving the slideshow underneath. */}
      <div className="contents" onKeyDown={(e) => e.stopPropagation()}>{signInModal}</div>
    </>
  );
};

export default EditSlideButton;
