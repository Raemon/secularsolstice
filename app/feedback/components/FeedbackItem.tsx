'use client';

import VoteWidget from "./VoteWidget";
import InlineCommentBox from "./InlineCommentBox";
import { useState } from "react";
import ChevronArrow from "@/app/components/ChevronArrow";
import FeedbackDetail from "./FeedbackDetail";
import { FullVersion } from "../ProgramFeedback";

type VersionOption = {
  id: string;
  songId: string;
  label: string;
  songTitle: string;
  createdAt: string;
  tags: string[];
};

type FeedbackComment = {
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

type FeedbackItemProps = {
  version: VersionOption;
  index: number;
  onClick: () => void;
  isSelected: boolean;
  existingComment?: FeedbackComment | null;
  onCommentPosted?: (comment: FeedbackComment) => void;
  userVotes?: Vote[];
  content?: string;
  showComments?: boolean;
  onToggleComments?: () => void;
  programId?: string;
};

export const gridCols = '230px 244px 152px 1fr'

export const FeedbackColumnHeaders = () => (
  <div className="hidden md:grid gap-4 text-xs px-2 py-1.5 border-b border-white/10 text-gray-400 font-medium" style={{ gridTemplateColumns: gridCols }}>
    <div className="pl-6">Song/Speech</div>
    <div>Quality</div>
    <div>Singability</div>
  </div>
);

const FeedbackItem = ({ version, index, onClick, isSelected, existingComment, onCommentPosted, userVotes, content, showComments, onToggleComments, programId }: FeedbackItemProps) => {
  const isSpeech = version?.tags?.includes('speech');
  const isSong = version?.tags?.includes('song');
  const [selected, setSelected] = useState(false);

  const qualityVote = userVotes?.find(v => v.category === 'quality');
  const singabilityVote = userVotes?.find(v => v.category === 'singability');
  const inlineExistingComment = existingComment as unknown as { id: string; version_id: string; content: string; user_id: string | null; created_at: string } | null | undefined;
  const inlineOnCommentPosted = onCommentPosted as unknown as ((comment: { id: string; version_id: string; content: string; user_id: string | null; created_at: string }) => void) | undefined;

  return (
    <div className="border-b border-white/10">
      <div
          className="relative group/feedback-element cursor-pointer flex flex-col gap-2 py-3.5 md:px-2 md:py-2 md:grid md:items-center md:gap-4"
          style={{ gridTemplateColumns: gridCols }}
        >
          <div className={`flex items-center ${isSelected ? 'text-primary' : 'hover:text-gray-300'} font-georgia text-lg leading-[1.3]`} onClick={() => {setSelected(!selected); onClick();}}>
            <ChevronArrow isExpanded={selected} className={`w-6 shrink-0 text-xs ${isSelected ? '' : 'opacity-60'}`} />
            <span className={`${isSpeech && 'italic'}`}>{version?.songTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <VoteWidget versionId={version?.id} songId={version?.songId} category="quality" hideVotes preloadedUserVote={qualityVote}/>
          </div>
          <div className={`items-center gap-2 ${isSpeech ? 'hidden md:flex' : 'flex'}`}>
            {!isSpeech && <VoteWidget versionId={version?.id} songId={version?.songId} category="singability" hideVotes preloadedUserVote={singabilityVote}/>}
          </div>
          {showComments ? <InlineCommentBox versionId={version?.id} programId={programId} existingComment={inlineExistingComment} onCommentPosted={inlineOnCommentPosted} /> : <div className="w-full" />}
        </div>
      {selected && (
          <div className="flex-1 max-w-xl mt-2 mb-8 md:mt-4">
            <FeedbackDetail
              version={version}
              content={content}
            />
          </div>
      )}
    </div>
  
  );
};

export default FeedbackItem;

