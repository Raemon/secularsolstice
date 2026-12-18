import { SolsticeGlobePoint } from './types';

export type GlobeMarkerData = SolsticeGlobePoint & { _index: number; programCount?: number };

export const mapPointsToMarkers = (pointsData: Array<SolsticeGlobePoint>): GlobeMarkerData[] =>
  pointsData.map((point, index) => ({ ...point, _index: index }));
