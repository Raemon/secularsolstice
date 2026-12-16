'use client';

import { ReactNode, useEffect, useState } from 'react';
import PageTitle from './PageTitle';
import { formatTimeAgo } from '@/lib/formatUtils';

export interface SongActivityItem {
  id: string;
  version_id: string;
  created_at: string;
  version_label: string;
  song_id: string;
  song_title: string;
}

/** Admin-style list of song-version activity (votes, comments): fetches `endpoint`, renders one card per item. */
const SongActivityFeed = <T extends SongActivityItem>({ endpoint, noun, title, renderBody }: {
  endpoint: string;
  /** Plural, lowercase: used in loading/empty/error messages. */
  noun: string;
  title: string;
  renderBody: (item: T) => ReactNode;
}) => {
  const [items, setItems] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const response = await fetch(endpoint);
        if (!response.ok) throw new Error(`Failed to fetch ${noun}`);
        setItems(await response.json());
      } catch (err) {
        console.error(`Error fetching ${noun}:`, err);
        setError(`Failed to load ${noun}`);
      } finally {
        setIsLoading(false);
      }
    };
    fetchItems();
  }, [endpoint, noun]);

  if (isLoading) return <div className="p-8 text-gray-400">Loading {noun}...</div>;
  if (error) return <div className="p-8 text-red-400">{error}</div>;
  if (items.length === 0) return <div className="p-8 text-gray-400">No {noun} yet</div>;

  return (
    <div className="px-8 pb-8 max-w-4xl mx-auto">
      <PageTitle>{title}</PageTitle>
      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.id} className="border border-gray-700 p-4 bg-gray-900">
            <div className="flex justify-between items-start mb-2">
              <div className="flex-1">
                <a href={`/songs/${item.song_id}/${item.version_id}`} className="text-link hover:underline font-medium">
                  {item.song_title}
                </a>
                <span className="text-gray-400 text-sm ml-2">({item.version_label})</span>
              </div>
              <div className="text-2xs text-gray-400">{formatTimeAgo(item.created_at)}</div>
            </div>
            {renderBody(item)}
          </div>
        ))}
      </div>
    </div>
  );
};

export default SongActivityFeed;
