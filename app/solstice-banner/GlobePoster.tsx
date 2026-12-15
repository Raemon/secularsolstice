import type { CSSProperties } from 'react';
import type { SolsticeGlobePoint } from './types';
import { GLOBE_VIEWS, projectOntoGlobe, type GlobeLayout } from './globeView';
import { pinMarker, pinAltitude } from './pinMarker';

// The poster images are square, centred on the globe, and this many globe radii from centre to edge.
// Regenerate them with scripts/renderGlobePosters.mjs.
const POSTER_EXTENT = 1.3;
const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const offset = (radii: number) => `calc(var(--globe-radius) * ${radii.toFixed(4)})`;

// A still image of the globe with its pins, placed exactly where the WebGL globe will draw itself. It is part of the
// server-rendered page, so the globe is on screen at first paint; the live globe then fades in on top of it.
export const GlobePoster = ({ layout, points }: { layout: GlobeLayout; points: SolsticeGlobePoint[] }) => {
  const { pov, radius, centreTop, activeMedia } = GLOBE_VIEWS[layout];
  const pins = points
    .flatMap((point) => {
      const position = projectOntoGlobe({ ...point, altitude: pinAltitude(point) }, pov);
      return position ? [{ point, position }] : [];
    })
    .sort((a, b) => b.position.depth - a.position.depth);
  return (
    <div
      data-globe-poster
      className="absolute left-1/2 pointer-events-none"
      style={{ top: centreTop, '--globe-radius': radius } as CSSProperties}
    >
      <picture>
        <source media={activeMedia} srcSet={`/globe-poster-${layout}.webp`} />
        <img
          src={EMPTY_IMAGE}
          alt=""
          fetchPriority="high"
          className="absolute max-w-none"
          style={{ left: offset(-POSTER_EXTENT), top: offset(-POSTER_EXTENT), width: offset(2 * POSTER_EXTENT), height: offset(2 * POSTER_EXTENT) }}
        />
      </picture>
      {pins.map(({ point, position }) => {
        const { color, filter, html } = pinMarker(point);
        return (
          <div
            key={point.eventId}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: offset(position.x), top: offset(position.y), color, filter }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
};