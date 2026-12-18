'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import { toolbarButtonClass } from '../../components/toolbarButtonClass';
import ImportProgramModal from './ImportProgramModal';
import useSignInPrompt from '../../components/useSignInPrompt';
import Tooltip from '../../components/Tooltip';

const ImportProgramButton = () => {
  const { canUseClaude, loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt({ needsPassword: true });
  const [open, setOpen] = useState(false);
  if (loading || !(canUseClaude || needsSignIn)) return null;
  const button = (
    <button
      type="button"
      onClick={() => requireSignIn(() => setOpen(true))}
      className={toolbarButtonClass}
    >Import program</button>
  );
  return (
    <>
      {needsSignIn ? <Tooltip content="Log in to import a program" placement="bottom">{button}</Tooltip> : button}
      {signInModal}
      {open && <ImportProgramModal onClose={() => setOpen(false)} />}
    </>
  );
};

export default ImportProgramButton;
