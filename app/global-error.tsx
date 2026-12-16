'use client';

import './globals.css';
import ErrorFallback from './components/ErrorFallback';

// Catches errors in the root layout itself, which app/error.tsx can't; it replaces the layout, so it brings its own <html>.
const GlobalError = ({ error }: { error: Error & { digest?: string } }) => (
  <html lang="en">
    <body className="antialiased bg-[#11101b] text-gray-100">
      <ErrorFallback error={error} />
    </body>
  </html>
);

export default GlobalError;
