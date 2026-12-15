import type { ReactNode } from "react";
import Link from "next/link";

type View = 'overview' | 'script' | 'slides' | 'program' | 'feedback';

type ProgramViewsProps = {
  programId: string | null;
  currentView?: View;
  isLocked?: boolean;
  trailingControls?: ReactNode;
};

const ViewLink = ({ href, isCurrent, children }: { href: string; isCurrent: boolean; children: ReactNode }) => (
  <Link href={href} prefetch className={`text-xs sm:text-sm text-nowrap py-2 lg:py-0 hover:opacity-50 ${isCurrent ? 'underline' : 'opacity-65'}`}>
    {children}
  </Link>
);

const ProgramViews = ({programId, currentView, isLocked, trailingControls}: ProgramViewsProps) => {
  const base = `/programs/${programId}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-0">
      <ViewLink href={`${base}/script`} isCurrent={currentView === 'script'}>Script</ViewLink>
      {currentView === 'overview' ? (
        <span className="text-xs sm:text-sm text-nowrap py-2 lg:py-0 underline">Editor</span>
      ) : (
        <ViewLink href={base} isCurrent={false}>Editor</ViewLink>
      )}
      <ViewLink href={`${base}/slides`} isCurrent={currentView === 'slides'}>Slides</ViewLink>
      <ViewLink href={`${base}/program`} isCurrent={currentView === 'program'}>Print Program</ViewLink>
      <ViewLink href={`${base}/feedback`} isCurrent={currentView === 'feedback'}>Feedback</ViewLink>
      {trailingControls && <div className="ml-auto flex items-center">{trailingControls}</div>}
      {isLocked && (
        <span className="text-sm opacity-50">
          🔒 Locked
        </span>
      )}
    </div>
  );
};

export default ProgramViews;
