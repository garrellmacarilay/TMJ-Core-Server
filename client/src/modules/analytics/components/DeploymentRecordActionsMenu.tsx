import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'

const editIcon = '/images/deployment-records-4538/edit.svg'
const extendIcon = '/images/deployment-records-4538/extend.svg'
const archiveIcon = '/images/deployment-records-4538/archive-action.svg'

interface DeploymentRecordActionsMenuProps {
  workerLabel: string
  canExtend: boolean
  /** Viewport (fixed) position, so the table's scroll container can never clip the menu. */
  style: CSSProperties
  /** Close the menu and return focus to its trigger (Tab out of the menu). */
  onDismiss: () => void
  onEdit: () => void
  onExtend: () => void
  onArchive: () => void
}

export default function DeploymentRecordActionsMenu({ workerLabel, canExtend, style, onDismiss, onEdit, onExtend, onArchive }: DeploymentRecordActionsMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]

  // Menu-button pattern: focus moves into the menu when it opens.
  useEffect(() => { items()[0]?.focus() }, [])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items()
    const index = list.indexOf(document.activeElement as HTMLElement)
    const move = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: list.length - 1 }[event.key]
    if (move !== undefined) {
      event.preventDefault()
      list[(move + list.length) % list.length]?.focus()
    } else if (event.key === 'Tab') {
      event.preventDefault()
      onDismiss()
    }
  }

  return (
    <div ref={menuRef} role="menu" aria-label={`Actions for ${workerLabel}`} style={style} onKeyDown={handleKeyDown} className="tmj-dr-actions-menu absolute right-0 top-9 z-30 flex w-[168px] flex-col gap-1 rounded-[10px] border border-[#e2e8f0] bg-white p-2.5 shadow-[0_6px_16px_-2px_rgba(0,0,0,0.14)]">
      <button type="button" role="menuitem" tabIndex={-1} onClick={onEdit} className="tmj-dr-actions-menu__item flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-black hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
        <img src={editIcon} alt="" className="h-[15px] w-[15px]" />
        Edit Record
      </button>
      {canExtend && (
        <button type="button" role="menuitem" tabIndex={-1} onClick={onExtend} className="tmj-dr-actions-menu__item flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-black hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
          <img src={extendIcon} alt="" className="h-[15px] w-[15px]" />
          Extend Contract
        </button>
      )}
      <button type="button" role="menuitem" tabIndex={-1} onClick={onArchive} className="tmj-dr-actions-menu__item is-destructive flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-[#d4161c] hover:bg-[#fef2f2] focus-visible:outline-2 focus-visible:outline-[#d4161c]">
        <img src={archiveIcon} alt="" className="h-[15px] w-[15px]" />
        Archive Record
      </button>
    </div>
  )
}
