import AdminFeedbackPage from '@/app/feedback/admin/AdminFeedbackPage';

const ProgramAdminFeedbackPage = async ({params}:{params:Promise<{programId:string}>}) => {
  const { programId } = await params;
  return <AdminFeedbackPage programId={programId} />;
};

export default ProgramAdminFeedbackPage;
