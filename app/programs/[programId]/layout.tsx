import { Suspense, type ReactNode } from 'react';
import { ProgramSeed } from '../ProgramSeed';
import { startProgramSeed } from '../loadProgramSeed';

type ProgramLayoutProps = {
  children: ReactNode;
  params: Promise<{ programId: string }>;
};

const ProgramLayout = async ({ children, params }: ProgramLayoutProps) => {
  const { programId } = await params;
  const { versionOptions, fullVersions } = startProgramSeed(programId);
  return (
    <Suspense fallback={<p className="p-4 text-gray-400">Loading...</p>}>
      <ProgramSeed programId={programId} versionOptions={versionOptions} fullVersions={fullVersions}>
        {children}
      </ProgramSeed>
    </Suspense>
  );
};

export default ProgramLayout;
