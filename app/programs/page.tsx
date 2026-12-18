import { Suspense } from 'react';
import ProgramsList from './ProgramsList';
import PageTitle from '../components/PageTitle';

const ProgramPage = () => {
  return <div className="sm:px-4">
    <PageTitle>Programs</PageTitle>
    <Suspense fallback={<div className="p-8 text-gray-400 text-center">Loading programs...</div>}>
      <ProgramsList />
    </Suspense>
  </div>
};

export default ProgramPage;
