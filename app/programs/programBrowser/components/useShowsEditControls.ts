import { useUser } from "@/app/contexts/UserContext";
import useSignInPrompt from "@/app/components/useSignInPrompt";

/** Logged-out visitors see edit controls for unlocked programs; editors see them unless the program is locked (admins always). */
export const useShowsEditControls = (canEdit: boolean | undefined, isLocked: boolean | undefined) => {
  const { isAdmin } = useUser();
  const { needsSignIn } = useSignInPrompt();
  return needsSignIn ? !isLocked : !!canEdit && (!isLocked || isAdmin);
};
