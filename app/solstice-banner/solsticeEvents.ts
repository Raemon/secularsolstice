'use client';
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
  const [events, setEvents] = useState<SolsticeEvent[]>([]);
  const [loading, setLoading] = useState(enabled);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchSolsticeEvents().then((result) => {
      if (cancelled) return;
      setEvents(result);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [enabled]);
  return { events, loading };
};

const OVERLAP_PRECISION_DEGREES = 0.01;
const SPREAD_RADIUS_DEGREES = 0.6;
const SPREAD_ALTITUDE_STEP = 0.008;

// Markers at the same spot are fanned out in a small ring at staggered altitudes,
// so rotating the globe parallaxes them apart instead of leaving one hidden.
export const spreadOverlappingPoints = <T extends SolsticeGlobePoint>(points: T[]): T[] => {
  const groups = new Map<string, number[]>();
  points.forEach((point, index) => {
    const key = `${Math.round(point.lat / OVERLAP_PRECISION_DEGREES)},${Math.round(point.lng / OVERLAP_PRECISION_DEGREES)}`;
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  const spread = [...points];
  for (const indices of groups.values()) {
    if (indices.length < 2) continue;
    indices.forEach((pointIndex, i) => {
      const point = points[pointIndex];
      const angle = (2 * Math.PI * i) / indices.length;
      const lngScale = Math.max(Math.cos(point.lat * Math.PI / 180), 0.2);
      spread[pointIndex] = {
        ...point,
        lat: point.lat + SPREAD_RADIUS_DEGREES * Math.sin(angle),
        lng: point.lng + SPREAD_RADIUS_DEGREES * Math.cos(angle) / lngScale,
        altitudeOffset: i * SPREAD_ALTITUDE_STEP,
      };
    });
  }
  return spread;
};
