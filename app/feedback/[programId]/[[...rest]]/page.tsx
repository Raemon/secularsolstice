import { permanentRedirect } from 'next/navigation';

const LegacyProgramFeedbackPage = async ({params}:{params:Promise<{programId:string}>}) => {
  const { programId } = await params;
  permanentRedirect(`/programs/${encodeURIComponent(programId)}/feedback`);
};

export default LegacyProgramFeedbackPage;
