'use client';

import { useEffect, useState } from 'react';
import { secondaryButtonClass } from './toolbarButtonClass';

const RELOADED_AT_KEY = 'chunkErrorReloadedAt';

// The browser couldn't fetch part of the app's code: a flaky connection, or a deploy replaced the file.
const isChunkLoadError = (error: Error) =>
  error.name === 'ChunkLoadError' ||
  /Failed to load chunk|Loading chunk .* failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(error.message);

// One reload fixes a chunk error; the timestamp keeps a chunk that is really gone from reloading forever.
const reloadOnceForChunkError = (error: Error) => {
  if (!isChunkLoadError(error)) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0) < 60_000) return false;
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
  } catch {
    return false; // No storage (e.g. a sandboxed iframe) means no loop guard, so don't reload.
  }
  window.location.reload();
  return true;
};

// What an error boundary shows in place of a blank "Application error" page.
const ErrorFallback = ({ error }: { error: Error }) => {
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    console.error(error);
    setReloading(reloadOnceForChunkError(error));
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center text-gray-200">
      <p className="max-w-md text-gray-400">
        {reloading ? 'Reloading…' : 'Something went wrong loading this page.'}
      </p>
      {!reloading && (
        <button type="button" className={secondaryButtonClass} onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
    </div>
  );
};

export default ErrorFallback;
