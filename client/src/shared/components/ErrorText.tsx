import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface ErrorTextProps {
  children?: ReactNode
  className?: string
}

export default function ErrorText({ children, className }: ErrorTextProps) {
  if (!children) return null
  return (
    <p className={cn('mt-1 text-xs text-red-600 dark:text-red-400', className)}>
      {children}
    </p>
  )
}