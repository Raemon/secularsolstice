import { SolsticeGlobePoint } from './types';
import * as THREE from 'three';

type MaterialWithMap = THREE.Material & { map: THREE.Texture };

const hasMapProperty = (mat: THREE.Material): mat is MaterialWithMap => {
  return 'map' in mat && mat.map !== null && mat.map !== undefined;
};

export const findMeshWithTexture = (obj: THREE.Object3D | null | undefined): THREE.Mesh | null => {
  if (!obj) return null;
  
  if (obj instanceof THREE.Mesh) {
    const material = obj.material;
    if (material) {
      const materials = Array.isArray(material) ? material : [material];
      for (const mat of materials) {
        if (hasMapProperty(mat)) {
          return obj;
        }
      }
    }
  }
  
  if (obj.children && Array.isArray(obj.children)) {
    for (const child of obj.children) {
      const found = findMeshWithTexture(child);
      if (found) return found;
    }
  }
  return null;
};

type GlobeMarkerData = {
  lat: number;
  lng: number;
  size: number;
  color?: string;
  eventId?: string;
  event?: SolsticeGlobePoint['event'];
  altitudeOffset?: number;
  dimmed?: boolean;
  _index: number;
};

export const mapPointsToMarkers = (pointsData: Array<SolsticeGlobePoint>): GlobeMarkerData[] => pointsData.map((point, index) => ({
  lat: point.lat,
  lng: point.lng,
  size: point.size,
  color: point.color,
  eventId: point.eventId,
  event: point.event,
  altitudeOffset: point.altitudeOffset,
  dimmed: point.dimmed,
  _index: index,
}));