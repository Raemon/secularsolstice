'use client';

import SongTags from './SongTags';
import SongTitle from './SongTitle';
import BackToSongsButton from './BackToSongsButton';

const SongInfoHeader = ({songId, title, tags = [], onClose, disableClose = false, hideCloseOnMobile = false}: {
  songId?: string;
  title: string;
  tags?: string[];
  onClose: () => void;
  disableClose?: boolean;
  hideCloseOnMobile?: boolean;
}) => {
  return (
    <>
      <h2 className="font-georgia sm:-ml-8 text-[2.8125rem] sm:text-[3.375rem] leading-tight mt-2 mb-6 sm:my-8 sm:mt-0 flex items-center gap-1 sm:gap-3 text-balance break-words">
        <BackToSongsButton onClick={onClose} disabled={disableClose} hideOnMobile={hideCloseOnMobile} />
        <SongTitle songId={songId} title={title} />
      </h2>
      <SongTags songId={songId} initialTags={tags} />
    </>
  );
};

export default SongInfoHeader;
