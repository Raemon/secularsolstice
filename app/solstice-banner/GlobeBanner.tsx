'use client';
import React, { useState, useMemo, useCallback, useRef, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import SolsticeGlobe3D from './SolsticeGlobe3D';
import { SolsticeGlobePoint, MarkerStyle } from './types';
import { GlobePopup } from './GlobePopup';
import { ProgramsPopup } from './ProgramsPopup';
import type { ProgramWithLocation } from '../../lib/programLocations';
import { groupProgramsByLocation } from '../../lib/programLocations';
import { useSolsticeEvents, isEventPast, spreadOverlappingPoints } from './solsticeEvents';

const MIN_BANNER_WIDTH = 1100;

export type GlobeDataSource = 'lesswrong-events' | 'programs';

type LocationGroup = {
  city: string;
  lat: number;
  lng: number;
  programs: ProgramWithLocation[];
};

type GlobeBannerProps = {
  dataSource?: GlobeDataSource;
  layout?: 'sidebar' | 'hero';
};

const heroAltitudeForViewport = () => {
  if (typeof window === 'undefined') return 3.4;
  return Math.max(3.4, 2.4 * window.innerHeight / window.innerWidth - 1);
};

function GlobeBannerInner({ dataSource = 'lesswrong-events', layout = 'sidebar' }: GlobeBannerProps) {
  const router = useRouter();
  const [shouldRender, setShouldRender] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [popupCoords, setPopupCoords] = useState<{ x: number; y: number } | null>(null);
  const markerClickInProgressRef = useRef(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isHidden, setIsHidden] = useState(false);
  
  const { events: solsticeEvents } = useSolsticeEvents(dataSource === 'lesswrong-events');
  const [programs, setPrograms] = useState<ProgramWithLocation[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkWidth = () => {
      setShouldRender(window.innerWidth >= MIN_BANNER_WIDTH);
    };
    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  // Fade the globe out 1% per 1vh scrolled. Writes opacity straight to the DOM
  // (at most once per frame) so scrolling never re-renders React.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const opacity = Math.max(0, 1 - window.scrollY / window.innerHeight);
      el.style.opacity = String(opacity);
      el.style.visibility = opacity === 0 ? 'hidden' : '';
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [shouldRender, isHidden]);

  useEffect(() => {
    if (dataSource !== 'programs') return;
    fetch('/api/programs/with-locations')
      .then((response) => {
        if (!response.ok) throw new Error('Failed to fetch programs');
        return response.json();
      })
      .then((data) => setPrograms(data.programs || []))
      .catch((error) => console.error('Error fetching programs:', error));
  }, [dataSource]);

  const isHero = layout === 'hero';
  const defaultPointOfView = useMemo(() => ({
    lat: isHero ? 30 : 20,
    lng: isHero ? -85 : -70,
    altitude: isHero ? heroAltitudeForViewport() : 2.2,
  }), [isHero]);

  // Group programs by location (for programs mode)
  const locationGroups = useMemo((): LocationGroup[] => {
    if (dataSource !== 'programs') return [];
    const grouped = groupProgramsByLocation(programs);
    const groups: LocationGroup[] = [];
    for (const [key, progs] of grouped) {
      if (progs.length > 0) {
        groups.push({
          city: progs[0].city,
          lat: progs[0].lat,
          lng: progs[0].lng,
          programs: progs,
        });
      }
    }
    return groups;
  }, [programs, dataSource]);

  // Get selected event or location group
  const selectedEvent = useMemo(() => {
    if (dataSource === 'lesswrong-events') {
      return solsticeEvents.find((event) => event._id === selectedId);
    }
    return null;
  }, [selectedId, solsticeEvents, dataSource]);

  const selectedGroup = useMemo(() => {
    if (dataSource === 'programs') {
      return locationGroups.find(g => `${g.lat},${g.lng}` === selectedId) || null;
    }
    return null;
  }, [selectedId, locationGroups, dataSource]);

  // Generate points data based on mode
  const pointsData = useMemo(() => {
    if (dataSource === 'lesswrong-events') {
      return spreadOverlappingPoints(solsticeEvents
        .filter((event) => event.lat !== undefined && event.lng !== undefined)
        .map((event) => ({
          lat: event.lat!,
          lng: event.lng!,
          size: 0.5,
          eventId: event._id,
          event: event,
          dimmed: isEventPast(event),
        })));
    } else {
      return locationGroups.map((group) => ({
        lat: group.lat,
        lng: group.lng,
        size: Math.min(0.5 + group.programs.length * 0.1, 1.5),
        eventId: `${group.lat},${group.lng}`,
        event: group as unknown,
      }));
    }
  }, [dataSource, solsticeEvents, locationGroups]);

  const [isPinned, setIsPinned] = useState(false);

  const handleMarkerClick = useCallback((event?: React.MouseEvent<HTMLDivElement>, markerId?: string, screenCoords?: { x: number; y: number }) => {
    event?.stopPropagation();
    event?.preventDefault();
    if (markerId) {
      markerClickInProgressRef.current = true;
      setSelectedId(markerId);
      setPopupCoords(screenCoords || { x: window.innerWidth / 2, y: window.innerHeight / 2 });
      setIsPinned(true);
      setTimeout(() => {
        markerClickInProgressRef.current = false;
      }, 0);
    } else {
      if (!markerClickInProgressRef.current) {
        setSelectedId(null);
        setPopupCoords(null);
        setIsPinned(false);
      }
    }
  }, []);

  const handleMarkerHover = useCallback((point: SolsticeGlobePoint | null, screenCoords: { x: number; y: number } | null) => {
    if (isPinned) return;
    if (point && point.eventId && screenCoords) {
      setSelectedId(point.eventId);
      setPopupCoords(screenCoords);
    } else {
      setSelectedId(null);
      setPopupCoords(null);
    }
  }, [isPinned]);

  if (isHidden || (layout === 'sidebar' && !shouldRender)) {
    return null;
  }

  const wrapperClassName = isHero
    ? 'relative w-full h-[56svh] pointer-events-none overflow-hidden'
    : 'fixed top-0 right-0 w-[50vw] h-full hidden min-[1100px]:block pointer-events-none z-[1] overflow-hidden';

  return (
    <div ref={wrapperRef} className={wrapperClassName}>
      {/* Overlay that fades in on scroll */}
      <div className="absolute top-0 right-0 w-screen h-full bg-black opacity-0 z-10 pointer-events-none" />
      
      {isHero && <>
        <div className="absolute inset-x-0 top-0 h-[22%] z-[2] pointer-events-none bg-gradient-to-b from-black via-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[28%] z-[2] pointer-events-none bg-gradient-to-t from-black via-black/60 to-transparent" />
      </>}

      {/* Gradient overlay */}
      {!isHero && <div 
        className="absolute top-0 right-0 h-full z-[1] pointer-events-none transition-opacity duration-300"
        style={{
          width: '50vw',
          background: 'linear-gradient(to left, transparent 80%, black 100%)',
        }}
      />}
      
      {/* Content blocking rect - allows clicks through to content on left */}
      <div 
        className="absolute top-0 h-full z-[5] pointer-events-none"
        style={{ width: '45vw', right: '55vw' }}
      />
    
      
      {/* Globe container */}
      <div className={`absolute right-0 w-full h-[calc(100vh+120px)] transition-opacity duration-300 z-0 pointer-events-auto ${isHero ? '-top-[calc(22svh-10px)]' : 'top-0'}`}>
        <SolsticeGlobe3D 
          pointsData={pointsData}
          defaultPointOfView={defaultPointOfView}
          onPointClick={(point: SolsticeGlobePoint, screenCoords: { x: number; y: number }) => {
            if (dataSource === 'programs') {
              const group = point.event as { city: string } | undefined;
              if (group?.city) router.push(`/programs?city=${encodeURIComponent(group.city)}`);
            } else {
              handleMarkerClick(undefined, point.eventId, screenCoords);
            }
          }}
          onPointHover={handleMarkerHover}
          onClick={(event) => handleMarkerClick(event, undefined)}
          style={{ width: '100%', height: '100%' }}
          markerStyle={(dataSource === 'programs' ? 'beams' : 'pins') as MarkerStyle}
          lockTilt={isHero}
        />
        
        {/* LessWrong event popup */}
        {dataSource === 'lesswrong-events' && selectedId && popupCoords && selectedEvent && (
          <GlobePopup
            document={selectedEvent}
            screenCoords={popupCoords}
            onClose={() => {
              setSelectedId(null);
              setPopupCoords(null);
            }}
          />
        )}
        
        {/* Programs popup */}
        {dataSource === 'programs' && !isHero && selectedId && popupCoords && selectedGroup && (
          <ProgramsPopup
            programs={selectedGroup.programs}
            city={selectedGroup.city}
            screenCoords={popupCoords}
            onClose={() => {
              setSelectedId(null);
              setPopupCoords(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

export const GlobeBanner = ({ dataSource = 'lesswrong-events', layout = 'sidebar' }: GlobeBannerProps) => {
  return (
    <Suspense fallback={null}>
      <GlobeBannerInner dataSource={dataSource} layout={layout} />
    </Suspense>
  );
};

export default GlobeBanner;