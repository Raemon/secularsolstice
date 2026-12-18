import Tooltip from './Tooltip';
import { AI_SUFFIX, isAiName } from '@/lib/reservedUsernames';

/** Marks an edit made by an AI or a script instead of a logged-in person. */
export const AutomatedBadge = ({ compact = false, className = '' }: { compact?: boolean; className?: string }) => (
  <Tooltip content="Automated: made by an AI or a script, not by a logged-in person" placement="bottom">
    <span className={`shrink-0 font-sans text-2xs uppercase tracking-wide px-1 py-px rounded border border-sky-400/40 text-sky-300/90 ${className}`}>
      {compact ? 'AI' : 'automated'}
    </span>
  </Tooltip>
);

/** Who made an edit. An automated account's name ends in " [AI]", which only the server can give out (people's
 *  usernames can't contain brackets), so it is shown as a badge. */
const AuthorName = ({ name, compact = false }: { name: string; compact?: boolean }) => {
  if (!isAiName(name)) return <>{name}</>;
  // The badge leads, so a long name cut short by its column still shows it
  return <><AutomatedBadge compact={compact} className="mr-1.5" />{name.slice(0, -AI_SUFFIX.length)}</>;
};

export default AuthorName;
