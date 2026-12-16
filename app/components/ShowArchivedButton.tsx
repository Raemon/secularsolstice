// The "Show Archived (n)" toggle under a list; renders nothing while there is nothing archived.
const ShowArchivedButton = ({ count, shown, onToggle, className = '' }: { count: number; shown: boolean; onToggle: () => void; className?: string }) => {
  if (count === 0) return null;
  return (
    <button type="button" onClick={onToggle} aria-expanded={shown} className={`text-xs text-gray-500 hover:text-gray-300 ${className}`}>
      {shown ? 'Hide Archived' : `Show Archived (${count})`}
    </button>
  );
};

export default ShowArchivedButton;
