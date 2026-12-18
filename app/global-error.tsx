'use client';

import './globals.css';
import ErrorFallback from './components/ErrorFallback';

// Replaces the crashed root layout, so it must render its own <html>.
const GlobalError = ({ error }: { error: Error & { digest?: string } }) => (
  <html lang="en">
    <body className="antialiased bg-[#11101b] text-gray-100">
      <ErrorFallback error={error} />
    </body>
  </html>
);

export default GlobalError;
