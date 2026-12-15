import { use, useEffect, useMemo, useState } from 'react';
import { useProgramData } from '../programs/ProgramDataProvider';
import { useSeededFullVersions } from '../programs/ProgramSeed';
import { collectVersionIds } from '../programs/programTree';

// Loads the full content of every song in a program, including its subprograms'.
// waitForServer: views that show song content render it on the first paint instead of "Loading".
const useProgramFullVersions = (programId: string | null, { waitForServer = false } = {}) => {
  const { programMap, fullVersions: cache, loadFullVersions } = useProgramData();
  const seed = useSeededFullVersions(programId);
  const idsKey = programId ? collectVersionIds(programId, programMap).join(',') : '';
  const versionIds = useMemo(() => (idsKey ? idsKey.split(',') : []), [idsKey]);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    loadFullVersions(versionIds, seed).catch((err) => {
      console.error('Failed to load songs:', err);
      setFailedKey(idsKey);
    });
  }, [versionIds, idsKey, seed, loadFullVersions]);

  const isCached = versionIds.every((id) => id in cache);
  const seeded = waitForServer && !isCached && seed ? use(seed) : null;
  const fullVersions = useMemo(() => (seeded ? { ...seeded, ...cache } : cache), [seeded, cache]);
  const isLoaded = versionIds.every((id) => id in fullVersions);
  return { versionIds, fullVersions, isLoaded, failed: !isLoaded && failedKey === idsKey };
};

export default useProgramFullVersions;
