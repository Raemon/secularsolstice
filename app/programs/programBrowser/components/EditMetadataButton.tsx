import RequiresLogin from "@/app/components/RequiresLogin";
import ProgramActionButton from "./ProgramActionButton";
import { useShowsEditControls } from "./useShowsEditControls";

type EditMetadataButtonProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  isDetailsOpen?: boolean;
  onEditClick: () => void;
};

const EditMetadataButton = ({ canEdit, isLocked, isDetailsOpen, onEditClick }: EditMetadataButtonProps) => {
  const showEditControls = useShowsEditControls(canEdit, isLocked);

  if (!showEditControls) {
    return null;
  }

  return (
    <RequiresLogin tooltip="Log in to edit" placement="bottom-start">
      {(requireSignIn) => (
        <ProgramActionButton
          onClick={() => requireSignIn(onEditClick)}
          aria-pressed={isDetailsOpen}
          className={`mt-1 ${isDetailsOpen ? 'text-primary' : ''}`}
        >
          Edit Metadata
        </ProgramActionButton>
      )}
    </RequiresLogin>
  );
};

export default EditMetadataButton;
