import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ReviewRowProps {
  label: string
  value?: ReactNode
  className?: string
}

export function ReviewRow({ label, value, className }: ReviewRowProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3 py-2 border-b border-zinc-100 dark:border-zinc-800 last:border-0', className)}>
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">{label}</span>
      <span className="text-sm text-zinc-800 dark:text-zinc-100 text-right break-words">
        {value || <span className="text-zinc-300 dark:text-zinc-600">—</span>}
      </span>
    </div>
  )
}

interface ReviewSectionProps {
  title: string
  children: ReactNode
  className?: string
}

export function ReviewSection({ title, children, className }: ReviewSectionProps) {
  return (
    <div className={cn('mt-4 first:mt-0', className)}>
      <h3 className="text-sm font-bold text-zinc-900 dark:text-white uppercase tracking-wide">{title}</h3>
      <div className="mt-2">{children}</div>
    </div>
  )
}