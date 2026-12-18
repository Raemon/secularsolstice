import { notFound } from 'next/navigation';
import { getVersionById, getPreviousVersionsChain, getCurrentVersionOfFile } from '@/lib/songsRepository';
import VersionDetail from '@/app/songs/VersionDetail';

type VersionPageProps = {
  params: Promise<{ songId: string; versionId: string }>;
};

const VersionPage = async ({ params }: VersionPageProps) => {
  const { versionId } = await params;
  // Fetch the version with content (renders inline, no loading flash), its
  // history chain, and which version of its file is current. The list is not
  // re-queried; it lives in the layout.
  const [version, previousVersions, currentVersion] = await Promise.all([
    getVersionById(versionId),
    getPreviousVersionsChain(versionId),
    getCurrentVersionOfFile(versionId),
  ]);
  if (!version) notFound();
  return <VersionDetail version={version} previousVersions={previousVersions} currentVersion={currentVersion} />;
};

export default VersionPage;
