import { useState } from "react";
import useSignInPrompt from "@/app/components/useSignInPrompt";
import Tooltip from "@/app/components/Tooltip";
import { ClaudeSpark } from "@/app/programs/assistant/AssistantPanel";
import ImportProgramModal from "@/app/programs/assistant/ImportProgramModal";
import { useShowsEditControls } from "./useShowsEditControls";

type ImportWithClaudeButtonProps = {
  program: { id: string; title: string };
  canEdit?: boolean;
  isLocked?: boolean;
  /** Once the program has content, a full-size call to import would crowd it, so the button shrinks to a plain link. */
  compact?: boolean;
  /** Hands Claude the import message, opening the assistant on this page. */
  onStart: (message: string) => void;
};

const ImportWithClaudeButton = ({ program, canEdit, isLocked, compact, onStart }: ImportWithClaudeButtonProps) => {
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt({ needsPassword: true });
  const showEditControls = useShowsEditControls(canEdit, isLocked);
  const [isOpen, setIsOpen] = useState(false);

  if (!showEditControls) {
    return null;
  }

  const openImport = () => requireSignIn(() => setIsOpen(true));
  const button = compact ? (
    <button
      type="button"
      onClick={openImport}
      className="mt-4 flex items-center gap-1.5 py-1 text-sm opacity-65 transition-opacity hover:opacity-100"
    >
      <ClaudeSpark className="h-3.5 w-3.5" />Import with Claude
    </button>
  ) : (
    <button
      type="button"
      onClick={openImport}
      className="mt-6 w-fit max-w-[min(36rem,calc(100vw-2rem))] rounded-md border border-white/25 px-4 py-3 text-left transition-colors hover:border-white/50 hover:bg-white/5 focus-visible:outline-none focus-visible:border-white/60 focus-visible:ring-1 focus-visible:ring-white/40"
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
