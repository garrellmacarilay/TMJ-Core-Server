import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface AlertBannerProps {
  variant?: 'error' | 'success' | 'warning' | 'info'
  message: string
  onDismiss?: () => void
  className?: string
}

const styles = {
  error: 'bg-red-50 border-red-200 text-red-600 dark:bg-red-950/20 dark:border-red-900/50 dark:text-red-400',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-400',
  warning: 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/50 dark:text-amber-400',
  info: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900/50 dark:text-blue-400',
}

export default function AlertBanner({ variant = 'error', message, onDismiss, className }: AlertBannerProps) {
  return (
    <div className={cn(styles[variant], 'border rounded-lg p-3 text-sm font-medium mb-4 animate-slide-in', className)}>
      <div className="flex items-start justify-between gap-2">
        <span>{message}</span>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="shrink-0 hover:opacity-70" aria-label="Dismiss">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}