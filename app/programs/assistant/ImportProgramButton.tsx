'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import ImportProgramModal from './ImportProgramModal';

const ImportProgramButton = () => {
  const { canUseClaude, loading } = useUser();
  const [open, setOpen] = useState(false);
  if (loading || !canUseClaude) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-nowrap border border-gray-500 rounded-sm px-2 py-1 text-gray-200"
      >Import program</button>
      {open && <ImportProgramModal onClose={() => setOpen(false)} />}
    </>
  );
};

export default ImportProgramButton;
