import UploadButton from './UploadButton';
import type { FileUpload } from './useFileUpload';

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

export const UploadableUrlField = ({label, value, onChange, accept, upload}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  accept: string;
  upload: FileUpload;
}) => (
  <Field label={label} trailing={<UploadButton accept={accept} isUploading={upload.isUploading} onPick={upload.upload} />}>
    <FieldInput type="text" value={value} onChange={(e) => onChange(e.target.value)} />
  </Field>
);
