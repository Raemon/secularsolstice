'use client';
import { GlobePopupShell } from './GlobePopupShell';
import { SolsticeEvent } from './types';
import { isEventPast } from './solsticeEvents';

const formatDate = (date: string, format: string) => {
  const d = new Date(date);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[d.getMonth()];
  const day = d.getDate();
  const hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 || 12;
  if (format === "h:mm a") return `${hour12}:${minutes} ${ampm}`;
  return `${month} ${day} ${hour12}:${minutes} ${ampm}`;
};

export const GlobePopup = ({document, screenCoords, onClose}: {
  document: SolsticeEvent;
  screenCoords: { x: number; y: number };
  onClose: () => void;
}) => {
  if (!document) return null;

  return (
    <GlobePopupShell screenCoords={screenCoords} className="max-w-[250px]">
      <a 
        href={document.url || '#'} 
        className="flex flex-col no-underline gap-1 hover:opacity-100"
        target="_blank" 
        rel="noopener noreferrer"
      >
        <div className="text-white font-georgia text-lg text-balance leading-tight mb-2">{document.title}</div>
        {document.startTime && (
          <div className="text-xs opacity-80 leading-tight">
            <div>{formatDate(document.startTime, "MMM D")}</div>
            {isEventPast(document) && <em className="block mt-1">Event is past</em>}
          </div>
        )}
      </a>
    </GlobePopupShell>
  );
};