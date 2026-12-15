import React, { useCallback, useRef, useState } from 'react';

const UploadDropzone = ({ file, onFileSelect, disabled }) => {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const validateAndSelect = useCallback(
    (selectedFile) => {
      if (!selectedFile) return;

      if (selectedFile.type !== 'application/pdf' && !selectedFile.name.toLowerCase().endsWith('.pdf')) {
        onFileSelect(null, 'Only PDF files are accepted');
        return;
      }

      if (selectedFile.size > 4 * 1024 * 1024) {
        onFileSelect(null, 'File must be under 4 MB');
        return;
      }

      onFileSelect(selectedFile, null);
    },
    [onFileSelect]
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;
      const dropped = e.dataTransfer.files?.[0];
      validateAndSelect(dropped);
    },
    [disabled, validateAndSelect]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 transition-colors ${
        disabled
          ? 'cursor-not-allowed border-gray-200 bg-gray-50 opacity-60'
          : isDragging
            ? 'border-brand-500 bg-brand-50'
            : 'border-gray-300 bg-white hover:border-brand-400 hover:bg-brand-50/30'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        disabled={disabled}
        onChange={(e) => validateAndSelect(e.target.files?.[0])}
      />
      <svg
        className="mb-3 h-10 w-10 text-gray-400"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
        />
      </svg>
      {file ? (
        <>
          <p className="text-sm font-medium text-brand-600">{file.name}</p>
          <p className="mt-1 text-xs text-gray-500">
            {(file.size / 1024).toFixed(1)} KB — click or drop to replace
          </p>
        </>
      ) : (
        <>
          <p className="text-sm font-medium text-gray-700">
            Drag & drop your resume PDF here
          </p>
          <p className="mt-1 text-xs text-gray-500">or click to browse (max 4 MB)</p>
        </>
      )}
    </div>
  );
};

export default UploadDropzone;
