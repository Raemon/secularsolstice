import { useEffect, useMemo, useState } from 'react';
import { useProgramData } from '../programs/ProgramDataProvider';
import { collectVersionIds } from '../programs/programTree';

// Loads the full content of every song in a program, including its subprograms'.
const useProgramFullVersions = (programId: string | null) => {
  const { programMap, fullVersions, loadFullVersions } = useProgramData();
  const idsKey = programId ? collectVersionIds(programId, programMap).join(',') : '';
  const versionIds = useMemo(() => (idsKey ? idsKey.split(',') : []), [idsKey]);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    loadFullVersions(versionIds).catch((err) => {
      console.error('Failed to load songs:', err);
      setFailedKey(idsKey);
    });
  }, [versionIds, idsKey, loadFullVersions]);

  const isLoaded = versionIds.every((id) => id in fullVersions);
  return { versionIds, isLoaded, failed: !isLoaded && failedKey === idsKey };
};

export default useProgramFullVersions;
