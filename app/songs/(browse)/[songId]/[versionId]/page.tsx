import { notFound } from 'next/navigation';
import { getVersionById, getPreviousVersionsChain } from '@/lib/songsRepository';
import VersionDetail from '@/app/songs/VersionDetail';

type VersionPageProps = {
  params: Promise<{ songId: string; versionId: string }>;
};

const VersionPage = async ({ params }: VersionPageProps) => {
  const { versionId } = await params;
  // Fetch the version with content (renders inline, no loading flash) plus
  // its history chain. The list is not re-queried; it lives in the layout.
  const [version, previousVersions] = await Promise.all([
    getVersionById(versionId),
    getPreviousVersionsChain(versionId),
  ]);
  if (!version) notFound();
  return <VersionDetail version={version} previousVersions={previousVersions} />;
};

export default VersionPage;
