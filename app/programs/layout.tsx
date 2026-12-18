import { Suspense, type ReactNode } from 'react';
import { ProgramDataProvider } from './ProgramDataProvider';
import { listProgramsForRequest } from './loadProgramSeed';

// SSR seed must be per-request, not baked at build time.
export const dynamic = 'force-dynamic';

const ProgramsLayout = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<p className="p-4 text-gray-400">Loading...</p>}>
    <ProgramDataProvider initialPrograms={listProgramsForRequest()}>{children}</ProgramDataProvider>
  </Suspense>
);

export default ProgramsLayout;
