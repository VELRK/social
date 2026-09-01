'use client';

import { Upload } from 'lucide-react';

export function FileUploader({
  accept,
  onFile,
  onFiles,
  label = 'Choose file',
  busy,
  multiple,
}: {
  accept?: string;
  onFile?: (file: File) => void;
  onFiles?: (files: File[]) => void;
  label?: string;
  busy?: boolean;
  multiple?: boolean;
}) {
  return (
    <label className={`file-uploader ${busy ? 'is-busy' : ''}`}>
      <Upload size={16} />
      <span>{busy ? 'Uploading…' : label}</span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (!files.length) return;
          onFiles?.(files);
          files.forEach((file) => onFile?.(file));
        }}
      />
    </label>
  );
}
