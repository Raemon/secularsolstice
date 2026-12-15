import { useUser } from "@/app/contexts/UserContext";
import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import ProgramActionButton from "./ProgramActionButton";

type ProgramEditActionsProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isEditing?: boolean;
  onEditClick: () => void;
};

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
    <>
      <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit program details'} placement="bottom-start">
        <ProgramActionButton
          onClick={() => editPrompt.requireSignIn(onEditClick)}
          aria-pressed={isEditing}
          className={`mt-1 ${isEditing ? 'text-primary' : ''}`}
        >
          Edit Metadata
        </ProgramActionButton>
      </Tooltip>
      {editPrompt.signInModal}
    </>
  );
};

export default ProgramEditActions;
