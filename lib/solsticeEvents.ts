import { unstable_cache } from 'next/cache';
import type { SolsticeEvent } from '@/app/solstice-banner/types';

type LessWrongEvent = {
  _id: string;
  title?: string;
  startTime?: string;
  endTime?: string;
  googleLocation?: {
    geometry?: { location?: { lat: number; lng: number } };
    formatted_address?: string;
  };
  location?: string;
  pageUrl?: string;
};

const EVENT_FIELDS = '_id title startTime endTime googleLocation location pageUrl';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// Throws on failure so the cache keeps serving the last good list instead of storing an empty one.
const fetchSolsticeEventsFromLessWrong = async (): Promise<SolsticeEvent[]> => {
  const query = `
    query GetSolsticeEvents {
      pastEvents: posts(input: { terms: { view: "pastEvents", limit: 200 } }) { results { ${EVENT_FIELDS} } }
      upcomingEvents: posts(input: { terms: { view: "events", limit: 100 } }) { results { ${EVENT_FIELDS} } }
    }
  `;
  const response = await fetch('https://www.lesswrong.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`LessWrong events request failed with ${response.status}`);
  const { data } = await response.json();
  if (!data?.pastEvents || !data?.upcomingEvents) throw new Error('LessWrong events response had no data');
  const allEvents: LessWrongEvent[] = [...data.pastEvents.results, ...data.upcomingEvents.results];
  const now = Date.now();
  // Solstice events with a physical location, from the past year or still upcoming.
  return allEvents.flatMap((event) => {
    const coords = event.googleLocation?.geometry?.location;
    const startTime = event.startTime ? new Date(event.startTime).getTime() : 0;
    if (!event.title?.toLowerCase().includes('solstice') || coords?.lat === undefined) return [];
    if (Math.abs(startTime - now) > ONE_YEAR_MS) return [];
    return [{
      _id: event._id,
      title: event.title,
      startTime: event.startTime,
      endTime: event.endTime,
      location: event.googleLocation?.formatted_address || event.location,
      url: event.pageUrl || `https://www.lesswrong.com/events/${event._id}`,
      lat: coords.lat,
      lng: coords.lng,
    }];
  });
};

// Stale-while-revalidate: once the list has been fetched, callers get the cached copy immediately and a copy
// older than an hour is refreshed in the background, so pages never wait on LessWrong.
export const getSolsticeEvents = unstable_cache(fetchSolsticeEventsFromLessWrong, ['solstice-events'], { revalidate: 3600 });