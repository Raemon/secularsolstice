import type { PointOfView } from './types';

export type GlobeLayout = 'sidebar' | 'hero';

type Vector = [number, number, number];

export const DEGREES = Math.PI / 180;
const VERTICAL_FOV_DEGREES = 50; // three.js's default, which react-globe.gl keeps
const FOCAL_LENGTH = 0.5 / Math.tan(VERTICAL_FOV_DEGREES / 2 * DEGREES);

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Same axes as three-globe, in globe radii.
const toCartesian = (lat: number, lng: number, altitude = 0): Vector => {
  const phi = (90 - lat) * DEGREES;
  const theta = (90 - lng) * DEGREES;
  const r = 1 + altitude;
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
};

const globeRadiusOverCanvasHeight = (altitude: number) => FOCAL_LENGTH / Math.sqrt((1 + altitude) ** 2 - 1);

// In units of the globe's on-screen radius, from its center; null where three-globe hides a point behind the globe.
export const projectToScreen = (point: { lat: number; lng: number; altitude?: number }, pov: PointOfView) => {
  const cameraDistance = 1 + pov.altitude;
  const horizonDistance = Math.sqrt(cameraDistance ** 2 - 1);
  const position = toCartesian(point.lat, point.lng, point.altitude);

  const right = dot(position, toCartesian(0, pov.lng + 90));
  const up = dot(position, toCartesian(pov.lat + 90, pov.lng));
  const depth = cameraDistance - dot(position, toCartesian(pov.lat, pov.lng));

  const distanceFromCamera = Math.hypot(right, up, depth);
  if (distanceFromCamera >= horizonDistance && depth / distanceFromCamera > horizonDistance / cameraDistance) return null;

  const scale = horizonDistance / depth;
  return { x: right * scale, y: -up * scale, depth };
};

const SIDEBAR_ALTITUDE = 2.2;
const HERO_MIN_ALTITUDE = 3.4;
const HERO_ALTITUDE_PER_HEIGHT_OVER_WIDTH = 2.4;

// On tall screens the hero globe backs away to stay about as wide as the screen.
export const heroAltitude = (heightOverWidth: number) =>
  Math.max(HERO_MIN_ALTITUDE, HERO_ALTITUDE_PER_HEIGHT_OVER_WIDTH * heightOverWidth - 1);

const tallestHeroAtMinAltitude = (HERO_MIN_ALTITUDE + 1) / HERO_ALTITUDE_PER_HEIGHT_OVER_WIDTH;

const cssNumber = (fraction: number) => (100 * fraction).toFixed(3);

const sidebarRadius = `${cssNumber(globeRadiusOverCanvasHeight(SIDEBAR_ALTITUDE))}vh`;
const heroRadiusByHeight = `${cssNumber(globeRadiusOverCanvasHeight(HERO_MIN_ALTITUDE))}svh`;
const heroRadiusByWidth = `${cssNumber(tallestHeroAtMinAltitude * globeRadiusOverCanvasHeight(HERO_MIN_ALTITUDE))}vw`;

// The globe's radius in CSS units, for the poster: the canvas is one viewport tall and everything in it scales with that.
// The hero poster is drawn from the minimum altitude, which is what phone browsers with their toolbars showing get.
// activeMedia must match the banner's lg:hidden / min-[1100px]:block in GlobeBanner.
export const GLOBE_VIEWS: Record<GlobeLayout, { pov: PointOfView; radius: string; activeMedia: string }> = {
  sidebar: {
    pov: { lat: 20, lng: -70, altitude: SIDEBAR_ALTITUDE },
    radius: sidebarRadius,
    activeMedia: '(min-width: 1100px)',
  },
  hero: {
    pov: { lat: 30, lng: -85, altitude: HERO_MIN_ALTITUDE },
    radius: `min(${heroRadiusByHeight}, ${heroRadiusByWidth})`,
    activeMedia: 'not all and (min-width: 1024px)',
  },
};