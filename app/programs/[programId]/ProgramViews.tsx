'use client';
import { createContext, useContext, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Tooltip from "@/app/components/Tooltip";
import { SiteHeaderSpacer } from "@/app/ConditionalHeader";
import { useProgramData } from "../ProgramDataProvider";
import { parseProgramPath, type ProgramView } from "../programPaths";

type ProgramViewsBar = { bar: HTMLElement | null; actionsSlot: HTMLElement | null };
const ProgramViewsBarContext = createContext<ProgramViewsBar>({ bar: null, actionsSlot: null });

export const useProgramViewsBar = () => useContext(ProgramViewsBarContext);

export const ProgramViewActions = ({children}: {children: ReactNode}) => {
  const { actionsSlot } = useProgramViewsBar();
  return actionsSlot ? createPortal(children, actionsSlot) : null;
};

export const ProgramViewActionButton = ({className = 'opacity-65', ...props}: ComponentProps<'button'>) => (
  <button {...props} className={`flex items-center text-xs sm:text-sm text-nowrap hover:opacity-100 disabled:opacity-40 ${className}`} />
);

const tabFor = (view?: ProgramView) => view === 'results' ? 'feedback' : view ?? 'editor';

const ViewLink = ({ href, isCurrent, children }: { href: string; isCurrent: boolean; children: ReactNode }) => isCurrent
  ? <span aria-current="page" className="text-xs sm:text-sm text-nowrap underline">{children}</span>
  : <Link href={href} prefetch className="text-xs sm:text-sm text-nowrap opacity-65 hover:opacity-100">{children}</Link>;

// The editor switches programs with pushState, so the URL, not the layout's params, is current.
const ProgramViews = ({fallbackProgramId, children}: {fallbackProgramId: string; children: ReactNode}) => {
  const { programId = fallbackProgramId, view } = parseProgramPath(usePathname() ?? '');
  const tab = tabFor(view);
  const isLocked = useProgramData().programMap[programId]?.locked ?? false;
  const base = `/programs/${programId}`;

  const [bar, setBar] = useState<HTMLElement | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const context = useMemo(() => ({ bar, actionsSlot }), [bar, actionsSlot]);

  // Keep one element tree for every tab: the bar must not remount when switching views.
  return (
    <ProgramViewsBarContext.Provider value={context}>
      <div className={tab === 'slides' ? 'fixed top-0 inset-x-0 z-20 pointer-events-none text-white' : tab === 'program' ? 'sticky top-0 z-30 bg-[#11101b]' : undefined}>
        {tab === 'slides' && <SiteHeaderSpacer />}
        <nav ref={setBar} aria-label="Program views" className="flex py-3.5 px-4 sm:mr-[var(--assistant-width)] print:hidden">
          <div className={`flex flex-wrap items-center gap-x-3 sm:gap-x-5 gap-y-1 ${tab === 'slides' ? 'pointer-events-auto -mx-3 -my-1 px-3 py-1 rounded bg-black/50 opacity-0 hover:opacity-100 transition-opacity' : ''}`}>
            <ViewLink href={`${base}/script`} isCurrent={tab === 'script'}>Script</ViewLink>
            <ViewLink href={base} isCurrent={tab === 'editor'}>Editor</ViewLink>
            <ViewLink href={`${base}/slides`} isCurrent={tab === 'slides'}>Slides</ViewLink>
            <ViewLink href={`${base}/program`} isCurrent={tab === 'program'}>Print Program</ViewLink>
            <ViewLink href={`${base}/feedback`} isCurrent={tab === 'feedback'}>Feedback</ViewLink>
            {isLocked && <Tooltip content="Locked"><span className="text-xs sm:text-sm opacity-50">🔒</span></Tooltip>}
            <div ref={setActionsSlot} className="flex items-center h-4 sm:h-5 gap-x-3 sm:gap-x-5 pl-3 sm:pl-5 border-l border-white/20 empty:hidden" />
          </div>
        </nav>
      </div>
      {children}
    </ProgramViewsBarContext.Provider>
  );
};

export default ProgramViews;
