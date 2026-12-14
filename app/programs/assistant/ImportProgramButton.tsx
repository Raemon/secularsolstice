'use client';

import { useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import { toolbarButtonClass } from '../../components/toolbarButtonClass';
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
        className={toolbarButtonClass}
      >Import program</button>
      {open && <ImportProgramModal onClose={() => setOpen(false)} />}
    </>
  );
};

export default ImportProgramButton;
