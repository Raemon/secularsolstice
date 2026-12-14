const ChevronArrow = ({isExpanded, className = '', onClick}: {isExpanded: boolean, className?: string, onClick?: () => void}) => (
  <span className={`inline-flex items-center ${className}`} onClick={onClick}>
    <svg aria-hidden="true" viewBox="0 0 8 10" className={`h-[9px] w-[7px] transition-transform duration-150 ${isExpanded ? 'rotate-90' : ''}`} fill="currentColor">
      <path d="M0 0l8 5-8 5z" />
    </svg>
  </span>
);

export default ChevronArrow;
