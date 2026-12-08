import ProgramBrowser from '../../programBrowser/ProgramBrowser';

type ProgramEditPageProps = {
  params: Promise<{
    programId: string;
  }>;
};

const ProgramEditPage = async ({ params }: ProgramEditPageProps) => {
  const { programId } = await params;
  return <ProgramBrowser initialProgramId={programId} initialEditMode />;
};

export default ProgramEditPage;
