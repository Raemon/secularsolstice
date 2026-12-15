import type { ReactNode } from 'react';
import { listPrograms } from '@/lib/programsRepository';
import { ProgramDataProvider } from './ProgramDataProvider';

// SSR seed must be per-request, not baked at build time.
export const dynamic = 'force-dynamic';

const ProgramsLayout = async ({ children }: { children: ReactNode }) => (
  <ProgramDataProvider initialPrograms={await listPrograms()}>{children}</ProgramDataProvider>
);

export default ProgramsLayout;
