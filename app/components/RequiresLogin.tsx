'use client';

import type { ComponentProps, ReactElement } from 'react';
import Tooltip from './Tooltip';
import useSignInPrompt from './useSignInPrompt';

type RequiresLoginProps = {
  children: (gate: (action: () => void) => () => void, needsLogin: boolean) => ReactElement;
  tooltip?: string;
  placement?: ComponentProps<typeof Tooltip>['placement'];
  wrapperClassName?: string;
};

const RequiresLogin = ({ children, tooltip = 'Log in to edit', placement = 'bottom', wrapperClassName }: RequiresLoginProps) => {
  const { needsLogin, requireSignIn, updatePendingAction, signInModal } = useSignInPrompt();
  const gate = (action: () => void) => {
    updatePendingAction(action);
    return () => requireSignIn(action);
  };
  const content = children(gate, needsLogin);
  return (
    <>
      {needsLogin ? <Tooltip content={tooltip} placement={placement} wrapperClassName={wrapperClassName}>{content}</Tooltip> : content}
      {signInModal}
    </>
  );
};

export default RequiresLogin;
