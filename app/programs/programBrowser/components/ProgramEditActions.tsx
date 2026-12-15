import { useUser } from "@/app/contexts/UserContext";
import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import ProgramActionButton from "./ProgramActionButton";

type ProgramEditActionsProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isDetailsOpen?: boolean;
  onEditClick: () => void;
};

/** Logged-out visitors see edit controls for unlocked programs; editors see them unless the program is locked (admins always). */
export const useShowsEditControls = (canEdit: boolean | undefined, isLocked: boolean | undefined) => {
  const { isAdmin } = useUser();
  const { needsSignIn } = useSignInPrompt();
  return needsSignIn ? !isLocked : !!canEdit && (!isLocked || isAdmin);
};

const ProgramEditActions = ({ canEdit, isLocked, isDetailsOpen, onEditClick }: ProgramEditActionsProps) => {
  const editPrompt = useSignInPrompt();
  const { needsSignIn } = editPrompt;
  const showEditControls = useShowsEditControls(canEdit, isLocked);

  if (!showEditControls) {
    return null;
  }

  const button = (
    <ProgramActionButton
      onClick={() => editPrompt.requireSignIn(onEditClick)}
      aria-pressed={isDetailsOpen}
      className={`mt-1 ${isDetailsOpen ? 'text-primary' : ''}`}
    >
      Edit Metadata
    </ProgramActionButton>
  );

  return (
    <>
      {needsSignIn ? <Tooltip content="Log in to edit" placement="bottom-start">{button}</Tooltip> : button}
      {editPrompt.signInModal}
    </>
  );
};

export default ProgramEditActions;
