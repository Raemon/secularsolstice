import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createDayNightShaderMaterial } from './shader';
import { CONTRAST_AMOUNT, BRIGHTNESS_BOOST, BRIGHTNESS_ADD, DEFAULT_SUN_POSITION, DEFAULT_DAY_IMAGE_URL, DEFAULT_NIGHT_IMAGE_URL, DEFAULT_LUMINOSITY_IMAGE_URL, DEFAULT_NIGHT_SKY_IMAGE_URL } from './solsticeSeasonConstants';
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

const loadTexture = async (url: string) => {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

const skySphere = (texture: THREE.Texture) =>
  new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS), new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide }));

export const useGlobeReadyEffects = (
  isGlobeReady: boolean,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globeRef: React.MutableRefObject<any>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  globeMaterialRef: React.MutableRefObject<any>,
  pov: PointOfView,
  onTexturesLoaded: () => void
) => {
  const onTexturesLoadedRef = useRef(onTexturesLoaded);
  useEffect(() => { onTexturesLoadedRef.current = onTexturesLoaded; }, [onTexturesLoaded]);

  useEffect(() => {
    if (!isGlobeReady || !globeRef.current || !globeMaterialRef.current) return;

    const globe = globeRef.current;
    const { uniforms } = globeMaterialRef.current;
    let disposed = false;
    let sky: THREE.Mesh | undefined;

    const setGlobeTexture = (uniformName: 'dayTexture' | 'nightTexture' | 'luminosityTexture') => (texture: THREE.Texture) => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      uniforms[uniformName].value = texture;
    };

    // Not backgroundImageUrl: loading the sky here makes the fade-in wait for it too.
    const addSky = (texture: THREE.Texture) => {
      if (disposed) return;
      sky = skySphere(texture);
      globe.scene().add(sky);
    };

    // A globe texture that fails leaves the poster up; a sky that fails only loses the stars.
    Promise.all([
      loadTexture(DEFAULT_DAY_IMAGE_URL).then(setGlobeTexture('dayTexture')),
      loadTexture(DEFAULT_NIGHT_IMAGE_URL).then(setGlobeTexture('nightTexture')),
      loadTexture(DEFAULT_LUMINOSITY_IMAGE_URL).then(setGlobeTexture('luminosityTexture')),
      loadTexture(DEFAULT_NIGHT_SKY_IMAGE_URL).then(addSky, (error) => console.error('Failed to load the night sky:', error)),
    ]).then(() => {
      if (!disposed) onTexturesLoadedRef.current();
    }, (error) => console.error('Failed to load a globe texture:', error));

    globe.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: pov.altitude }, 0);
    uniforms.sunPosition.value.set(DEFAULT_SUN_POSITION.lng, DEFAULT_SUN_POSITION.lat);

    return () => {
      disposed = true;
      sky?.removeFromParent();
    };
  }, [isGlobeReady, globeRef, globeMaterialRef, pov.lat, pov.lng, pov.altitude]);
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