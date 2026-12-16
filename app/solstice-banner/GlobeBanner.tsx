'use client';
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { CanvasSize, SolsticeEvent, SolsticeGlobePoint, MarkerStyle } from './types';
import { GlobePopup } from './GlobePopup';
import { GlobePoster } from './GlobePoster';
import { ProgramsPopup } from './ProgramsPopup';
import ErrorBoundary from '@/app/components/ErrorBoundary';
import useMediaQuery from '@/app/hooks/useMediaQuery';
import { groupProgramsByLocation, type ProgramWithLocation } from '@/lib/programLocations';
import { isEventPast, spreadOverlappingPoints } from './solsticeEvents';
import { GLOBE_VIEWS, heroAltitude, type GlobeLayout } from './globeView';

// The WebGL globe and three.js start downloading when this module loads, but stay out of the page's own bundle.
const loadLiveGlobe = () => import('./SolsticeGlobe3D');
if (typeof window !== 'undefined') loadLiveGlobe().catch(() => {});
const SolsticeGlobe3D = dynamic(loadLiveGlobe, { ssr: false });

export type GlobeDataSource = 'lesswrong-events' | 'programs';

type LocationGroup = {
  city: string;
  lat: number;
  lng: number;
  programs: ProgramWithLocation[];
};

type GlobeBannerProps = {
  dataSource: GlobeDataSource;
  layout?: GlobeLayout;
  events: SolsticeEvent[];
  programs: ProgramWithLocation[];
  /** Shows a PROGRAMS / EVENTS switch in the globe's top-right corner (below the desktop header), above the page
   *  content that scrolls up over the globe. */
  onDataSourceChange?: (dataSource: GlobeDataSource) => void;
};

const DATA_SOURCE_LABELS: [GlobeDataSource, string][] = [['programs', 'PROGRAMS'], ['lesswrong-events', 'EVENTS']];

export const GlobeBanner = ({ dataSource, layout = 'sidebar', events: solsticeEvents, programs, onDataSourceChange }: GlobeBannerProps) => {
  const router = useRouter();
  const view = GLOBE_VIEWS[layout];
  const isHero = layout === 'hero';

  const viewportShowsLayout = useMediaQuery(view.activeMedia);
  const [canvasSize, setCanvasSize] = useState<CanvasSize | null>(null);
  const [liveGlobeFadedIn, setLiveGlobeFadedIn] = useState(false);
  const globeContainerRef = useRef<HTMLDivElement>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [popupCoords, setPopupCoords] = useState<{ x: number; y: number } | null>(null);
  const markerClickInProgressRef = useRef(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // The canvas keeps the size it mounts with: following the viewport would rescale the globe as phone toolbars hide.
  useEffect(() => {
    const container = globeContainerRef.current;
    const mountLiveGlobe = viewportShowsLayout && container;
    setCanvasSize(mountLiveGlobe ? { width: window.innerWidth, height: container.clientHeight || window.innerHeight } : null);
    setLiveGlobeFadedIn(false);
  }, [viewportShowsLayout]);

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
  }, []);

  const defaultPointOfView = useMemo(() => isHero && canvasSize
    ? { ...view.pov, altitude: heroAltitude(canvasSize.height / canvasSize.width) }
    : view.pov, [view, isHero, canvasSize]);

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

  return (
    <div ref={wrapperRef} className={`pointer-events-none overflow-hidden ${isHero ? 'relative w-full h-[56svh] lg:hidden' : 'fixed top-0 right-0 w-[50vw] h-full z-[1] hidden lg:block'}`}>
      {/* Overlay that fades in on scroll */}
      <div className="absolute top-0 right-0 w-screen h-full bg-black opacity-0 z-10 pointer-events-none" />
      
      {isHero && <>
        <div className="absolute inset-x-0 top-0 h-[22%] z-[2] pointer-events-none bg-gradient-to-b from-black via-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[28%] z-[2] pointer-events-none bg-gradient-to-t from-black via-black/60 to-transparent" />
      </>}

      {onDataSourceChange && (
        <div className={`absolute ${isHero ? 'top-3' : 'top-[57px]'} right-4 z-[20] pointer-events-auto flex gap-3 text-2xs tracking-wider text-gray-400`}>
          {DATA_SOURCE_LABELS.map(([source, label]) => (
            <button key={source} onClick={() => onDataSourceChange(source)} aria-pressed={dataSource === source}
              className={dataSource === source ? 'underline text-gray-200' : 'opacity-75 hover:opacity-100'}>{label}</button>
          ))}
        </div>
      )}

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
    
      
      {/* Globe container: the canvas fills it, and the poster is centered in it */}
      <div ref={globeContainerRef} className={`absolute right-0 w-full transition-opacity duration-300 z-0 pointer-events-auto ${isHero ? 'h-svh -top-[calc(22svh-10px)]' : 'h-screen top-0'}`}>
        {!liveGlobeFadedIn && <GlobePoster layout={layout} points={dataSource === 'lesswrong-events' ? pointsData : []} />}
        {canvasSize && <ErrorBoundary><SolsticeGlobe3D
          pointsData={pointsData}
          defaultPointOfView={defaultPointOfView}
          canvasSize={canvasSize}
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
          onFadedIn={() => setLiveGlobeFadedIn(true)}
          markerStyle={(dataSource === 'programs' ? 'beams' : 'pins') as MarkerStyle}
          lockTilt={isHero}
        /></ErrorBoundary>}
        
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
        {dataSource === 'programs' && selectedId && popupCoords && selectedGroup && (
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
};

export default GlobeBanner;