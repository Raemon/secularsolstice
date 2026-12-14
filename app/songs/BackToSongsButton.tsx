'use client';

import Tooltip from '../components/Tooltip';
import ChevronLeftIcon from '../components/ChevronLeftIcon';

const BackToSongsButton = ({ onClick, disabled = false, hideOnMobile = false }: { onClick: () => void; disabled?: boolean; hideOnMobile?: boolean }) => (
  <Tooltip content="All songs" placement="bottom-start" wrapperClassName={hideOnMobile ? 'hidden sm:inline' : ''}>
    <button
      onClick={() => !disabled && onClick()}
      aria-label="Back to all songs"
      className="shrink-0 p-2 -ml-2 sm:ml-0 sm:p-0 text-gray-400 hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-gray-400"
      disabled={disabled}
    >
      <ChevronLeftIcon />
    </button>
  </Tooltip>
);

export default BackToSongsButton;
