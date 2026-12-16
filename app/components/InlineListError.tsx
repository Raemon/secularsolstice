// Shown under a list that stays visible after a background fetch failed.
const InlineListError = ({ error, className = '' }: { error: string | null; className?: string }) =>
  error ? <div className={`text-xs text-red-500 py-2 ${className}`}>Couldn&apos;t load everything: {error}</div> : null;

export default InlineListError;
