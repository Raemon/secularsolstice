import Tooltip from "@/app/components/Tooltip";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import ProgramActionButton from "./ProgramActionButton";
import { useShowsEditControls } from "./useShowsEditControls";

type EditMetadataButtonProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isDetailsOpen?: boolean;
  onEditClick: () => void;
};

const EditMetadataButton = ({ canEdit, isLocked, isDetailsOpen, onEditClick }: EditMetadataButtonProps) => {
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

export default EditMetadataButton;
