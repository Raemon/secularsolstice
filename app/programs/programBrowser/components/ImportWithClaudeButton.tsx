import { useState } from "react";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import Tooltip from "@/app/components/Tooltip";
import { ClaudeSpark } from "@/app/programs/assistant/AssistantPanel";
import ImportProgramModal from "@/app/programs/assistant/ImportProgramModal";
import { useShowsEditControls } from "./ProgramEditActions";

type ImportWithClaudeButtonProps = {
  program: { id: string; title: string };
  canEdit?: boolean;
  isLocked?: boolean;
  /** Hands Claude the import message, opening the assistant on this page. */
  onStart: (message: string) => void;
};

const ImportWithClaudeButton = ({ program, canEdit, isLocked, onStart }: ImportWithClaudeButtonProps) => {
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt({ needsPassword: true });
  const showEditControls = useShowsEditControls(canEdit, isLocked);
  const [isOpen, setIsOpen] = useState(false);

  if (!showEditControls) {
    return null;
  }

  const button = (
    <button
      type="button"
      onClick={() => requireSignIn(() => setIsOpen(true))}
      className="mt-6 w-full max-w-xl rounded-md border border-white/25 px-4 py-3 text-left transition-colors hover:border-white/50 hover:bg-white/5 focus-visible:outline-none focus-visible:border-white/60 focus-visible:ring-1 focus-visible:ring-white/40"
    >
      <span className="flex items-center gap-2 text-lg font-semibold text-white">
        <ClaudeSpark className="h-5 w-5" />Import with Claude
      </span>
      <span className="mt-1 block text-sm text-gray-400">
        Paste a link or a doc and let Opus 5.5 figure out how to set it up
      </span>
    </button>
  );

  return (
    <>
      {needsSignIn ? <Tooltip content="Log in to use Claude" placement="top">{button}</Tooltip> : button}
      {signInModal}
      {isOpen && <ImportProgramModal into={{ ...program, onStart }} onClose={() => setIsOpen(false)} />}
    </>
  );
};

export default ImportWithClaudeButton;
