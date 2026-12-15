import type { ReactNode } from "react";
import Link from "next/link";

type ProgramViewsProps = {
  programId: string | null;
  currentView?: 'overview' | 'script' | 'slides' | 'program' | 'feedback';
  isLocked?: boolean;
  trailingControls?: ReactNode;
};

const ProgramViews = ({programId, currentView, isLocked, trailingControls}: ProgramViewsProps) => {
  const linkClass = (view: ProgramViewsProps['currentView']) => `text-xs sm:text-sm text-nowrap py-2 lg:py-0 hover:opacity-50 ${currentView !== view ? 'opacity-65' : 'underline'}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-0">
      <Link href={`/programs/${programId}/script`} className={linkClass('script')}>
        Script
      </Link>
      {currentView === 'overview' ? (
        <span className={linkClass('overview')}>Editor</span>
      ) : (
        <Link href={`/programs/${programId}`} className={linkClass('overview')}>
          Editor
        </Link>
      )}
      <Link href={`/programs/${programId}/slides`} className={linkClass('slides')}>
        Slides
      </Link>
      <Link href={`/programs/${programId}/program`} className={linkClass('program')}>
        Print Program
      </Link>
      <Link href={`/programs/${programId}/feedback`} className={linkClass('feedback')}>
        Feedback
      </Link>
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