'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import RequiresLogin from '../../components/RequiresLogin';
import ImportProgramModal from './ImportProgramModal';

const ImportProgramButton = () => {
  const { canUseClaude, canEdit, loading } = useUser();
  const [open, setOpen] = useState(false);
  if (loading || (canEdit && !canUseClaude)) return null;
  return (
    <>
      <RequiresLogin>
        {(gate) => (
          <button
            type="button"
            onClick={gate(() => setOpen(true))}
            className="text-sm text-nowrap border border-gray-500 rounded-sm px-2 py-1 text-gray-200"
          >Import program</button>
        )}
      </RequiresLogin>
      {open && <ImportProgramModal onClose={() => setOpen(false)} />}
    </>
  );
};

export default ImportProgramButton;
