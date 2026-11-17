import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps {
  children: ReactNode
  variant?: 'default' | 'outline'
  className?: string
}

export default function Card({ children, variant = 'default', className }: CardProps) {
  return (
    <div
      className={cn(
        "font-sans rounded-default transition-all p-6",
        variant === 'default'
          ? "bg-primary text-primary-foreground shadow-lg"
          : "border border-primary bg-transparent shadow-none",
        className
      )}
    >
      {children}
    </div>
  )
}
