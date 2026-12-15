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

export type GlobeMarkerData = SolsticeGlobePoint & { _index: number; programCount?: number };

export const mapPointsToMarkers = (pointsData: Array<SolsticeGlobePoint>): GlobeMarkerData[] =>
  pointsData.map((point, index) => ({ ...point, _index: index }));
