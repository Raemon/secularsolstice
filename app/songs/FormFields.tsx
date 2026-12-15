import { useRef } from 'react';
import Tooltip from '../components/Tooltip';
import { useFileUpload } from './useFileUpload';

const Field = ({label, children, trailing}: {label: string; children: React.ReactNode; trailing?: React.ReactNode}) => (
  <div className="flex items-end border-b border-gray-700 focus-within:border-gray-400">
    <label className="flex-1 min-w-0">
      <span className="block text-xs text-gray-400">{label}</span>
      {children}
    </label>
    {trailing}
  </div>
);

const FieldInput = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className="w-full placeholder:text-gray-400 bg-transparent border-0 outline-none px-0 py-1 text-sm" />
);

export const TextField = ({label, value, onChange, placeholder}: {label: string; value: string; onChange: (value: string) => void; placeholder?: string}) => (
  <Field label={label}>
    <FieldInput type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
  </Field>
);

export const NumberField = ({label, value, onChange, placeholder}: {label: string; value: number; onChange: (value: number) => void; placeholder?: string}) => (
  <Field label={label}>
    <FieldInput type="number" value={value || ''} onChange={(e) => onChange(parseInt(e.target.value) || 0)} placeholder={placeholder} />
  </Field>
);

export const CheckboxField = ({label, checked, onChange}: {label: string; checked: boolean; onChange: (checked: boolean) => void}) => (
  <label className="self-end flex items-baseline gap-2 py-1 text-sm text-gray-400 has-[:checked]:text-gray-100">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-blue-600 translate-y-0.5" />
    {label}
  </label>
);

const UploadIcon = () => (
  <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 10.5v-8M4.75 5.5 8 2.25l3.25 3.25M2.5 10.5v3h11v-3" />
  </svg>
);

const letSameFileBePickedAgain = (input: HTMLInputElement) => {
  input.value = '';
};

export const UploadableUrlField = ({label, value, onChange, accept, endpoint, fieldName, songId, whyRejected}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept: string;
  endpoint: string;
  fieldName: string;
  songId?: string;
  whyRejected: (file: File) => string | null;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isUploading, error, upload } = useFileUpload({ endpoint, fieldName, songId, whyRejected, onUploaded: onChange });

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    letSameFileBePickedAgain(e.target);
    if (file) upload(file);
  };

  const uploadButton = (
    <Tooltip content="Upload" placement="bottom-end">
      <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} aria-label="Upload" className={`block p-1 text-gray-400 hover:text-gray-100 ${isUploading ? 'animate-pulse' : ''}`}>
        <UploadIcon />
      </button>
    </Tooltip>
  );

  return (
    <div>
      <Field label={label} trailing={uploadButton}>
        <FieldInput type="text" value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      <input ref={fileInputRef} type="file" accept={accept} onChange={pickFile} className="hidden" />
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );
};
