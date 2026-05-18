import SongOnlyDetail from '@/app/songs/SongOnlyDetail';

type SongPageProps = {
  params: Promise<{ songId: string }>;
};

const SongPage = async ({ params }: SongPageProps) => {
  const { songId } = await params;
  return <SongOnlyDetail songId={songId} />;
};

export default SongPage;
