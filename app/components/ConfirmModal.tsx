'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const ConfirmModal = ({ message, confirmLabel = 'Confirm', onConfirm, onCancel }: {
  message: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  return createPortal(
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[200] sm:p-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full sm:max-w-md bg-neutral-900 border border-white/10 rounded-t-2xl sm:rounded-lg shadow-2xl font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-2 text-base text-gray-200 break-words">{message}</div>
        <div className="flex gap-2 justify-end px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5">
          <button type="button" onClick={onCancel} className="text-base sm:text-sm px-4 py-2.5 sm:px-3 sm:py-1 rounded text-gray-400 hover:text-white">
            Cancel
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className="text-base sm:text-sm px-6 py-2.5 sm:px-4 sm:py-1 rounded-md bg-white text-black font-medium hover:bg-gray-200 max-sm:flex-1"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ConfirmModal;
