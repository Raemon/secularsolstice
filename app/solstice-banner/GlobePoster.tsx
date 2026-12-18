import type { CSSProperties } from 'react';
import type { PointOfView, SolsticeGlobePoint } from './types';
import { GLOBE_VIEWS, projectToScreen, type GlobeLayout } from './globeView';
import { pinMarkerHtml, pinAltitude } from './pinMarker';
import sidebarPoster from './globe-poster-sidebar.webp';
import heroPoster from './globe-poster-hero.webp';

const POSTERS = { sidebar: sidebarPoster, hero: heroPoster };
const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const pinsBackToFront = (points: SolsticeGlobePoint[], pov: PointOfView) => points
  .flatMap((point) => {
    const position = projectToScreen({ ...point, altitude: pinAltitude(point) }, pov);
    return position ? [{ point, position }] : [];
  })
  .sort((a, b) => b.position.depth - a.position.depth);

// Server-rendered still of the globe, placed exactly where the WebGL globe will draw.
export const GlobePoster = ({ layout, points }: { layout: GlobeLayout; points: SolsticeGlobePoint[] }) => {
  const { pov, radius, activeMedia } = GLOBE_VIEWS[layout];

  return (
    <div data-globe-poster className="absolute left-1/2 top-1/2 pointer-events-none" style={{ '--globe-radius': radius } as CSSProperties}>
      {/* Only the layout on screen downloads its poster. The images reach 1.3 globe radii from the center:
          rerun scripts/renderGlobePosters.mjs after changing that. */}
      <picture>
        <source media={activeMedia} srcSet={POSTERS[layout].src} />
        <img
          src={BLANK_PIXEL}
          alt=""
          fetchPriority="high"
          className="absolute max-w-none -left-[calc(var(--globe-radius)*1.3)] -top-[calc(var(--globe-radius)*1.3)] size-[calc(var(--globe-radius)*2.6)]"
        />
      </picture>
      {pinsBackToFront(points, pov).map(({ point, position }) => (
        <div
          key={point.eventId}
          className="absolute -translate-x-1/2 -translate-y-1/2 left-[calc(var(--globe-radius)*var(--pin-x))] top-[calc(var(--globe-radius)*var(--pin-y))]"
          style={{ '--pin-x': position.x.toFixed(4), '--pin-y': position.y.toFixed(4) } as CSSProperties}
          dangerouslySetInnerHTML={{ __html: pinMarkerHtml(point) }}
        />
      ))}
    </div>
  );
};