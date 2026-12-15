import { useEffect, useState } from 'react';
import type { SolsticeEvent, SolsticeGlobePoint } from './types';
import { fetchJson } from '../../lib/fetchJson';

// Nov 1 – Dec 31: the homepage features upcoming Solstice events.
export const isSolsticeSeason = (now = new Date()) => now.getMonth() >= 10;

export const isEventPast = (event: SolsticeEvent, now = Date.now()) => {
  const end = event.endTime ?? event.startTime;
  return !!end && new Date(end).getTime() < now;
};

const NO_EVENTS: SolsticeEvent[] = [];

// The events normally arrive with the page; they are fetched here only when the server didn't have them in time.
export const useSolsticeEvents = (initialEvents: SolsticeEvent[] | null) => {
  const [events, setEvents] = useState(initialEvents);
  useEffect(() => {
    if (initialEvents) return;
    let cancelled = false;
    fetchJson<{ events?: SolsticeEvent[] }>('/api/solstice-events')
      .then((data) => data.events ?? [])
      .catch((error) => {
        console.error('Error fetching solstice events:', error);
        return [];
      })
      .then((result) => {
        if (!cancelled) setEvents(result);
      });
    return () => { cancelled = true; };
  }, [initialEvents]);
  return { events: events ?? NO_EVENTS, loading: events === null };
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
