const regularIcon = '/images/deployment-records-4538/regular.svg'
const doneIcon = '/images/deployment-records-4538/done.svg'
const pendingIcon = '/images/deployment-records-4538/pending.svg'
const traineeIcon = '/images/deployment-records-4538/trainee.svg'
const failedIcon = '/images/deployment-records-4538/failed.svg'

/** US-4.2: compliance badges are derived server-side (Compliant / Pending /
 *  At Risk / Failed) and rendered here; the list no longer guesses. */
export default function StatusPill({ type, value, staff = false }: { type: 'deployment' | 'compliance'; value: string; staff?: boolean }) {
  const config = type === 'deployment'
    ? ({ Regular: [regularIcon, 'text-[#0f66c7]'], Trainee: [traineeIcon, 'text-[#088078]'], Ended: [pendingIcon, 'text-[#6b6b70]'] } as Record<string, [string, string]>)[value] ?? [pendingIcon, 'text-[#6b6b70]']
    : {
        Compliant: [doneIcon, 'text-[#17a34a]'],
        Pending: [pendingIcon, 'text-[#6b6b70]'],
        'At Risk': [pendingIcon, 'text-[#d97706]'],
        Failed: [failedIcon, 'text-[#db2626]'],
      }[value as string] ?? [pendingIcon, 'text-[#6b6b70]']
  const staffIcon = { Regular: 'regular', Compliant: 'done', Failed: 'failed' }[value]
  const icon = staff && staffIcon ? `/images/staff-records-5203/${staffIcon}.svg` : config[0]
  return (
    <span className="tmj-dr-pill inline-flex h-[37px] w-[120px] items-center justify-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-sm font-medium">
      <img src={icon} alt="" className={`tmj-dr-pill__icon h-4 w-4 ${value === 'Pending' ? (staff ? 'motion-safe:animate-[spin_1s_linear_infinite]' : 'animate-[spin_2s_linear_infinite]') : ''}`} />
      <span className={config[1]}>{staff && value === 'Compliant' ? 'Done' : value}</span>
    </span>
  )
}
