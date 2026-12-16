'use client';

import ErrorFallback from './components/ErrorFallback';

// Catches errors below the root layout, so the header and navigation stay usable.
const PageError = ({ error }: { error: Error & { digest?: string } }) => <ErrorFallback error={error} />;

export default PageError;
