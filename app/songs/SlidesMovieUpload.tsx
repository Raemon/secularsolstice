import { UploadableUrlField } from './FormFields';
import { whyTooLarge } from './useFileUpload';
import type { VersionForm } from './versionForm';

const MAX_MOVIE_MB = 50;

const whyMovieIsRejected = (file: File) => {
  if (!file.type.startsWith('video/')) return `Invalid file type: ${file.type || 'unknown'}. Please select a video file.`;
  return whyTooLarge(file, MAX_MOVIE_MB);
};

const SlidesMovieUpload = ({slidesMovieUrl, onFormChange, songId}: {
  slidesMovieUrl: string;
  onFormChange: (updates: Partial<VersionForm>) => void;
  songId?: string;
}) => (
  <UploadableUrlField
    label="Movie"
    value={slidesMovieUrl}
    onChange={(url) => onFormChange({ slidesMovieUrl: url, ...(!url && { playMovieAudio: false }) })}
    accept="video/*"
    endpoint="/api/songs/slides-movie"
    fieldName="movie"
    songId={songId}
    whyRejected={whyMovieIsRejected}
  />
);

export default SlidesMovieUpload;
