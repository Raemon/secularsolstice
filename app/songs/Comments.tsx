'use client';

import { sectionHeadingClass } from './sectionHeadingClass';
import { useState } from 'react';
import CommentBox from './CommentBox';
import Link from 'next/link';
import { groupCommentsByProgram, type ProgramCommentGroup } from './groupCommentsByProgram';
import type { CommentProgram, SongComment } from '@/lib/commentTypes';
import { useJson } from '../hooks/useJson';

const formatDate = (dateString: string) =>
  new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const CommentItem = ({ comment, isCurrentVersion, dim = !isCurrentVersion }: { comment: SongComment; isCurrentVersion: boolean; dim?: boolean }) => (
  <div className={`border-l-2 pl-3 py-1 ${isCurrentVersion ? 'border-blue-400' : 'border-white/25'} ${dim ? 'opacity-75' : ''}`}>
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
          <Link href={`/programs/${program.id}`} className="text-sm font-medium text-link hover:underline">
            {program.title}
          </Link>
          {!usesCurrentVersion && <span className="ml-2 text-2xs text-gray-400">(other version)</span>}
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
                onCancel={() => setIsComposing(false)}
                onCommentPosted={comment => {
                  onCommentPosted(comment);
                  setIsComposing(false);
                }}
              />
            </div>
          )}
          {comments.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
              isCurrentVersion={comment.version_id === currentVersionId}
              dim={usesCurrentVersion && comment.version_id !== currentVersionId}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const Comments = ({ songId, currentVersionId }: { songId: string; currentVersionId: string }) => {
  const [comments, setComments] = useJson<SongComment[]>(`/api/comments?songId=${songId}`, []);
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
        className="mb-4"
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
          <h4 className="font-georgia text-lg leading-snug text-gray-100 mb-3">Programs</h4>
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
