import { useUser } from "@/app/contexts/UserContext";
import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";

type ProgramEditActionsProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isEditing?: boolean;
  onEditClick: () => void;
};

const PencilIcon = () => (
  <svg aria-hidden xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

/** Logged-out visitors see edit controls for unlocked programs; editors see them unless the program is locked (admins always). */
export const useShowsEditControls = (canEdit: boolean | undefined, isLocked: boolean | undefined) => {
  const { isAdmin } = useUser();
  const { needsSignIn } = useSignInPrompt();
  return needsSignIn ? !isLocked : !!canEdit && (!isLocked || isAdmin);
};

const ProgramEditActions = ({ canEdit, isLocked, isEditing, onEditClick }: ProgramEditActionsProps) => {
  const editPrompt = useSignInPrompt();
  const { needsSignIn } = editPrompt;
  const showEditControls = useShowsEditControls(canEdit, isLocked);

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
      {editPrompt.signInModal}
    </div>
  );
};

export default ProgramEditActions;
