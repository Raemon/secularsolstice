import { useEffect, useState } from 'react';
import type { SolsticeEvent, SolsticeGlobePoint } from './types';

// Nov 1 – Dec 31: the homepage features upcoming Solstice events.
export const isSolsticeSeason = (now = new Date()) => now.getMonth() >= 10;

export const isEventPast = (event: SolsticeEvent, now = Date.now()) => {
  const end = event.endTime ?? event.startTime;
  return !!end && new Date(end).getTime() < now;
};

type RawSolsticeEvent = SolsticeEvent & { pageUrl?: string };

const toSolsticeEvent = (event: RawSolsticeEvent): SolsticeEvent => ({
  _id: event._id,
  title: event.title,
  startTime: event.startTime,
  endTime: event.endTime,
  location: event.googleLocation?.formatted_address || event.location,
  url: event.pageUrl || `https://www.lesswrong.com/events/${event._id}`,
  lat: event.googleLocation?.geometry?.location?.lat,
  lng: event.googleLocation?.geometry?.location?.lng,
  googleLocation: event.googleLocation,
});

// Shared across components so the globe and the events list make one request.
let eventsPromise: Promise<SolsticeEvent[]> | null = null;
const fetchSolsticeEvents = () => {
  eventsPromise ??= fetch('/api/solstice-events')
    .then((response) => {
      if (!response.ok) throw new Error('Failed to fetch events');
      return response.json();
    })
    .then((data) => (data.events || []).map(toSolsticeEvent))
    .catch((error) => {
      console.error('Error fetching solstice events:', error);
      eventsPromise = null;
      return [];
    });
  return eventsPromise;
};

export const useSolsticeEvents = (enabled = true) => {
  const [events, setEvents] = useState<SolsticeEvent[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchSolsticeEvents().then((result) => {
      if (!cancelled) setEvents(result);
    });
    return () => { cancelled = true; };
  }, [enabled]);
  return { events: events ?? [], loading: enabled && events === null };
};

// Points this close render as overlapping pins at the globe's default zoom.
const OVERLAP_THRESHOLD_DEGREES = 0.5;
const SPREAD_RADIUS_DEGREES = 1.2;
const SPREAD_ALTITUDE_STEP = 0.02;

const clusterNearbyPoints = (points: SolsticeGlobePoint[]): number[][] => {
  const clusters: number[][] = [];
  points.forEach((point, index) => {
    const cluster = clusters.find((c) => {
      const anchor = points[c[0]];
      return Math.abs(anchor.lat - point.lat) < OVERLAP_THRESHOLD_DEGREES
        && Math.abs(anchor.lng - point.lng) < OVERLAP_THRESHOLD_DEGREES;
    });
    if (cluster) cluster.push(index);
    else clusters.push([index]);
  });
  return clusters;
};

// Markers at (nearly) the same spot are fanned out in a small ring around the first one's
// position, at staggered altitudes, so rotating the globe parallaxes them apart.
export const spreadOverlappingPoints = <T extends SolsticeGlobePoint>(points: T[]): T[] => {
  const spread = [...points];
  for (const indices of clusterNearbyPoints(points)) {
    if (indices.length < 2) continue;
    const anchor = points[indices[0]];
    const lngScale = Math.max(Math.cos(anchor.lat * Math.PI / 180), 0.2);
    indices.forEach((pointIndex, i) => {
      const angle = (2 * Math.PI * i) / indices.length;
      spread[pointIndex] = {
        ...points[pointIndex],
        lat: anchor.lat + SPREAD_RADIUS_DEGREES * Math.sin(angle),
        lng: anchor.lng + SPREAD_RADIUS_DEGREES * Math.cos(angle) / lngScale,
        altitudeOffset: Math.min(i, 4) * SPREAD_ALTITUDE_STEP,
      };
    });
  }
  return spread;
};
