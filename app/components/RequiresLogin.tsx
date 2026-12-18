'use client';

import type { ComponentProps, ReactElement } from 'react';
import Tooltip from './Tooltip';
import useSignInPrompt from './useSignInPrompt';

type RequiresLoginProps = {
  children: (requireSignIn: (action: () => void) => void) => ReactElement;
  /** Shown only to visitors who still have to sign in. */
  tooltip: string;
  placement?: ComponentProps<typeof Tooltip>['placement'];
  /** The control needs an account with a password, not just any account. */
  needsPassword?: boolean;
};

// Renders a login-gated control for everyone: visitors who still have to sign in
// get a tooltip saying so, and using the control opens the sign-in modal first.
const RequiresLogin = ({ children, tooltip, placement = 'bottom', needsPassword }: RequiresLoginProps) => {
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt({ needsPassword });
  const content = children(requireSignIn);
  return (
    <>
      {needsSignIn ? <Tooltip content={tooltip} placement={placement}>{content}</Tooltip> : content}
      {signInModal}
    </>
  );
};

export default RequiresLogin;
