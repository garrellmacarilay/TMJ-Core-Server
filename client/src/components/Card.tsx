import { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/ThemeContext'

interface CardProps {
  children: ReactNode
  variant?: 'default' | 'outline'
  className?: string
}

export default function Card({ children, variant = 'default', className }: CardProps) {
  const { theme } = useTheme() // Required by rule 8 to import/use if component needs colors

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
