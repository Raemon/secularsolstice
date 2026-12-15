import { UploadableUrlField } from './FormFields';
import { useFileUpload, whyTooLarge } from './useFileUpload';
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
}) => {
  const setMovie = (url: string) => onFormChange({ slidesMovieUrl: url, ...(!url && { playMovieAudio: false }) });
  const upload = useFileUpload({ endpoint: '/api/songs/slides-movie', fieldName: 'movie', songId, whyRejected: whyMovieIsRejected, onUploaded: setMovie });

  return (
    <div>
      <UploadableUrlField label="Movie" value={slidesMovieUrl} onChange={setMovie} accept="video/*" upload={upload} />
      {upload.error && <p className="text-red-500 text-xs mt-1">{upload.error}</p>}
    </div>
  );
};

export default SlidesMovieUpload;
