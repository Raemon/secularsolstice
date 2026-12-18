import Link from 'next/link';

export default function VersionNotFound() {
  return (
    <div>
      <div className="max-w-[680px] mx-auto px-4 sm:px-8">
        <h2 className="font-georgia text-3xl mb-4">Version not found</h2>
        <p className="text-gray-400 mb-6">
          This version may have been deleted or the link is out of date.
        </p>
        <Link href="/songs" className="text-link hover:underline">
          ← Back to all songs
        </Link>
      </div>
    </div>
  );
}
