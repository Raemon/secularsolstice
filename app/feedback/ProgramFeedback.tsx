'use client';

import { useCallback, useEffect, useState } from 'react';
import FeedbackItem, { FeedbackColumnHeaders } from './components/FeedbackItem';
import UsernameInput from './components/UsernameInput';
import ProgramTitle from './components/ProgramTitle';
import PerformerCheckbox from './components/PerformerCheckbox';
import Link from 'next/link';
import { useUser } from '../contexts/UserContext';
import { useProgram, useProgramData } from '../programs/ProgramDataProvider';
import useProgramFullVersions from '../hooks/useProgramFullVersions';

type Comment = {
  id: string;
  version_id: string;
  content: string;
  user_id: string | null;
  created_at: string;
};

type Vote = {
  version_id: string;
  weight: number;
  type: string;
  category: string;
  created_at: string;
};

type SimpleProgramProps = {
  initialProgramId: string;
};

type PrivacyMode = 'private' | 'anonymous' | 'public';

export const ProgramFeedback = ({ initialProgramId }: SimpleProgramProps) => {
  const { userId, userName, user } = useUser();
  const { versions, programMap, versionMap, fullVersions, versionsError: dataError } = useProgramData();
  const selectedProgramId = initialProgramId;
  const selectedProgram = useProgram(selectedProgramId);
  useProgramFullVersions(selectedProgramId);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [userComments, setUserComments] = useState<Record<string, Comment[]>>({});
  const [userVotes, setUserVotes] = useState<Record<string, Vote[]>>({});
  const [showCommentsByVersionId, setShowCommentsByVersionId] = useState<Record<string, boolean>>({});

  const loadUserFeedback = useCallback(async () => {
    if (!selectedProgramId || !userId) return;
    try {
      const response = await fetch(`/api/programs/user-feedback?programId=${selectedProgramId}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load user feedback');
      }
      const data = await response.json();
      const commentsMap: Record<string, Comment[]> = {};
      data.comments?.forEach((comment: Comment) => {
        if (!commentsMap[comment.version_id]) {
          commentsMap[comment.version_id] = [];
        }
        commentsMap[comment.version_id].push(comment);
      });
      const votesMap: Record<string, Vote[]> = {};
      data.votes?.forEach((vote: Vote) => {
        if (!votesMap[vote.version_id]) {
          votesMap[vote.version_id] = [];
        }
        votesMap[vote.version_id].push(vote);
      });
      setUserComments(commentsMap);
      setUserVotes(votesMap);
    } catch (err) {
      console.error('Failed to load user feedback:', err);
    }
  }, [selectedProgramId, userId]);

  useEffect(() => {
    loadUserFeedback();
  }, [loadUserFeedback]);

  if (!versions && !dataError) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-red-600">Error: {dataError}</p>
        </div>
      </div>
    );
  }

  const handleCommentPosted = (versionId: string) => (comment: Comment) => {
    setUserComments(prev => ({
      ...prev,
      [versionId]: [comment]
    }));
  };

  return (
    <div className="px-2 py-4 md:px-4">
      <div className="flex gap-4">
        <div className="flex flex-col gap-1 w-full lg:max-w-4xl mx-auto">
          <ProgramTitle title={selectedProgram?.title || ''} suffix="Feedback" />
          <p className="text-center text-white mb-2 px-2 text-balance">
            All responses are <span className="text-primary">public and updated immediately,</span> (including comments).
          </p>
          <p className="text-center text-gray-300 text-sm leading-relaxed px-2 text-balance">
            Enter your name if you want admins to know who you are. You can edit your feedback later.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-2 mt-4">
            <label htmlFor="username-input" className="text-sm text-gray-300 whitespace-nowrap">
              Your name:
            </label>
            <UsernameInput />
          </div>
          <div className="flex justify-center items-center flex-col gap-2 mt-3 mb-8">
            <PerformerCheckbox programId={selectedProgramId} /> 
            {user?.performed_program_ids.includes(selectedProgramId) && <div className="text-gray-400 text-xs text-center">(Please enter your name, or at least something only a performer would know)</div>}
          </div>
          <div>
            {selectedProgram?.elementIds && selectedProgram.elementIds.length > 0 && (
              <>
                <FeedbackColumnHeaders />
                {selectedProgram.elementIds.map((elementId, index) => {
                  const version = versionMap[elementId];
                  const existingComment = userComments[elementId]?.[0] || null;
                  const votes = userVotes[elementId] || [];
                  return (
                    <FeedbackItem
                      key={elementId}
                      version={version}
                      index={index}
                      onClick={() => setSelectedVersionId(elementId)}
                      isSelected={selectedVersionId === elementId}
                      existingComment={existingComment}
                      onCommentPosted={handleCommentPosted(elementId)}
                      programId={selectedProgramId}
                      userVotes={votes}
                      showComments={showCommentsByVersionId[elementId] !== false}
                    />
                  );
                })}
              </>
            )}
            {selectedProgram?.programIds.map((subProgramId) => {
              const subProgram = programMap[subProgramId];
              if (!subProgram) return null;
              return (
                <div key={subProgramId} className="mb-3">
                  <div className="font-georgia text-2xl md:text-3xl text-center mt-10 mb-4 md:my-12">{subProgram.title}</div>
                  <FeedbackColumnHeaders />
                  <div className="flex flex-col">
                    {subProgram.elementIds.map((elementId, index) => {
                      const version = versionMap[elementId];
                      const existingComment = userComments[elementId]?.[0] || null;
                      const votes = userVotes[elementId] || [];
                      return (
                        <FeedbackItem
                          key={elementId}
                          version={version}
                          content={fullVersions[elementId]?.content || ''}
                          index={index}
                          onClick={() => setSelectedVersionId(elementId)}
                          isSelected={selectedVersionId === elementId}
                          existingComment={existingComment}
                          onCommentPosted={handleCommentPosted(elementId)}
                          programId={selectedProgramId}
                          userVotes={votes}
                          showComments={showCommentsByVersionId[elementId] !== false}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-center text-gray-200 mt-12 px-2 text-balance">
            Responses are public and updated immediately. (Including comments).
          </p>
          <p className="text-center text-gray-300 text-sm leading-relaxed px-2 text-balance">
            You can enter your name if you want admins to know who you are.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-2 mt-4 text-sm text-gray-300">
            <span className="whitespace-nowrap">Current username:</span> <UsernameInput />
          </div>
          <div className="flex justify-center items-center mt-8 mb-24">
            <Link href={`/programs/${selectedProgram?.id}/results`} className="text-primary hover:border-white block text-center border border-gray-600 px-4 py-2 rounded-md">
              View Results
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
