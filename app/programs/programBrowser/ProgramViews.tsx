import type { ReactNode } from "react";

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
      <a href={`/programs/${programId}/script`} className={linkClass('script')}>
        Script
      </a>
      {currentView === 'overview' ? (
        <span className={linkClass('overview')}>Editor</span>
      ) : (
        <a href={`/programs/${programId}`} className={linkClass('overview')}>
          Editor
        </a>
      )}
      <a href={`/programs/${programId}/slides`} className={linkClass('slides')}>
        Slides
      </a>
      <a href={`/programs/${programId}/program`} className={linkClass('program')}>
        Print Program
      </a>
      <a href={`/programs/${programId}/feedback`} className={linkClass('feedback')}>
        Feedback
      </a>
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