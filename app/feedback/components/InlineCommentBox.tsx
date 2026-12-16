'use client';

import { useState, useRef, useEffect } from 'react';
import { useUser } from '../../contexts/UserContext';

interface InlineCommentBoxProps {
  versionId: string;
  programId?: string;
  existingComment?: {
    id: string;
    version_id: string;
    content: string;
    user_id: string | null;
    created_at: string;
  } | null;
  onCommentPosted?: (comment: {
    id: string;
    version_id: string;
    content: string;
    user_id: string | null;
    created_at: string;
  }) => void;
}

const InlineCommentBox = ({ versionId, programId, existingComment, onCommentPosted }: InlineCommentBoxProps) => {
  const [newComment, setNewComment] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { userId, userName, canVoteAndComment } = useUser();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isExpanded && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isExpanded]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [newComment]);

  const handleFocus = () => {
    setIsExpanded(true);
    if (existingComment && !newComment) {
      setNewComment(existingComment.content);
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;
    
    if (!canVoteAndComment) {
      setError('Loading user...');
      return;
    }
    
    if (!userId) {
      setError('User not authenticated');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const isEditing = !!existingComment;
      const response = await fetch('/api/comments', {
        method: isEditing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          isEditing
            ? {
                commentId: existingComment.id,
                content: newComment.trim(),
              }
            : {
                versionId: versionId,
                programId,
                content: newComment.trim(),
              }
        ),
      });

      if (!response.ok) throw new Error(`Failed to ${isEditing ? 'update' : 'create'} comment`);

      const newCommentData = await response.json();
      if (onCommentPosted) {
        onCommentPosted(newCommentData);
      }
      setNewComment('');
      setIsExpanded(false);
    } catch (err) {
      console.error('Error saving comment:', err);
      setError('Failed to save comment');
    } finally {
      setIsSubmitting(false);
    }
  };


  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitComment(e);
    }
    if (e.key === 'Escape') {
      setNewComment('');
      setIsExpanded(false);
      textareaRef.current?.blur();
    }
  };

  const displayText = newComment || (existingComment ? existingComment.content : '');
  const hasUnsavedDraft = !isExpanded && !!newComment && newComment !== existingComment?.content;

  return (
    <form onSubmit={submitComment} className="relative w-full" onClick={(e) => { e.stopPropagation(); setIsExpanded(true); }}>
      <textarea
        ref={textareaRef}
        value={isExpanded ? newComment : displayText}
        onChange={(e) => setNewComment(e.target.value)}
        onFocus={handleFocus}
        onBlur={() => { setIsExpanded(false); }}
        onKeyDown={handleKeyDown}
        placeholder="comment..."
        className={`block w-full bg-transparent px-0 md:px-2 py-1 text-xs leading-snug outline-none resize-none transition-all rounded-sm placeholder:text-gray-400 ${isExpanded ? 'pr-20' : ''} ${hasUnsavedDraft ? 'pr-16 italic text-gray-400' : ''}`}
        rows={1}
        disabled={isSubmitting}
      />
      {isExpanded && (
        <button type="button" onMouseDown={(e) => { e.preventDefault(); submitComment(e); }} disabled={isSubmitting} className="absolute top-1/2 -translate-y-1/2 right-0 text-xs px-3 py-1.5 text-primary disabled:opacity-50">
          {isSubmitting ? '...' : (!!existingComment ? 'Save Edit' : 'Save')}
        </button>
      )}
      {hasUnsavedDraft && (
        <span className="absolute top-1/2 -translate-y-1/2 right-0 text-xs text-gray-500 pointer-events-none">unsaved</span>
      )}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </form>
  );
};

export default InlineCommentBox;




