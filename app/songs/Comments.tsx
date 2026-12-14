'use client';

import { sectionHeadingClass } from './sectionHeadingClass';
import { useState, useEffect } from 'react';
import CommentBox from './CommentBox';
import { groupCommentsByProgram, type ProgramCommentGroup, type ProgramSummary, type SongComment } from './groupCommentsByProgram';

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const CommentItem = ({ comment, isCurrentVersion }: { comment: SongComment; isCurrentVersion: boolean }) => (
  <div className={`border-l-2 pl-3 py-1 ${isCurrentVersion ? 'border-blue-400' : 'border-white/25 opacity-75'}`}>
    <div className="flex justify-between items-start mb-1">
      {!isCurrentVersion && comment.version_label ? (
        <span className="text-xs text-gray-400">on {comment.version_label}</span>
      ) : (
        <span />
      )}
      <span className="text-2xs text-gray-400">{formatDate(comment.created_at)}</span>
    </div>
    <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
  </div>
);

const ProgramComments = ({
  group,
  currentVersionId,
  canComment,
  onCommentPosted,
}: {
  group: ProgramCommentGroup;
  currentVersionId: string;
  canComment: boolean;
  onCommentPosted: (comment: SongComment) => void;
}) => {
  const [isComposing, setIsComposing] = useState(false);
  const { program, comments } = group;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <a href={`/programs/${program.id}`} className="text-sm text-link hover:underline">
          {program.title}
        </a>
        {canComment && !isComposing && (
          <button type="button" onClick={() => setIsComposing(true)} className="text-xs text-gray-400 hover:text-gray-200 shrink-0">
            + Comment
          </button>
        )}
      </div>
      {(comments.length > 0 || isComposing) && (
        <div className="ml-3 mt-2 space-y-3">
          {isComposing && (
            <CommentBox
              currentVersionId={currentVersionId}
              programId={program.id}
              autoFocus
              onCancel={() => setIsComposing(false)}
              onCommentPosted={comment => {
                onCommentPosted(comment);
                setIsComposing(false);
              }}
            />
          )}
          {comments.map(comment => (
            <CommentItem key={comment.id} comment={comment} isCurrentVersion={comment.version_id === currentVersionId} />
          ))}
        </div>
      )}
    </div>
  );
};

const Comments = ({ songId, currentVersionId }: { songId: string; currentVersionId: string }) => {
  const [comments, setComments] = useState<SongComment[]>([]);
  const [programsUsingVersion, setProgramsUsingVersion] = useState<ProgramSummary[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/comments?songId=${songId}`)
      .then(response => {
        if (!response.ok) throw new Error('Failed to fetch comments');
        return response.json();
      })
      .then(data => !cancelled && setComments(data))
      .catch(err => console.error('Error fetching comments:', err));
    return () => {
      cancelled = true;
    };
  }, [songId]);

  useEffect(() => {
    let cancelled = false;
    setProgramsUsingVersion([]);
    fetch(`/api/programs/by-version/${currentVersionId}`)
      .then(response => {
        if (!response.ok) throw new Error('Failed to fetch programs');
        return response.json();
      })
      .then(data => !cancelled && setProgramsUsingVersion(data.programs ?? []))
      .catch(err => console.error('Error fetching programs for version:', err));
    return () => {
      cancelled = true;
    };
  }, [currentVersionId]);

  const programsById = new Map(programsUsingVersion.map(program => [program.id, program]));

  const handleCommentPosted = (newComment: SongComment) => {
    const program = newComment.program_id ? programsById.get(newComment.program_id) : undefined;
    const withProgram = program ? { ...newComment, program_title: program.title, program_created_at: program.createdAt } : newComment;
    setComments(prev => [withProgram, ...prev]);
  };

  const { groups, ungrouped } = groupCommentsByProgram(comments, programsUsingVersion);

  return (
    <div className="mt-4 pt-4 border-t border-white/15">
      <h3 className={`${sectionHeadingClass} mb-3`}>Comments</h3>
      <CommentBox currentVersionId={currentVersionId} onCommentPosted={handleCommentPosted} />

      <div className="space-y-3">
        {comments.length === 0 && groups.length === 0 && <p className="text-gray-400 text-xs italic">No comments yet</p>}
        {ungrouped.map(comment => (
          <CommentItem key={comment.id} comment={comment} isCurrentVersion={comment.version_id === currentVersionId} />
        ))}
      </div>

      {groups.length > 0 && (
        <div className="mt-6 space-y-4">
          {groups.map(group => (
            <ProgramComments
              key={group.program.id}
              group={group}
              currentVersionId={currentVersionId}
              canComment={programsById.has(group.program.id)}
              onCommentPosted={handleCommentPosted}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Comments;
