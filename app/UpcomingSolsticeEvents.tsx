'use client';
import { useMemo, useState } from 'react';
import { isEventPast, type SolsticeEvent } from './solstice-banner';
import useIsClient from './hooks/useIsClient';

const COLLAPSED_COUNT = 6;

const formatEventDate = (dateStr: string, timeZone?: string) =>
  new Date(dateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone });

const UpcomingSolsticeEvents = ({ events, loading }: { events: SolsticeEvent[]; loading: boolean }) => {
  // Dates are shown in the visitor's time zone, which the server can't know: the server-rendered list holds
  // their place with UTC dates kept invisible until the browser takes over.
  const isClient = useIsClient();
  const [expanded, setExpanded] = useState(false);
  const upcoming = useMemo(() => events
    .filter((event) => event.startTime && !isEventPast(event))
    .sort((a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime()), [events]);

  if (loading) return <div className="text-gray-400 text-sm px-3 sm:px-4">Loading...</div>;
  if (!upcoming.length) return <div className="text-gray-400 text-sm px-3 sm:px-4">No upcoming events</div>;

  const shown = expanded ? upcoming : upcoming.slice(0, COLLAPSED_COUNT);
  const hasMore = upcoming.length > COLLAPSED_COUNT;
  // Without the footer button, pad to match the "View all" row under the other sections.
  return (
    <div className={hasMore ? undefined : 'pb-10'}>
      {shown.map((event) => (
        <a
          key={event._id}
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-baseline bg-black/30 gap-3 px-3 sm:px-4 py-2.5 border-b border-white/10 group"
        >
          <div className="flex-1 min-w-0 text-xl leading-[1.3] font-georgia text-white group-hover:text-gray-300">{event.title}</div>
          <span className={`text-gray-400 text-2xs tabular-nums whitespace-nowrap ${isClient ? '' : 'invisible'}`}>{formatEventDate(event.startTime!, isClient ? undefined : 'UTC')}</span>
        </a>
      ))}
      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-gray-400 hover:text-white px-3 sm:px-4 py-3 text-xs text-right w-full block"
        >
          {expanded ? 'Show fewer' : `Show all ${upcoming.length}`}
        </button>
      )}
    </div>
  );
};

export default UpcomingSolsticeEvents;
