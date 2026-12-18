import { Suspense, type ReactNode } from 'react';
import { ProgramSeed } from '../ProgramSeed';
import { startProgramSeed } from '../loadProgramSeed';
import ProgramViews from './ProgramViews';

type ProgramLayoutProps = {
  children: ReactNode;
  params: Promise<{ programId: string }>;
};

const ProgramLayout = async ({ children, params }: ProgramLayoutProps) => {
  const { programId } = await params;
  const { unlistedPrograms, versionOptions, fullVersions } = startProgramSeed(programId);
  return (
    <ProgramViews fallbackProgramId={programId}>
      <Suspense fallback={<p className="p-4 text-gray-400">Loading...</p>}>
        <ProgramSeed programId={programId} unlistedPrograms={unlistedPrograms} versionOptions={versionOptions} fullVersions={fullVersions}>
          {children}
        </ProgramSeed>
      </Suspense>
    </ProgramViews>
  );
};

export default ProgramLayout;
