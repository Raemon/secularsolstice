// Marks a song or program that is still being worked on.
const DraftBadge = ({ className = '' }: { className?: string }) => (
  <span className={`shrink-0 font-sans text-2xs uppercase tracking-wide px-1.5 py-0.5 rounded border border-yellow-500/40 text-yellow-500/90 ${className}`}>
    Draft
  </span>
);

export default DraftBadge;
