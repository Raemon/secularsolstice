import Link from 'next/link';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import Tooltip from '../components/Tooltip';
import AuthorName from '@/app/components/AuthorName';

type ChangelogRowProps = {
  createdAt: string;
  createdBy: string | null;
  diffHref?: string | null;
  delta?: React.ReactNode;
  type?: { label: string; className: string };
  children: React.ReactNode;
};

// Song and program entries share this so their columns line up.
// Phones: date, entry, then delta and diff on the right. Wider screens: a fixed grid.
const ChangelogRow = ({createdAt, createdBy, diffHref, delta, type, children}: ChangelogRowProps) => (
  <div className={`flex items-baseline gap-x-3 py-1.5 text-xs min-w-0 sm:grid sm:gap-x-4 ${type
    ? 'sm:grid-cols-[2rem_3.5rem_2.25rem_7.5rem_3.75rem_minmax(0,1fr)]'
    : 'sm:grid-cols-[2rem_3.5rem_2.25rem_7.5rem_minmax(0,1fr)]'}`}>
    <span className="order-4 sm:order-none shrink-0 max-sm:empty:hidden">
      {diffHref && <Link href={diffHref} className="text-gray-400 hover:text-white hover:underline">diff</Link>}
    </span>
    <span className="order-3 sm:order-none shrink-0 text-right font-mono tabular-nums max-sm:empty:hidden">{delta}</span>
    <Tooltip content={new Date(createdAt).toLocaleString()} wrapperClassName="shrink-0 w-8 sm:w-auto sm:text-right">
      <span className="text-2xs text-gray-400 tabular-nums whitespace-nowrap">{formatRelativeTimestamp(createdAt)}</span>
    </Tooltip>
    {createdBy
      ? <Link href={`/users/${encodeURIComponent(createdBy)}`} className="hidden sm:block truncate text-gray-400 hover:text-white"><AuthorName name={createdBy} compact /></Link>
      : <span className="hidden sm:block truncate text-gray-400">anonymous</span>}
    {type && <span className={`hidden sm:block ${type.className}`}>{type.label}</span>}
    <div className="flex items-baseline gap-x-3 min-w-0 flex-1">{children}</div>
  </div>
);

export default ChangelogRow;
