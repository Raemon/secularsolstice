import { useUser } from "@/app/contexts/UserContext";
import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import type { ReactNode } from "react";

type ProgramViewsProps = {
  programId: string | null;
  currentView?: 'overview' | 'script' | 'slides' | 'program' | 'feedback';
  canEdit?: boolean;
  isLocked?: boolean;
  isEditing?: boolean;
  hasPendingChanges?: boolean;
  isSaving?: boolean;
  onEditClick?: () => void;
  onSaveClick?: () => void;
  onCancelClick?: () => void;
  onAssistantClick?: () => void;
  onImportClick?: () => void;
  trailingControls?: ReactNode;
};

const PencilIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

const ClaudeSpark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5">
    <path fill="#D97757" d="M12 1.5l1.6 7.1 5.9-4.3-4.3 5.9 7.1 1.6-7.1 1.6 4.3 5.9-5.9-4.3L12 22.5l-1.6-7.1-5.9 4.3 4.3-5.9-7.1-1.6 7.1-1.6-4.3-5.9 5.9 4.3z" />
  </svg>
);

const ProgramViews = ({programId, currentView, canEdit, isLocked, isEditing, hasPendingChanges, isSaving, onEditClick, onSaveClick, onCancelClick, onAssistantClick, onImportClick, trailingControls}: ProgramViewsProps) => {
  const { isAdmin } = useUser();
  const editPrompt = useSignInPrompt();
  const claudePrompt = useSignInPrompt({ needsPassword: true });
  const { needsSignIn } = editPrompt;
  const showEditControls = !!onEditClick && (needsSignIn ? !isLocked : canEdit && (!isLocked || isAdmin));
  const startEditing = () => onEditClick && editPrompt.requireSignIn(onEditClick);
  const importButton = (onClick: () => void) => (
    <button onClick={() => claudePrompt.requireSignIn(onClick)} className="text-sm opacity-65 hover:opacity-100 text-nowrap">Import program</button>
  );
  const linkClass = (view: ProgramViewsProps['currentView']) => `text-xs sm:text-sm text-nowrap py-2 lg:py-0 hover:opacity-50 ${currentView !== view ? 'opacity-65' : 'underline'}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-0">
      <a href={`/programs/${programId}/script`} className={linkClass('script')}>
        Script
      </a>
      {currentView === 'overview' ? (
        needsSignIn && showEditControls ? (
          <Tooltip content="Log in to edit" placement="bottom">
            <button onClick={startEditing} className={linkClass('overview')}>Editor</button>
          </Tooltip>
        ) : (
          <button onClick={showEditControls && !isEditing ? startEditing : undefined} className={linkClass('overview')}>
            Editor
          </button>
        )
      ) : (
        <a href={`/programs/${programId}/edit`} className={linkClass('overview')}>
          Editor
        </a>
      )}
      <a href={`/programs/${programId}/slides`} className={linkClass('slides')}>
        Slides
      </a>
      <a href={`/programs/${programId}/program`} className={linkClass('program')}>
        Print Program
      </a>
      <a href={`/programs/${programId}/feedback`} className={linkClass('feedback')}>
        Feedback
      </a>
      {showEditControls && (onImportClick || onAssistantClick) && (
        <div className="ml-auto flex items-center gap-3">
          {onImportClick && (needsSignIn ? (
            <Tooltip content="Log in to import a program" placement="bottom-end">{importButton(onImportClick)}</Tooltip>
          ) : importButton(onImportClick))}
          {onAssistantClick && (
            <Tooltip content={needsSignIn ? 'Log in to ask Claude to edit this program' : 'Ask Claude to edit this program'} placement="bottom-end">
              <button onClick={() => claudePrompt.requireSignIn(onAssistantClick)} className="flex items-center gap-1 text-sm opacity-65 hover:opacity-100" aria-label="Claude"><ClaudeSpark />Claude</button>
            </Tooltip>
          )}
        </div>
      )}
      {showEditControls && (isEditing ? (
        <div className={`${onImportClick || onAssistantClick ? '' : 'ml-auto '}flex items-center gap-2`}>
          <button onClick={onCancelClick} disabled={isSaving} className="text-sm text-gray-400 hover:text-white disabled:opacity-50">Cancel</button>
          <button onClick={onSaveClick} disabled={isSaving} className={`text-xs leading-tight rounded-md px-3 py-1.5 ${hasPendingChanges ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-gray-600 text-gray-300'} disabled:opacity-50`}>{isSaving ? 'Saving...' : 'Save'}</button>
        </div>
      ) : (
        <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit'} placement="bottom-end" wrapperClassName={onImportClick || onAssistantClick ? '' : 'ml-auto'}>
          <button onClick={startEditing} className="text-sm p-2 -m-2 lg:p-0 lg:m-0 opacity-50 hover:opacity-100" aria-label="Edit">
            <PencilIcon />
          </button>
        </Tooltip>
      ))}
      {trailingControls && <div className="ml-auto flex items-center">{trailingControls}</div>}
      {editPrompt.signInModal}
      {claudePrompt.signInModal}
      {isLocked && (
        <span className="text-sm opacity-50">
          🔒 Locked
        </span>
      )}
    </div>
  );
};

export default ProgramViews;