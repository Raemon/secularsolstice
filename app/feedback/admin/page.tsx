import { permanentRedirect, redirect } from 'next/navigation';

const LegacyAdminFeedbackPage = async ({searchParams}:{searchParams:Promise<{programId?:string}>}) => {
  const { programId } = await searchParams;
  if (!programId) redirect('/feedback');
  permanentRedirect(`/programs/${encodeURIComponent(programId)}/feedback/admin`);
};

export default LegacyAdminFeedbackPage;
