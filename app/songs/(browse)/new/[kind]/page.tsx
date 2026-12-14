import { notFound } from 'next/navigation';
import NewSongPage, { type NewSongKind } from '@/app/songs/NewSongPage';

const isNewSongKind = (kind: string): kind is NewSongKind => kind === 'song' || kind === 'speech';

const NewSongRoute = async ({ params }: { params: Promise<{ kind: string }> }) => {
  const { kind } = await params;
  if (!isNewSongKind(kind)) notFound();
  return <NewSongPage kind={kind} />;
};

export default NewSongRoute;
