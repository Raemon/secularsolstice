import { useUser } from "@/app/contexts/UserContext";
import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";

type ProgramEditActionsProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isEditing?: boolean;
  onEditClick: () => void;
  onAssistantClick?: () => void;
};

const PencilIcon = () => (
  <svg aria-hidden xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

const ClaudeSpark = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5">
    <path fill="#D97757" d="M12 1.5l1.6 7.1 5.9-4.3-4.3 5.9 7.1 1.6-7.1 1.6 4.3 5.9-5.9-4.3L12 22.5l-1.6-7.1-5.9 4.3 4.3-5.9-7.1-1.6 7.1-1.6-4.3-5.9 5.9 4.3z" />
  </svg>
);

const ProgramEditActions = ({ canEdit, isLocked, isEditing, onEditClick, onAssistantClick }: ProgramEditActionsProps) => {
  const { isAdmin } = useUser();
  const editPrompt = useSignInPrompt();
  const claudePrompt = useSignInPrompt({ needsPassword: true });
  const { needsSignIn } = editPrompt;
  const showEditControls = needsSignIn ? !isLocked : canEdit && (!isLocked || isAdmin);

  if (!showEditControls) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
      <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit program details'} placement="bottom-start">
        <button
          type="button"
          onClick={() => editPrompt.requireSignIn(onEditClick)}
          aria-pressed={isEditing}
          className={`flex items-center gap-1.5 text-sm py-1 hover:opacity-100 ${isEditing ? 'opacity-100 text-primary' : 'opacity-65'}`}
        >
          <PencilIcon />Edit Program Details
        </button>
      </Tooltip>
      {onAssistantClick && (
        <Tooltip content={needsSignIn ? 'Log in to ask Claude to edit this program' : 'Ask Claude to edit this program'} placement="bottom-start">
          <button
            type="button"
            onClick={() => claudePrompt.requireSignIn(onAssistantClick)}
            className="flex items-center gap-1.5 text-sm py-1 opacity-65 hover:opacity-100"
          >
            <ClaudeSpark />Edit with Claude
          </button>
        </Tooltip>
      )}
      {editPrompt.signInModal}
      {claudePrompt.signInModal}
    </div>
  );
};

export default ProgramEditActions;
