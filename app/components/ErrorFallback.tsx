'use client';

import { useEffect, useState } from 'react';
import PageTitle from './PageTitle';
import { secondaryButtonClass } from './toolbarButtonClass';

const RELOADED_AT_KEY = 'chunkErrorReloadedAt';
const RELOAD_LOOP_WINDOW_MS = 60_000;

// The browser couldn't fetch part of the app's code: a flaky connection, or a deploy replaced it.
const isChunkLoadError = (error: Error) =>
  error.name === 'ChunkLoadError' ||
  /Failed to load chunk|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(error.message);

// False without storage (e.g. a sandboxed iframe): no loop guard means no auto-reload.
const claimAutoReload = () => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0) < RELOAD_LOOP_WINDOW_MS) return false;
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
};

const reloadOnceForChunkError = (error: Error) => {
  if (!isChunkLoadError(error) || !claimAutoReload()) return false;
  window.location.reload();
  return true;
};

const ErrorFallback = ({ error }: { error: Error }) => {
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    setReloading(reloadOnceForChunkError(error));
  }, [error]);

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center gap-4 p-8 text-center text-gray-200">
      <PageTitle>{reloading ? 'Reloading…' : 'Something went wrong'}</PageTitle>
      {!reloading && (
        <button type="button" className={secondaryButtonClass} onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
    </div>
  );
};

export default ErrorFallback;
