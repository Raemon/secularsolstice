import type { PointOfView } from './types';

export type GlobeLayout = 'sidebar' | 'hero';

type Vector = [number, number, number];

const DEGREES = Math.PI / 180;
// react-globe.gl keeps three.js's default 50° vertical field of view, so everything on screen scales with the canvas height.
const FOCAL_LENGTH = 0.5 / Math.tan(25 * DEGREES);

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Same axes as three-globe, in globe radii.
const toCartesian = (lat: number, lng: number, altitude = 0): Vector => {
  const phi = (90 - lat) * DEGREES;
  const theta = (90 - lng) * DEGREES;
  const r = 1 + altitude;
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
};

// The globe's radius on screen as a fraction of the canvas height, seen from `altitude` globe radii up.
const screenRadius = (altitude: number) => FOCAL_LENGTH / Math.sqrt((1 + altitude) ** 2 - 1);

// Where a point above the globe lands on screen, in globe radii right of and below the globe's centre,
// or null where three-globe would hide it behind the globe.
export const projectOntoGlobe = (point: { lat: number; lng: number; altitude?: number }, pov: PointOfView) => {
  const cameraDistance = 1 + pov.altitude;
  const towardsCamera = toCartesian(pov.lat, pov.lng);
  const right = cross([0, 1, 0], towardsCamera);
  const rightLength = Math.hypot(...right);
  const up = cross(towardsCamera, right);
  const position = toCartesian(point.lat, point.lng, point.altitude);
  const depth = cameraDistance - dot(position, towardsCamera);
  const horizonDistance = Math.sqrt(cameraDistance ** 2 - 1);
  const distance = Math.sqrt(cameraDistance ** 2 + dot(position, position) - 2 * cameraDistance * dot(position, towardsCamera));
  if (distance >= horizonDistance) {
    const angleFromCentre = Math.acos((cameraDistance ** 2 + distance ** 2 - dot(position, position)) / (2 * cameraDistance * distance));
    if (angleFromCentre < Math.acos(horizonDistance / cameraDistance)) return null;
  }
  const scale = horizonDistance / depth;
  return { x: dot(position, right) / rightLength * scale, y: -dot(position, up) / rightLength * scale, depth };
};

const HERO_MIN_ALTITUDE = 3.4;
// On portrait screens the hero globe backs away to stay about as wide as the screen.
export const heroAltitude = (heightOverWidth: number) => Math.max(HERO_MIN_ALTITUDE, 2.4 * heightOverWidth - 1);

// The poster stands in for every phone, so it is drawn for a typical one; other shapes differ by a pixel or two.
const TYPICAL_PHONE_HEIGHT_OVER_WIDTH = 2.16;
const SIDEBAR_ALTITUDE = 2.2;

const percent = (fraction: number) => (100 * fraction).toFixed(3);

// How each layout frames the globe before the viewport is known: the canvas is as tall as the viewport, centred in the
// banner, so the globe's centre and radius can be written in CSS units for the server-rendered poster.
export const GLOBE_VIEWS: Record<GlobeLayout, { pov: PointOfView; radius: string; centreTop: string; activeMedia: string }> = {
  sidebar: {
    pov: { lat: 20, lng: -70, altitude: SIDEBAR_ALTITUDE },
    radius: `${percent(screenRadius(SIDEBAR_ALTITUDE))}vh`,
    centreTop: '50vh',
    activeMedia: '(min-width: 1100px)',
  },
  hero: {
    pov: { lat: 30, lng: -85, altitude: heroAltitude(TYPICAL_PHONE_HEIGHT_OVER_WIDTH) },
    radius: `min(${percent(screenRadius(HERO_MIN_ALTITUDE))}svh, ${percent(TYPICAL_PHONE_HEIGHT_OVER_WIDTH * screenRadius(heroAltitude(TYPICAL_PHONE_HEIGHT_OVER_WIDTH)))}vw)`,
    centreTop: '50svh',
    activeMedia: 'not all and (min-width: 1024px)',
  },
};