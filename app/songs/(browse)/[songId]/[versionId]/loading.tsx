// Detail-slot skeleton while the version loads; the list stays interactive.
export default function VersionLoading() {
  return (
    <div className="flex-1 h-[100vh] sticky top-0 overflow-y-auto">
      <div className="md:pl-4 w-full lg:p-20 relative xl:max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="h-8 w-48 bg-gray-800 animate-pulse rounded" />
        </div>
        <div className="flex items-end flex-wrap justify-start sm:justify-end gap-4 my-4 border-b border-gray-500 pb-2">
          <div className="lg:mr-auto w-full lg:w-auto">
            <div className="h-5 w-32 bg-gray-800 animate-pulse rounded mb-2" />
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-4 w-full bg-gray-800 animate-pulse rounded" />
          <div className="h-4 w-3/4 bg-gray-800 animate-pulse rounded" />
          <div className="h-4 w-5/6 bg-gray-800 animate-pulse rounded" />
          <div className="h-4 w-2/3 bg-gray-800 animate-pulse rounded" />
        </div>
      </div>
    </div>
  );
}
