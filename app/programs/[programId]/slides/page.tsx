'use client';

import { use } from 'react';
import ProgramSlides from './ProgramSlides';

type ProgramSlidesPageProps = {
  params: Promise<{
    programId: string;
  }>;
};

const ProgramSlidesPage = ({ params }: ProgramSlidesPageProps) => {
  const { programId } = use(params);
  return <ProgramSlides programId={programId} />;
};

export default ProgramSlidesPage;
