import { Suspense } from 'react';
import { listPrograms } from '@/lib/programsRepository';
import ProgramsList from './ProgramsList';
import PageTitle from '../components/PageTitle';

// Render per request so newly created programs appear without a redeploy.
export const dynamic = 'force-dynamic';

const ProgramPage = async () => {
  const programs = await listPrograms();
  return <div className="sm:px-4">
    <PageTitle>Programs</PageTitle>
    <Suspense fallback={<div className="p-8 text-gray-400 text-center">Loading programs...</div>}>
      <ProgramsList initialPrograms={programs} />
    </Suspense>
  </div>
};

export default ProgramPage;
