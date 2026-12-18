// A filename with its extension faded, so the name reads first and the type stays legible.
const FilenameLabel = ({label}: {label: string}) => {
  const dot = label.lastIndexOf('.');
  if (dot <= 0) return <>{label}</>;
  return <>{label.slice(0, dot)}<span className="opacity-60">{label.slice(dot)}</span></>;
};

export default FilenameLabel;
