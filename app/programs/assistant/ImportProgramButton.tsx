'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import { toolbarButtonClass } from '../../components/toolbarButtonClass';
import ImportProgramModal from './ImportProgramModal';
import RequiresLogin from '../../components/RequiresLogin';

const ImportProgramButton = () => {
  const { loading } = useUser();
  const [open, setOpen] = useState(false);
  if (loading) return null;
  return (
    <>
      <RequiresLogin needsPassword tooltip="Log in to import a program">
        {(requireSignIn) => (
          <button
            type="button"
            onClick={() => requireSignIn(() => setOpen(true))}
            className={toolbarButtonClass}
          >Import program</button>
        )}
      </RequiresLogin>
      {open && <ImportProgramModal onClose={() => setOpen(false)} />}
    </>
  );
};

export default ImportProgramButton;
