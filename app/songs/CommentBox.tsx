'use client';

import { useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import useSignInPrompt from '../components/useSignInPrompt';
import Tooltip from '../components/Tooltip';
import type { SongComment } from './groupCommentsByProgram';

interface CommentBoxProps {
  currentVersionId: string;
  programId?: string;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  onCancel?: () => void;
  onCommentPosted: (comment: SongComment) => void;
}

const CommentBox = ({ currentVersionId, programId, placeholder = 'Add a comment...', autoFocus, className = 'mb-4', onCancel, onCommentPosted }: CommentBoxProps) => {
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { userName, userId, loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !userName || !userId) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/comments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          versionId: currentVersionId,
          programId,
          content: newComment.trim(),
        }),
      });

      if (!response.ok) throw new Error('Failed to create comment');

      const newCommentData = await response.json();
      onCommentPosted(newCommentData);
      setNewComment('');
    } catch (err) {
      console.error('Error creating comment:', err);
      setError('Failed to post comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return null;

  const textarea = (
    <textarea
      ref={textareaRef}
      value={newComment}
      onChange={(e) => setNewComment(e.target.value)}
      onPointerDown={(e) => {
        if (!needsSignIn) return;
        e.preventDefault();
        requireSignIn(() => textareaRef.current?.focus());
      }}
      onKeyDown={(e) => {
        if (!needsSignIn || e.key === 'Tab' || e.key === 'Shift') return;
        e.preventDefault();
        requireSignIn(() => textareaRef.current?.focus());
      }}
      readOnly={needsSignIn}
      autoFocus={autoFocus}
      placeholder={placeholder}
      className="w-full bg-white/5 px-3 py-2 text-sm placeholder:text-gray-400 border border-white/20 rounded-md focus:outline-none focus:border-white/50 resize-none"
      rows={3}
      disabled={isSubmitting}
    />
  );

  return (
    <form onSubmit={handleSubmit} className={className}>
      {needsSignIn ? <Tooltip content="Log in to comment" placement="top-start" wrapperClassName="block w-full">{textarea}</Tooltip> : textarea}
      <div className="flex justify-end gap-2 mt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-xs leading-tight text-gray-300 rounded-md hover:bg-white/10"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!newComment.trim() || isSubmitting}
          className="px-3 py-1.5 text-xs leading-tight bg-blue-600 text-white rounded-md hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Posting...' : 'Post Comment'}
        </button>
      </div>
      {error && <p className="text-red-500 text-xs mt-2">{error}</p>}
      {signInModal}
    </form>
  );
};

export default CommentBox;

