import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

const dropdownIcon = '/images/deployment-records-4538/dropdown.svg'

interface SelectOption {
  value: string
  label: string
}

interface DeploymentRecordSelectProps {
  label: string
  value: string
  options: SelectOption[]
  placeholder: string
  required?: boolean
  onChange: (value: string) => void
}

export default function DeploymentRecordSelect({ label, value, options, placeholder, required, onChange }: DeploymentRecordSelectProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listboxId = useId()
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [open])

  // On open, move focus to the selected option (or the first one) so arrow keys work at once.
  useEffect(() => {
    if (!open) return
    const list = rootRef.current?.querySelectorAll<HTMLElement>('[role="option"]')
    ;(rootRef.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ?? list?.[0])?.focus()
  }, [open])

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = [...(rootRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
    const index = list.indexOf(document.activeElement as HTMLElement)
    const move = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: list.length - 1 }[event.key]
    if (move !== undefined) {
      event.preventDefault()
      list[(move + list.length) % list.length]?.focus()
    } else if (event.key === 'Tab') {
      event.preventDefault()
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  return (
    <div
      ref={rootRef}
      className="tmj-dr-select relative flex min-w-0 flex-col gap-1.5"
      onKeyDown={(event) => {
        // With the list open, Escape closes only the list, not the surrounding dialog (and its form).
        if (event.key !== 'Escape' || !open) return
        event.stopPropagation()
        setOpen(false)
        buttonRef.current?.focus()
      }}
    >
      <span className="tmj-dr-select__label text-[13px] font-medium text-black">{label}</span>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-required={required}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className="tmj-dr-select__trigger flex h-[42px] w-full items-center justify-between rounded-lg border border-[#e2e8f0] bg-white px-3 text-left text-sm text-[#525252] outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <img src={dropdownIcon} alt="" className={`tmj-dr-select__icon h-4 w-4 shrink-0 transition-transform ${open ? 'is-open rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={listboxId} role="listbox" aria-label={label} onKeyDown={handleListKeyDown} className="tmj-dr-select__menu absolute left-0 top-[70px] z-30 flex max-h-[240px] w-full min-w-[222px] flex-col gap-1.5 overflow-y-auto rounded-[10px] border border-[#e2e8f0] bg-white p-1.5 shadow-[0_8px_20px_-2px_rgba(0,0,0,0.16)]">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
                buttonRef.current?.focus()
              }}
              className={`tmj-dr-select__option min-h-[30px] rounded-md px-2.5 py-1.5 text-left text-[13px] ${option.value === value ? 'is-selected bg-[#feefe9] font-medium text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {required && <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => undefined} className="pointer-events-none absolute h-px w-px opacity-0" />}
    </div>
  )
}
