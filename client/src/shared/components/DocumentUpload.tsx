import { ChangeEvent, DragEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface DocumentUploadProps {
  label: string
  description?: string
  accept?: string
  onFileSelect: (file: File) => void
  onFileRemove?: () => void
  uploadedFile?: File | { name: string } | null
  disabled?: boolean
  className?: string
  children?: ReactNode
}

export default function DocumentUpload({
  label,
  description,
  accept,
  onFileSelect,
  onFileRemove,
  uploadedFile,
  disabled,
  className,
  children,
}: DocumentUploadProps) {
  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    if (disabled) return
    const file = e.dataTransfer.files?.[0]
    if (file) onFileSelect(file)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onFileSelect(file)
  }

  return (
    <div className={cn('rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">{label}</p>
          {description && <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{description}</p>}
        </div>
        {children}
      </div>
      <label
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className={cn(
          'mt-3 flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors',
          disabled
            ? 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 cursor-not-allowed'
            : 'border-zinc-300 dark:border-zinc-700 hover:border-primary hover:bg-primary/5 dark:hover:bg-primary/10'
        )}
      >
        <input
          type="file"
          accept={accept}
          onChange={handleChange}
          disabled={disabled}
          className="hidden"
        />
        <svg
          className="h-7 w-7 text-zinc-400 dark:text-zinc-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
        </svg>
        {uploadedFile ? (
          <div className="mt-2 text-sm">
            <span className="font-medium text-zinc-800 dark:text-zinc-100">{uploadedFile.name}</span>
            {'size' in uploadedFile && (
              <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                ({(uploadedFile.size / 1024).toFixed(0)} KB)
              </span>
            )}
          </div>
        ) : (
          <div className="mt-2 text-sm">
            <span className="font-medium text-primary">Click to upload</span>
            <span className="text-zinc-500 dark:text-zinc-400"> or drag and drop</span>
          </div>
        )}
        {accept && (
          <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">Accepted: {accept}</p>
        )}
      </label>
      {uploadedFile && onFileRemove && (
        <button
          type="button"
          onClick={onFileRemove}
          disabled={disabled}
          className="mt-2 text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400"
        >
          Remove file
        </button>
      )}
    </div>
  )
}
