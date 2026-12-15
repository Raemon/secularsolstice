import { useRef } from 'react';

const FieldInput = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className="w-full placeholder:text-gray-400 bg-transparent border-0 border-b border-gray-700 focus:border-gray-400 outline-none px-0 py-1 text-sm" />
);

const Field = ({label, children}: {label: string; children: React.ReactNode}) => (
  <label className="block">
    <span className="text-xs text-gray-400">{label}</span>
    {children}
  </label>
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
  <label className="flex items-baseline gap-2 py-1 text-sm">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-blue-600 translate-y-0.5" />
    {label}
  </label>
);

export const UploadableUrlField = ({label, value, onChange, accept, isUploading, onPickFile, error}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept: string;
  isUploading: boolean;
  onPickFile: (file: File) => void;
  error: string | null;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onPickFile(file);
  };

  return (
    <div>
      <div className="flex items-end gap-3">
        <div className="flex-1 min-w-0">
          <TextField label={label} value={value} onChange={onChange} />
        </div>
        <input ref={fileInputRef} type="file" accept={accept} onChange={pickFile} className="hidden" />
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="shrink-0 mb-1 px-2 py-0.5 text-xs text-gray-300 border border-gray-700 hover:border-gray-500 hover:text-white disabled:opacity-50">
          {isUploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  );
};
