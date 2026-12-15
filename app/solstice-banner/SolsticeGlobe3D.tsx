'use client';
import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { SolsticeGlobe3DProps, SolsticeGlobePoint } from './types';
import { useGlobeDayNightMaterial, useGlobeReadyEffects, useEventListener } from './hooks';
import { mapPointsToMarkers, type GlobeMarkerData } from './utils';
import { createLightBeams, setBeamHovered } from './LightBeams';
import { pinMarker, pinAltitude } from './pinMarker';
import { DEFAULT_DAY_IMAGE_URL, DEFAULT_NIGHT_IMAGE_URL, DEFAULT_LUMINOSITY_IMAGE_URL, DEFAULT_ALTITUDE_SCALE, DEFAULT_INITIAL_ALTITUDE_MULTIPLIER, DEFAULT_NIGHT_SKY_IMAGE_URL } from './solsticeSeasonConstants';
import { type GlobeMethods } from 'react-globe.gl';
import dynamic from 'next/dynamic';

// Requested as soon as this module loads in the browser, so the library is usually there by the time the globe mounts.
const globeLibrary = typeof window === 'undefined' ? undefined : import('react-globe.gl');
const Globe = dynamic(() => globeLibrary!.then(mod => mod.default), { ssr: false });

const TAP_RADIUS_PX = 36;
const MAX_TAP_ARC_DEGREES = 30;

const arcDegreesBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const toRad = Math.PI / 180;
  const cosArc = Math.sin(a.lat * toRad) * Math.sin(b.lat * toRad)
    + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.cos((a.lng - b.lng) * toRad);
  return Math.acos(Math.min(1, Math.max(-1, cosArc))) / toRad;
};


export const SolsticeGlobe3D = ({
  pointsData,
  defaultPointOfView,
  onPointClick,
  onPointHover,
  onReady,
  onFullyLoaded,
  onFadedIn,
  className,
  style,
  onClick,
  dayImageUrl = DEFAULT_DAY_IMAGE_URL,
  nightImageUrl = DEFAULT_NIGHT_IMAGE_URL,
  luminosityImageUrl = DEFAULT_LUMINOSITY_IMAGE_URL,
  altitudeScale = DEFAULT_ALTITUDE_SCALE,
  initialAltitudeMultiplier = DEFAULT_INITIAL_ALTITUDE_MULTIPLIER,
  markerStyle = 'pins',
  lockTilt = false,
}: SolsticeGlobe3DProps) => {
  const [isGlobeReady, setIsGlobeReady] = useState(false);
  const [isFullyLoaded, setIsFullyLoaded] = useState(false);
  const [screenHeight, setScreenHeight] = useState(typeof window !== 'undefined' ? window.innerHeight : 1000);
  const [isHoveringMarker, setIsHoveringMarker] = useState(false);
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const globeMaterialRef = useGlobeDayNightMaterial();
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const shouldIgnoreClickRef = useRef(false);
  const clickIgnoreTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const initialPov = useMemo(() => ({
    lat: defaultPointOfView.lat,
    lng: defaultPointOfView.lng,
    altitude: defaultPointOfView.altitude * initialAltitudeMultiplier,
  }), [defaultPointOfView.lat, defaultPointOfView.lng, defaultPointOfView.altitude, initialAltitudeMultiplier]);

  useGlobeReadyEffects(isGlobeReady, globeRef, globeMaterialRef, dayImageUrl, nightImageUrl, luminosityImageUrl, DEFAULT_NIGHT_SKY_IMAGE_URL, initialPov, onReady, () => {
    // Wait for a frame to be drawn with every texture before fading the canvas in over the poster.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setIsFullyLoaded(true);
      onFullyLoaded?.();
    }));
  });

  // Disable zoom on the globe's orbit controls
  useEffect(() => {
    if (!isGlobeReady || !globeRef.current) return;
    const controls = globeRef.current.controls?.();
    if (controls) {
      controls.enableZoom = false;
      if (lockTilt) {
        const polarAngle = (90 - initialPov.lat) * Math.PI / 180;
        controls.minPolarAngle = polarAngle;
        controls.maxPolarAngle = polarAngle;
      }
    }
    globeRef.current.renderer().domElement.style.touchAction = 'pan-y';
  }, [isGlobeReady, lockTilt, initialPov.lat]);
  
  const findMarkerElement = useCallback((element: HTMLElement | null, clientX?: number, clientY?: number): HTMLElement | null => {
    const allMarkers = Array.from(document.querySelectorAll('div[data-globe-marker]'));
    
    if (clientX !== undefined && clientY !== undefined) {
      // Markers can overlap; pick the one drawn on top (CSS2DRenderer sets zIndex by depth).
      let topMarker: HTMLElement | null = null;
      for (const marker of allMarkers) {
        if (marker instanceof HTMLElement) {
          const rect = marker.getBoundingClientRect();
          if (
            clientX >= rect.left &&
            clientX <= rect.right &&
            clientY >= rect.top &&
            clientY <= rect.bottom &&
            (!topMarker || Number(marker.style.zIndex) > Number(topMarker.style.zIndex))
          ) {
            topMarker = marker;
          }
        }
      }
      if (topMarker) return topMarker;
    }
    
    let current: HTMLElement | null = element;
    while (current) {
      if (current.hasAttribute && current.hasAttribute('data-globe-marker')) {
        return current;
      }
      current = current.parentElement;
    }
    
    return null;
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    isDraggingRef.current = false;
    
    const target = e.target as HTMLElement;
    const markerElement = findMarkerElement(target, e.clientX, e.clientY);
    
    if (markerElement) {
      const markerIndexStr = markerElement.getAttribute('data-marker-index');
      if (markerIndexStr !== null) {
        const markerIndex = parseInt(markerIndexStr, 10);
        if (!isNaN(markerIndex) && markerIndex >= 0 && markerIndex < pointsData.length) {
          const originalPoint = pointsData[markerIndex];
          
          if (onPointClick && originalPoint.eventId) {
            const solsticePoint: SolsticeGlobePoint = {
              lat: originalPoint.lat,
              lng: originalPoint.lng,
              size: originalPoint.size,
              eventId: originalPoint.eventId,
              event: originalPoint.event,
            };
            const markerRect = markerElement.getBoundingClientRect();
            const markerCenter = {
              x: markerRect.left + (markerRect.width / 2),
              y: markerRect.top + (markerRect.height / 2),
            };
            onPointClick(solsticePoint, markerCenter);
            e.stopPropagation();
          }
        }
      }
      return;
    }
    
    if (!shouldIgnoreClickRef.current) {
      onClick?.(e);
    }
  }, [findMarkerElement, pointsData, onPointClick, onClick]);

  const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
    if (dragStartRef.current) {
      const deltaX = Math.abs(e.clientX - dragStartRef.current.x);
      const deltaY = Math.abs(e.clientY - dragStartRef.current.y);
      if (deltaX > 5 || deltaY > 5) {
        isDraggingRef.current = true;
      }
    }
  }, []);

  const handleGlobalMouseUp = useCallback((e: MouseEvent) => {
    e.stopPropagation();
    const target = e.target as HTMLElement;
    const markerElement = findMarkerElement(target, e.clientX, e.clientY);
    const isMarkerClick = markerElement !== null || target.closest('svg') !== null;
    
    if (dragStartRef.current && isDraggingRef.current && !isMarkerClick) {
      const deltaX = e.clientX - dragStartRef.current.x;
      if (deltaX < -10) {
        shouldIgnoreClickRef.current = true;
        if (clickIgnoreTimeoutRef.current) {
          clearTimeout(clickIgnoreTimeoutRef.current);
        }
        clickIgnoreTimeoutRef.current = setTimeout(() => {
          shouldIgnoreClickRef.current = false;
          clickIgnoreTimeoutRef.current = null;
        }, 0);
      }
    } else if (isMarkerClick) {
      shouldIgnoreClickRef.current = false;
      if (clickIgnoreTimeoutRef.current) {
        clearTimeout(clickIgnoreTimeoutRef.current);
        clickIgnoreTimeoutRef.current = null;
      }
    }
    dragStartRef.current = null;
    isDraggingRef.current = false;
  }, [findMarkerElement]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const markerElement = findMarkerElement(target, e.clientX, e.clientY);
    const isOverMarker = markerElement !== null;
    setIsHoveringMarker(isOverMarker);
  }, [findMarkerElement]);

  useEventListener('mousemove', handleGlobalMouseMove);
  useEventListener('mousemove', handleMouseMove);
  useEventListener('mouseup', handleGlobalMouseUp);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const markerElement = findMarkerElement(target, e.clientX, e.clientY);
    
    if (markerElement) {
      e.stopPropagation();
      return;
    }
  }, [findMarkerElement]);

  const handleZoom = useCallback(({ lng, lat }: { lng: number; lat: number }) => {
    if (globeMaterialRef.current?.uniforms?.globeRotation) {
      globeMaterialRef.current.uniforms.globeRotation.value.set(lng, lat);
    }
  }, [globeMaterialRef]);

  const handleObjectClick = useCallback((obj: object, event: MouseEvent) => {
    const d = obj as GlobeMarkerData;
    if (onPointClick && d.eventId) {
      const solsticePoint: SolsticeGlobePoint = {
        lat: d.lat,
        lng: d.lng,
        size: d.size,
        eventId: d.eventId,
        event: d.event,
      };
      const screenCoords = { x: event.clientX, y: event.clientY };
      onPointClick(solsticePoint, screenCoords);
    }
  }, [onPointClick]);

  const handleGlobeClick = useCallback((tapped: { lat: number; lng: number }, event: MouseEvent) => {
    const globe = globeRef.current;
    if (!globe || !onPointClick) return;
    const canvasRect = globe.renderer().domElement.getBoundingClientRect();
    const tapX = event.clientX - canvasRect.left;
    const tapY = event.clientY - canvasRect.top;
    let nearest: { point: SolsticeGlobePoint; distance: number } | null = null;
    for (const point of pointsData) {
      if (!point.eventId || arcDegreesBetween(point, tapped) > MAX_TAP_ARC_DEGREES) continue;
      const screen = globe.getScreenCoords(point.lat, point.lng);
      const distance = Math.hypot(screen.x - tapX, screen.y - tapY);
      if (distance <= TAP_RADIUS_PX && (!nearest || distance < nearest.distance)) {
        nearest = { point, distance };
      }
    }
    if (nearest) onPointClick(nearest.point, { x: event.clientX, y: event.clientY });
  }, [pointsData, onPointClick]);

  const hoveredIndexRef = useRef<number | null>(null);
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const trackMouse = (e: MouseEvent) => {
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', trackMouse);
    return () => window.removeEventListener('mousemove', trackMouse);
  }, []);

  const handleObjectHover = useCallback((obj: object | null) => {
    if (hoveredIndexRef.current !== null) {
      setBeamHovered(hoveredIndexRef.current, false);
    }
    if (obj) {
      const d = obj as GlobeMarkerData;
      setBeamHovered(d._index, true);
      hoveredIndexRef.current = d._index;
      setIsHoveringMarker(true);
      if (onPointHover && d.eventId) {
        const solsticePoint: SolsticeGlobePoint = {
          lat: d.lat,
          lng: d.lng,
          size: d.size,
          eventId: d.eventId,
          event: d.event,
        };
        onPointHover(solsticePoint, lastMousePosRef.current);
      }
    } else {
      hoveredIndexRef.current = null;
      setIsHoveringMarker(false);
      if (onPointHover) {
        onPointHover(null, null);
      }
    }
  }, [onPointHover]);

  const markerData: GlobeMarkerData[] = useMemo(() => {
    const baseMarkers = mapPointsToMarkers(pointsData);
    return baseMarkers.map(marker => {
      const event = marker.event;
      let programCount = 1;
      if (event && typeof event === 'object' && 'programs' in event && Array.isArray((event as {programs: unknown[]}).programs)) {
        programCount = (event as {programs: unknown[]}).programs.length;
      }
      return { ...marker, programCount };
    });
  }, [pointsData]);

  const renderHtmlElement = useCallback((obj: object): HTMLElement => {
    const d = obj as GlobeMarkerData;
    const { color, filter, html } = pinMarker(d);
    const el = document.createElement('div');
    el.setAttribute('data-globe-marker', 'true');
    el.setAttribute('data-marker-index', String(d._index));
    el.style.color = color;
    el.style.filter = filter;
    el.innerHTML = html;
    
    return el;
  }, []);

  
  const htmlAltitude = useCallback((obj: object): number => pinAltitude(obj as GlobeMarkerData, altitudeScale), [altitudeScale]);

  useEffect(() => {
    const handleResize = () => {
      setScreenHeight(window.innerHeight);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div
      style={{ ...style, height: screenHeight }}
      className={`${className || ''} w-full relative transition-opacity duration-700 ${isHoveringMarker ? 'cursor-pointer' : 'cursor-grab'} ${isFullyLoaded ? 'opacity-100' : 'opacity-0'}`}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && isFullyLoaded) onFadedIn?.();
      }}
    >
      <div className="flex justify-center">
        <Globe
          ref={globeRef}
          globeImageUrl={undefined}
          globeMaterial={globeMaterialRef.current}
          onGlobeReady={() => setIsGlobeReady(true)}
          animateIn={false}
          polygonsTransitionDuration={0}
          polygonAltitude={0.03}
          htmlElementsData={markerStyle === 'pins' ? markerData : []}
          htmlLat={(d) => (d as GlobeMarkerData).lat}
          htmlLng={(d) => (d as GlobeMarkerData).lng}
          htmlAltitude={htmlAltitude}
          htmlElement={renderHtmlElement}
          objectsData={markerStyle === 'beams' ? markerData : []}
          objectThreeObject={markerStyle === 'beams' ? createLightBeams : undefined}
          objectLat={(d: object) => (d as GlobeMarkerData).lat}
          objectLng={(d: object) => (d as GlobeMarkerData).lng}
          objectAltitude={() => 0.01}
          objectFacesSurfaces={() => true}
          onObjectClick={handleObjectClick}
          onGlobeClick={handleGlobeClick}
          onObjectHover={handleObjectHover}
          showAtmosphere={true}
          atmosphereColor="rgb(206, 233, 255)"
          atmosphereAltitude={0.15}
          enablePointerInteraction={true}
          onZoom={handleZoom}
        />
      </div>
    </div>
  );
};

export default SolsticeGlobe3D;