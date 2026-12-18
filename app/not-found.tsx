'use client';

import Link from 'next/link';
import PageTitle from './components/PageTitle';
import { secondaryButtonClass } from './components/toolbarButtonClass';

const NotFoundPage = () => {
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center gap-4 text-gray-200 p-8 text-center">
      <PageTitle>Page not found</PageTitle>
      <p className="max-w-md text-gray-400">
        The page you are looking for doesn&apos;t exist or may have been moved. Check the URL and try again.
      </p>
      <Link
        href="/"
        className={secondaryButtonClass}
      >
        Back to home
      </Link>
    </div>
  );
};

export default NotFoundPage;

