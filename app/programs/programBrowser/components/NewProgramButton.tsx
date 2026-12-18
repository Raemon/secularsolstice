'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/app/contexts/UserContext';
import type { Program } from '../../types';
import useSignInPrompt from '@/app/components/useSignInPrompt';
import CreateModal, { modalTitleInputClass } from '@/app/components/CreateModal';

const postProgram = async (title: string, createdBy: string, draft = false): Promise<Program> => {
  const response = await fetch('/api/programs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, createdBy, draft }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Failed to create program');
  }
  return data.program;
};

export const handleCreateProgram = async (createdBy: string, onProgramCreated?: (program: Program) => void, onSelect?: (id: string) => void) => {
  const title = typeof window !== 'undefined' ? window.prompt('Program title') : null;
  const trimmedTitle = (title ?? '').trim();
  if (!trimmedTitle) {
    return;
  }
  try {
    const program = await postProgram(trimmedTitle, createdBy);
    if (program?.id) {
      onProgramCreated?.(program);
      onSelect?.(program.id);
    }
    return program;
  } catch (err) {
    console.error('Failed to create program:', err);
    if (typeof window !== 'undefined') {
      window.alert(err instanceof Error ? err.message : 'Failed to create program');
    }
  }
};

const defaultButtonClass = 'text-sm text-nowrap border border-gray-500 rounded-sm px-2 py-1 text-gray-200';

const NewProgramButton = ({onProgramCreated, className, buttonText = '+ Program'}: {onProgramCreated?: (program: Program) => void, className?: string, buttonText?: string}) => {
  const { userName, loading } = useUser();
  const { requireSignIn, signInModal } = useSignInPrompt();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [draft, setDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setIsOpen(false);
    setTitle('');
    setDraft(false);
    setError(null);
  };

  const submit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Program title is required');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const program = await postProgram(trimmedTitle, userName, draft);
      onProgramCreated?.(program);
      close();
      if (program?.id) router.push(`/programs/${program.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create program');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        className={`${className ?? defaultButtonClass} disabled:opacity-50`}
        disabled={loading}
        onClick={() => requireSignIn(() => setIsOpen(true))}
      >{buttonText}</button>
      {signInModal}
      {isOpen && (
        <CreateModal
          heading="New Program"
          onDismiss={() => { if (!title.trim()) close(); }}
          onCancel={close}
          onSubmit={submit}
          isSubmitting={isSubmitting}
          error={error}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError(null); }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Program title"
            enterKeyHint="go"
            className={`${modalTitleInputClass} mb-2`}
            autoFocus
          />
          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer mb-2">
            <input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />
            Save as draft (hidden from the home page until you publish it)
          </label>
        </CreateModal>
      )}
    </>
  );
};

export default NewProgramButton;
