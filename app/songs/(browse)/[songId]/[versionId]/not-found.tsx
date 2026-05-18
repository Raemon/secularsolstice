import Link from 'next/link';

// Rendered in the detail slot so the list stays visible (no full-page 404).
export default function VersionNotFound() {
  return (
    <div className="flex-1 h-[100vh] sticky top-0 overflow-y-auto">
      <div className="md:pl-4 w-full lg:p-20 relative xl:max-w-4xl mx-auto">
        <h2 className="font-georgia text-3xl mb-4">Version not found</h2>
        <p className="text-gray-400 mb-6">
          This version may have been deleted or the link is out of date.
        </p>
        <Link href="/songs" className="text-blue-400 underline">
          ← Back to all songs
        </Link>
      </div>
    </div>
  );
}
