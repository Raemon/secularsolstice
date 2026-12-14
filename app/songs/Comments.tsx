'use client';

import { sectionHeadingClass } from './sectionHeadingClass';
import { useState, useEffect } from 'react';
import CommentBox from './CommentBox';
import { groupCommentsByProgram, type ProgramCommentGroup, type SongComment } from './groupCommentsByProgram';
import type { CommentProgram } from '@/lib/commentsRepository';

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const useJson = <T,>(url: string, initial: T, select: (data: unknown) => T) => {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    let cancelled = false;
    setValue(initial);
    fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`Failed to fetch ${url}`);
        return response.json();
      })
      .then(data => !cancelled && setValue(select(data)))
      .catch(err => console.error(err));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return [value, setValue] as const;
};

const CommentItem = ({ comment, isCurrentVersion }: { comment: SongComment; isCurrentVersion: boolean }) => (
  <div className={`border-l-2 pl-3 py-1 ${isCurrentVersion ? 'border-blue-400' : 'border-white/25 opacity-75'}`}>
    <div className="flex justify-between items-start mb-1">
      {!isCurrentVersion && comment.version_label ? (
        <span className="text-2xs text-gray-400">on {comment.version_label}</span>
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
  onCommentPosted,
}: {
  group: ProgramCommentGroup;
  currentVersionId: string;
  onCommentPosted: (comment: SongComment) => void;
}) => {
  const [isComposing, setIsComposing] = useState(false);
  const { program, comments, usesCurrentVersion } = group;

  return (
    <div className={usesCurrentVersion ? '' : 'opacity-75'}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <a href={`/programs/${program.id}`} className="text-sm font-medium text-link hover:underline">
            {program.title}
          </a>
          {!usesCurrentVersion && <span className="ml-2 text-2xs text-gray-500">(other version)</span>}
        </div>
        {usesCurrentVersion && !isComposing && (
          <button type="button" onClick={() => setIsComposing(true)} className="text-xs text-gray-400 hover:text-gray-200 hover:underline shrink-0">
            + Comment
          </button>
        )}
      </div>
      {(comments.length > 0 || isComposing) && (
        <div className="ml-3 mt-2 space-y-3">
          {isComposing && (
            <div className="pl-3.5">
              <CommentBox
                currentVersionId={currentVersionId}
                programId={program.id}
                placeholder={`Comment on this song in ${program.title}...`}
                autoFocus
                className=""
                onCancel={() => setIsComposing(false)}
                onCommentPosted={comment => {
                  onCommentPosted(comment);
                  setIsComposing(false);
                }}
              />
            </div>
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
  const [comments, setComments] = useJson<SongComment[]>(`/api/comments?songId=${songId}`, [], data => data as SongComment[]);
  const [programsUsingVersion] = useJson<CommentProgram[]>(
    `/api/programs/by-version/${currentVersionId}`,
    [],
    data => (data as { programs?: CommentProgram[] }).programs ?? [],
  );

  const handleCommentPosted = (newComment: SongComment) => setComments(prev => [newComment, ...prev]);

  const { groups, ungrouped } = groupCommentsByProgram(comments, programsUsingVersion);

  return (
    <div className="mt-4 pt-4 border-t border-white/15">
      <h3 className={`${sectionHeadingClass} mb-2`}>Comments</h3>
      <CommentBox
        currentVersionId={currentVersionId}
        placeholder="Comment on this version (not a specific program)..."
        onCommentPosted={handleCommentPosted}
      />

      <div className="space-y-3">
        {comments.length === 0 && <p className="text-gray-400 text-sm italic">No comments yet</p>}
        {ungrouped.map(comment => (
          <CommentItem key={comment.id} comment={comment} isCurrentVersion={comment.version_id === currentVersionId} />
        ))}
      </div>

      {groups.length > 0 && (
        <div className="mt-6 pt-4 border-t border-white/10">
          <p className="text-2xs uppercase tracking-wide text-gray-400 mb-3">Programs</p>
          <div className="space-y-4">
            {groups.map(group => (
              <ProgramComments key={group.program.id} group={group} currentVersionId={currentVersionId} onCommentPosted={handleCommentPosted} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Comments;
