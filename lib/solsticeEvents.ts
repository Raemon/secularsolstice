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
const SOLSTICE_EVENTS_QUERY = `
  query GetSolsticeEvents {
    pastEvents: posts(input: { terms: { view: "pastEvents", limit: 200 } }) { results { ${EVENT_FIELDS} } }
    upcomingEvents: posts(input: { terms: { view: "events", limit: 100 } }) { results { ${EVENT_FIELDS} } }
  }
`;
const LESSWRONG_TIMEOUT_MS = 15000;
const REFRESH_AFTER_SECONDS = 3600;
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const requestLessWrongEvents = async (): Promise<LessWrongEvent[]> => {
  const response = await fetch('https://www.lesswrong.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: SOLSTICE_EVENTS_QUERY }),
    cache: 'no-store',
    signal: AbortSignal.timeout(LESSWRONG_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`LessWrong events request failed with ${response.status}`);
  const { data } = await response.json();
  if (!data?.pastEvents || !data?.upcomingEvents) throw new Error('LessWrong events response had no data');
  return [...data.pastEvents.results, ...data.upcomingEvents.results];
};

// An event that is under way is in both of LessWrong's lists.
const withoutRepeats = (events: LessWrongEvent[]) => [...new Map(events.map((event) => [event._id, event])).values()];

const isSolstice = (event: LessWrongEvent) => !!event.title?.toLowerCase().includes('solstice');

const hasCoordinates = (event: LessWrongEvent) => event.googleLocation?.geometry?.location?.lat !== undefined;

const startsWithinAYear = (event: LessWrongEvent) =>
  !!event.startTime && Math.abs(new Date(event.startTime).getTime() - Date.now()) <= ONE_YEAR_MS;

const toSolsticeEvent = (event: LessWrongEvent): SolsticeEvent => ({
  _id: event._id,
  title: event.title,
  startTime: event.startTime,
  endTime: event.endTime,
  location: event.googleLocation?.formatted_address || event.location,
  url: event.pageUrl || `https://www.lesswrong.com/events/${event._id}`,
  lat: event.googleLocation?.geometry?.location?.lat,
  lng: event.googleLocation?.geometry?.location?.lng,
});

// Throws on failure so the cache keeps the last good list rather than an empty one.
const fetchSolsticeEvents = async () => withoutRepeats(await requestLessWrongEvents())
  .filter(isSolstice)
  .filter(hasCoordinates)
  .filter(startsWithinAYear)
  .map(toSolsticeEvent);

// Stale-while-revalidate, hourly: only a cold cache waits on LessWrong.
export const getSolsticeEvents = unstable_cache(fetchSolsticeEvents, ['solstice-events'], { revalidate: REFRESH_AFTER_SECONDS });