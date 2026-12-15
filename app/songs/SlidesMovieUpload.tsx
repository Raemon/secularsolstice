import { CheckboxField, NumberField, UploadableUrlField } from './formFields';
import { sizeLimitError, useFileUpload } from './useFileUpload';
import type { VersionForm } from './versionForm';

const movieError = (file: File) =>
  file.type.startsWith('video/') ? sizeLimitError(file, 50) : `Invalid file type: ${file.type || 'unknown'}. Please select a video file.`;

const SlidesMovieUpload = ({slidesMovieUrl, slideMovieStart, playMovieAudio, onFormChange, songId}: {
  slidesMovieUrl: string;
  slideMovieStart: number;
  playMovieAudio: boolean;
  onFormChange: (updates: Partial<VersionForm>) => void;
  songId?: string;
}) => {
  const { isUploading, error, upload } = useFileUpload({
    endpoint: '/api/songs/slides-movie',
    fieldName: 'movie',
    songId,
    validate: movieError,
    onUploaded: (url) => onFormChange({ slidesMovieUrl: url }),
  });

  return (
    <div className="sm:col-span-2 space-y-4">
      <UploadableUrlField
        label="Movie"
        value={slidesMovieUrl}
        onChange={(url) => onFormChange({ slidesMovieUrl: url, ...(!url && { playMovieAudio: false }) })}
        accept="video/*"
        isUploading={isUploading}
        onPickFile={upload}
        error={error}
      />
      {slidesMovieUrl && (
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 items-end">
          <NumberField label="Starts at slide" value={slideMovieStart} onChange={(start) => onFormChange({ slideMovieStart: start })} placeholder="1" />
          <CheckboxField label="Play audio" checked={playMovieAudio} onChange={(checked) => onFormChange({ playMovieAudio: checked })} />
        </div>
      )}
    </div>
  );
};

export default SlidesMovieUpload;
