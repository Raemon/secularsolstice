'use client';

import { useEffect, type ReactNode } from 'react';

export const modalFieldClass = 'text-base sm:text-xs px-2.5 py-2 sm:px-2 sm:py-1.5 w-full rounded bg-black/40 border border-white/10 focus:border-white/30 text-gray-200 outline-none placeholder:text-gray-400';
export const modalTitleInputClass = 'w-full bg-transparent text-2xl sm:text-xl font-georgia text-white border-0 border-b border-white/15 focus:border-white/50 outline-none pb-1 placeholder:text-gray-400';

type CreateModalProps = {
  heading: string;
  onDismiss: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  error?: string | null;
  children: ReactNode;
};

const CreateModal = ({ heading, onDismiss, onCancel, onSubmit, isSubmitting, error, children }: CreateModalProps) => {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onDismiss]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] sm:p-4"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className="w-full sm:max-w-md max-h-[92dvh] sm:max-h-[90dvh] flex flex-col bg-neutral-900 border border-white/10 rounded-t-2xl sm:rounded-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-5 pb-2">
          <h2 className="text-xs uppercase tracking-wider text-gray-400 mb-3">{heading}</h2>
          {children}
          {error && <div className="text-red-400 text-sm sm:text-xs mt-3">{error}</div>}
        </div>
        <div className="flex gap-2 justify-end px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 border-t border-white/5 sm:border-0">
          <button type="button" onClick={onCancel} className="text-base sm:text-sm px-4 py-2.5 sm:px-3 sm:py-1 rounded text-gray-400 hover:text-white">
            Cancel
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="text-base sm:text-sm px-6 py-2.5 sm:px-4 sm:py-1 rounded-md bg-white text-black font-medium hover:bg-gray-200 disabled:opacity-50 max-sm:flex-1"
          >
            {isSubmitting ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateModal;
