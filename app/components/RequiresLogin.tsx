'use client';

import type { ComponentProps, ReactElement } from 'react';
import Tooltip from './Tooltip';
import useSignInPrompt from './useSignInPrompt';

type RequiresLoginProps = {
  children: (requireSignIn: (action: () => void) => void, needsSignIn: boolean) => ReactElement;
  /** Shown only to logged-out visitors. */
  tooltip?: string;
  placement?: ComponentProps<typeof Tooltip>['placement'];
  wrapperClassName?: string;
  needsPassword?: boolean;
};

// Renders a login-gated control for everyone: logged-out visitors get a tooltip
// explaining why, and using the control opens the sign-in modal first.
const RequiresLogin = ({ children, tooltip, placement = 'bottom', wrapperClassName, needsPassword }: RequiresLoginProps) => {
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt({ needsPassword });
  const content = children(requireSignIn, needsSignIn);
  return (
    <>
      {needsSignIn && tooltip ? <Tooltip content={tooltip} placement={placement} wrapperClassName={wrapperClassName}>{content}</Tooltip> : content}
      {signInModal}
    </>
  );
};

export default RequiresLogin;
