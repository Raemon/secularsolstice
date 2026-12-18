import type { MouseEventHandler } from 'react';

export type SolsticeEvent = {
  _id: string;
  title?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  url?: string;
  lat?: number;
  lng?: number;
};

export type SolsticeGlobePoint = {
  lat: number;
  lng: number;
  size: number;
  color?: string;
  eventId?: string;
  event?: SolsticeEvent | unknown; // Can be SolsticeEvent or LocationGroup
  altitudeOffset?: number;
  dimmed?: boolean;
};

export type PointOfView = {
  lat: number;
  lng: number;
  altitude: number;
};

export type PointClickCallback = (point: SolsticeGlobePoint, screenCoords: { x: number; y: number }) => void;
export type PointHoverCallback = (point: SolsticeGlobePoint | null, screenCoords: { x: number; y: number } | null) => void;

export type MarkerStyle = 'pins' | 'beams';

export type CanvasSize = { width: number; height: number };

export type SolsticeGlobe3DProps = {
  pointsData: Array<SolsticeGlobePoint>;
  defaultPointOfView: PointOfView;
  canvasSize: CanvasSize;
  onPointClick?: PointClickCallback;
  onPointHover?: PointHoverCallback;
  onFadedIn?: () => void;
  onClick?: MouseEventHandler<HTMLDivElement>;
  markerStyle?: MarkerStyle;
  lockTilt?: boolean;
}