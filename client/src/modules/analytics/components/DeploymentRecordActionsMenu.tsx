const editIcon = '/images/deployment-records-4538/edit.svg'
const extendIcon = '/images/deployment-records-4538/extend.svg'
const archiveIcon = '/images/deployment-records-4538/archive-action.svg'

interface DeploymentRecordActionsMenuProps {
  workerLabel: string
  canExtend: boolean
  /** Open above the trigger so the last table row's menu is not clipped by the scroll container. */
  openUp?: boolean
  onEdit: () => void
  onExtend: () => void
  onArchive: () => void
}

export default function DeploymentRecordActionsMenu({ workerLabel, canExtend, openUp, onEdit, onExtend, onArchive }: DeploymentRecordActionsMenuProps) {
  return (
    <div role="menu" aria-label={`Actions for ${workerLabel}`} className={`tmj-dr-actions-menu${openUp ? ' is-up' : ''} absolute right-0 top-9 z-30 flex w-[168px] flex-col gap-1 rounded-[10px] border border-[#e2e8f0] bg-white p-2.5 shadow-[0_6px_16px_-2px_rgba(0,0,0,0.14)]`}>
      <button type="button" role="menuitem" onClick={onEdit} className="tmj-dr-actions-menu__item flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-black hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
        <img src={editIcon} alt="" className="h-[15px] w-[15px]" />
        Edit Record
      </button>
      {canExtend && (
        <button type="button" role="menuitem" onClick={onExtend} className="tmj-dr-actions-menu__item flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-black hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-[#f54a00]">
          <img src={extendIcon} alt="" className="h-[15px] w-[15px]" />
          Extend Contract
        </button>
      )}
      <button type="button" role="menuitem" onClick={onArchive} className="tmj-dr-actions-menu__item is-destructive flex h-9 items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-[#d4161c] hover:bg-[#fef2f2] focus-visible:outline-2 focus-visible:outline-[#d4161c]">
        <img src={archiveIcon} alt="" className="h-[15px] w-[15px]" />
        Archive Record
      </button>
    </div>
  )
}
