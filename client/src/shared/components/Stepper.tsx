import { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Step {
  label: string
  icon?: ReactNode
}

interface StepperProps {
  steps: Step[]
  currentStep: number
  onStepClick?: (index: number) => void
  className?: string
}

export default function Stepper({ steps, currentStep, onStepClick, className }: StepperProps) {
  return (
    <nav className={cn('flex items-center', className)} aria-label="Application steps">
      {steps.map((step, index) => {
        const isCompleted = index < currentStep
        const isCurrent = index === currentStep
        const isUpcoming = index > currentStep

        return (
          <div key={step.label} className="flex items-center">
            <button
              type="button"
              onClick={() => onStepClick?.(index)}
              disabled={!onStepClick}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all',
                isCompleted && 'border-primary bg-primary text-white',
                isCurrent && 'border-primary bg-white text-primary',
                isUpcoming && 'border-zinc-300 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500',
                onStepClick && 'cursor-pointer hover:opacity-80',
                !onStepClick && 'cursor-default'
              )}
              aria-current={isCurrent ? 'step' : undefined}
            >
              {isCompleted ? (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                index + 1
              )}
            </button>
            <span
              className={cn(
                'ml-2 hidden text-sm font-medium sm:inline',
                isCurrent && 'text-primary',
                isCompleted && 'text-zinc-800 dark:text-zinc-100',
                isUpcoming && 'text-zinc-400 dark:text-zinc-500'
              )}
            >
              {step.label}
            </span>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  'mx-2 h-0.5 w-8 sm:w-16',
                  isCompleted ? 'bg-primary' : 'bg-zinc-200 dark:bg-zinc-800'
                )}
              />
            )}
          </div>
        )
      })}
    </nav>
  )
}