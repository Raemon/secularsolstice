'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { type GlobeMethods } from 'react-globe.gl';
import { useGlobeDayNightMaterial, useGlobeReadyEffects } from './hooks';
import { DEFAULT_DAY_IMAGE_URL, DEFAULT_NIGHT_IMAGE_URL, DEFAULT_LUMINOSITY_IMAGE_URL, DEFAULT_NIGHT_SKY_IMAGE_URL } from './solsticeSeasonConstants';

const Globe = dynamic(() => import('react-globe.gl').then(mod => mod.default), { ssr: false });

const POINT_OF_VIEW = { lat: 28, lng: -95, altitude: 1.7 };
const GLOBE_SCALE = 1.7;
const AUTO_ROTATE_SPEED = 0.18;
const DECEMBER_SUN = { lat: -23.4, lng: 12 };

const useViewportWidth = () => {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const update = () => setWidth(window.innerWidth);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return width;
};

const MobileEarthHero = () => {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const globeMaterialRef = useGlobeDayNightMaterial();
  const [isGlobeReady, setIsGlobeReady] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const viewportWidth = useViewportWidth();
  const canvasSize = Math.round(viewportWidth * GLOBE_SCALE);
  const pov = useMemo(() => POINT_OF_VIEW, []);

  useGlobeReadyEffects(isGlobeReady, globeRef, globeMaterialRef, DEFAULT_DAY_IMAGE_URL, DEFAULT_NIGHT_IMAGE_URL, DEFAULT_LUMINOSITY_IMAGE_URL, pov, undefined, () => setIsLoaded(true));

  useEffect(() => {
    const controls = globeRef.current?.controls?.();
    if (!isGlobeReady || !controls) return;
    controls.enableZoom = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
    globeMaterialRef.current?.uniforms?.sunPosition?.value.set(DECEMBER_SUN.lng, DECEMBER_SUN.lat);
  }, [isGlobeReady, globeMaterialRef]);

  const syncShaderToCamera = ({ lng, lat }: { lng: number; lat: number }) => {
    globeMaterialRef.current?.uniforms?.globeRotation?.value.set(lng, lat);
  };

  return (
    <section
      aria-label="The Earth at night, turning toward the solstice"
      className="lg:hidden relative h-[86svh] min-h-[520px] w-full overflow-hidden bg-black -mt-px"
    >
      <div
        className="absolute inset-0 opacity-70 bg-cover bg-center"
        style={{ backgroundImage: `url(${DEFAULT_NIGHT_SKY_IMAGE_URL})` }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_100%_60%,rgba(255,190,120,0.14),transparent_50%)]" />

      {canvasSize > 0 && (
        <div
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 transition-opacity duration-[2500ms] ease-out ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          style={{ width: canvasSize, height: canvasSize, top: '20%' }}
        >
          <Globe
            ref={globeRef}
            width={canvasSize}
            height={canvasSize}
            backgroundColor="rgba(0,0,0,0)"
            globeMaterial={globeMaterialRef.current}
            onGlobeReady={() => setIsGlobeReady(true)}
            animateIn={false}
            showAtmosphere={true}
            atmosphereColor="rgb(206, 233, 255)"
            atmosphereAltitude={0.12}
            enablePointerInteraction={false}
            onZoom={syncShaderToCamera}
          />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 h-[28%] bg-gradient-to-b from-transparent to-[#11101b]" />

      <p className="relative z-10 pt-[7svh] text-center font-georgia italic text-[1.05rem] tracking-[0.04em] text-amber-50/75 drop-shadow-[0_0_12px_rgba(255,200,120,0.3)]">
        the longest night
      </p>
    </section>
  );
};

export default MobileEarthHero;
