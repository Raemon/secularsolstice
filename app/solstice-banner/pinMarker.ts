import type { SolsticeGlobePoint } from './types';
import { DEFAULT_ALTITUDE_SCALE } from './solsticeSeasonConstants';

const HIGHLIGHTED_EVENT_IDS = ['FjHG3XcrhXkGWTDwf', 'YcKFwMLjCrr9hnerm'];
const PIN_PATH = 'M12 2C8.13 2 5 5.13 5 9c0 3.25 2.5 6.75 7 11.54 4.5-4.79 7-8.29 7-11.54 0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z';

// One definition for the live globe's pins and the poster's, so the two line up exactly.
export const pinMarker = (point: SolsticeGlobePoint) => {
  const highlighted = !!point.eventId && HIGHLIGHTED_EVENT_IDS.includes(point.eventId);
  const size = highlighted ? 45 : 30;
  return {
    color: highlighted ? 'white' : 'rgb(206, 233, 255)',
    filter: point.dimmed ? 'opacity(0.2)' : '',
    html: `<div style="text-align: center;"><svg viewBox="0 0 24 24" style="width:${size}px;margin:0 auto;"><path fill="currentColor" d="${PIN_PATH}"/></svg></div>`,
  };
};

// Height above the surface, in globe radii.
export const pinAltitude = (point: SolsticeGlobePoint, altitudeScale = DEFAULT_ALTITUDE_SCALE) =>
  point.size * altitudeScale * 0.01 + (point.altitudeOffset ?? 0);