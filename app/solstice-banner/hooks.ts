import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createDayNightShaderMaterial } from './shader';
import { CONTRAST_AMOUNT, BRIGHTNESS_BOOST, BRIGHTNESS_ADD, DEFAULT_SUN_POSITION } from './solsticeSeasonConstants';
import { findMeshWithTexture } from './utils';
import { PointOfView } from './types';

// Where react-globe.gl puts its own sky, well inside the camera's far plane.
const SKY_RADIUS = 50000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const useGlobeDayNightMaterial = (): React.MutableRefObject<any> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const globeMaterialRef = useRef<any>(null);
  useEffect(() => {
    globeMaterialRef.current = createDayNightShaderMaterial(CONTRAST_AMOUNT, BRIGHTNESS_BOOST, BRIGHTNESS_ADD);
    return () => {
      if (globeMaterialRef.current && typeof globeMaterialRef.current.dispose === 'function') {
        globeMaterialRef.current.dispose();
      }
    };
  }, []);
  return globeMaterialRef;
};

export const useGlobeReadyEffects = (
  isGlobeReady: boolean,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globeRef: React.MutableRefObject<any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globeMaterialRef: React.MutableRefObject<any>,
  dayImageUrl: string | undefined,
  nightImageUrl: string | undefined,
  luminosityImageUrl: string | undefined,
  skyImageUrl: string | undefined,
  pov: PointOfView,
  onReady?: () => void,
  onTexturesLoaded?: () => void
) => {
  const onReadyRef = useRef(onReady);
  const onTexturesLoadedRef = useRef(onTexturesLoaded);
  useEffect(() => { onReadyRef.current = onReady; }, [onReady]);
  useEffect(() => { onTexturesLoadedRef.current = onTexturesLoaded; }, [onTexturesLoaded]);

  useEffect(() => {
    if (!isGlobeReady || !globeRef.current) return;

    const globeObj = globeRef.current;
    const globeMesh = findMeshWithTexture(globeObj.scene);
    if (globeMesh?.material && globeMaterialRef.current) {
      globeMesh.material = globeMaterialRef.current;
    }

    const loader = new THREE.TextureLoader();
    let loadedCount = 0;
    let disposed = false;
    let sky: THREE.Mesh | undefined;
    const expectedTextures = [dayImageUrl, nightImageUrl, luminosityImageUrl, skyImageUrl].filter(Boolean).length;
    
    const checkAllTexturesLoaded = () => {
      if (loadedCount >= expectedTextures) {
        onTexturesLoadedRef.current?.();
      }
    };
    
    if (expectedTextures === 0) {
      onTexturesLoadedRef.current?.();
    }
    
    const loadTexture = (url: string | undefined, apply: (texture: THREE.Texture) => void) => {
      if (!url || !globeMaterialRef.current) return;
      loader.load(
        url,
        (texture: THREE.Texture) => {
          if (disposed) return;
          texture.colorSpace = THREE.SRGBColorSpace;
          apply(texture);
          loadedCount++;
          checkAllTexturesLoaded();
        },
        undefined,
        (error: unknown) => {
          console.error(`Failed to load texture ${url}:`, error);
          loadedCount++;
          checkAllTexturesLoaded();
        }
      );
    };
    const setUniform = (uniformName: 'dayTexture' | 'nightTexture' | 'luminosityTexture') => (texture: THREE.Texture) => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      if (globeMaterialRef.current) {
        globeMaterialRef.current.uniforms[uniformName].value = texture;
      }
    };
    loadTexture(dayImageUrl, setUniform('dayTexture'));
    loadTexture(nightImageUrl, setUniform('nightTexture'));
    loadTexture(luminosityImageUrl, setUniform('luminosityTexture'));
    // The sky is added here, not through the globe's backgroundImageUrl, so that it counts towards onTexturesLoaded.
    loadTexture(skyImageUrl, (texture) => {
      sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS), new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide }));
      globeObj.scene().add(sky);
    });

    globeRef.current.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: pov.altitude }, 0);
    
    if (globeMaterialRef.current?.uniforms?.sunPosition) {
      globeMaterialRef.current.uniforms.sunPosition.value.set(DEFAULT_SUN_POSITION.lng, DEFAULT_SUN_POSITION.lat);
    }
    
    onReadyRef.current?.();
    return () => {
      disposed = true;
      sky?.removeFromParent();
    };
  }, [isGlobeReady, globeRef, globeMaterialRef, dayImageUrl, nightImageUrl, luminosityImageUrl, skyImageUrl, pov.lat, pov.lng, pov.altitude]);
};

export const useEventListener = <K extends keyof WindowEventMap>(
  eventName: K,
  handler: (event: WindowEventMap[K]) => void,
  element: Window | HTMLElement = typeof window !== 'undefined' ? window : null as unknown as Window
) => {
  const savedHandler = useRef(handler);
  useEffect(() => { savedHandler.current = handler; }, [handler]);
  useEffect(() => {
    if (!element) return;
    const eventListener = (event: WindowEventMap[K]) => savedHandler.current(event);
    element.addEventListener(eventName, eventListener as EventListener);
    return () => element.removeEventListener(eventName, eventListener as EventListener);
  }, [eventName, element]);
};