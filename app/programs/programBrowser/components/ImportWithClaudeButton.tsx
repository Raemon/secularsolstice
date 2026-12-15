import useSignInPrompt from "@/app/components/useSignInPrompt";
import { ClaudeSpark } from "@/app/programs/assistant/AssistantPanel";
import { useShowsEditControls } from "./ProgramEditActions";

type ImportWithClaudeButtonProps = {
  canEdit?: boolean;
  isLocked?: boolean;
  onClick: () => void;
};

const ImportWithClaudeButton = ({ canEdit, isLocked, onClick }: ImportWithClaudeButtonProps) => {
  const claudePrompt = useSignInPrompt({ needsPassword: true });
  const showEditControls = useShowsEditControls(canEdit, isLocked);

  if (!showEditControls) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => claudePrompt.requireSignIn(onClick)}
        className="mt-6 w-full rounded border border-gray-600 px-4 py-3 text-left hover:border-gray-400 hover:bg-white/5"
      >
        <span className="flex items-center gap-2 text-lg font-semibold text-white">
          <ClaudeSpark />Import with Claude
        </span>
        <span className="mt-1 block text-sm text-gray-400">
          Paste a link or a doc and let Opus 5.5 figure out how to set it up
        </span>
      </button>
      {claudePrompt.signInModal}
    </>
  );
};

export default ImportWithClaudeButton;
