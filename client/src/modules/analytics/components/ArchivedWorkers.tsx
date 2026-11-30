import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useHrRecords, useRestoreHrRecord } from '@/modules/employees/hooks/useHrRecords'
import AlertBanner from '@/shared/components/AlertBanner'
import ProfileMenu from '@/shared/components/ProfileMenu'
import './ArchivedWorkers.css'

const assets = '/images/archived-workers-4041'
const navigation = [
  ['Dashboard', `${assets}/dashboard.svg`],
  ['Deployment Records', `${assets}/deployment.svg`],
  ['User Accounts', `${assets}/accounts.svg`],
  ['Reports', `${assets}/reports.svg`],
] as const
const archivedDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

interface ArchivedWorkersProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function ArchivedWorkers({ user, onLogout, onNavigate }: ArchivedWorkersProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [restoreNotice, setRestoreNotice] = useState<{ variant: 'success' | 'error'; message: string } | null>(null)
  const { data, isLoading, isError, refetch } = useHrRecords({ archived: true, limit: 1000 })
  const restore = useRestoreHrRecord()
  const archivedRecords = data?.data ?? []

  const handleRestore = (employeeId: string, workerName: string) => {
    setRestoreNotice(null)
    restore.mutate(employeeId, {
      onSuccess: () => setRestoreNotice({ variant: 'success', message: `${workerName} was restored. Edit their record to assign a new deployment.` }),
      onError: (error) => setRestoreNotice({ variant: 'error', message: error.message }),
    })
  }
  const displayName = user.user_metadata?.full_name || 'Carlo Ramirez'

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-black">
      <aside
        style={collapsed ? { width: 80 } : undefined}
        className="archived-workers-sidebar relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200"
      >
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={`${assets}/logo.png`} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="archived-workers-sidebar-label whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>

        <nav className="flex flex-col gap-1" aria-label="HR Manager navigation">
          {navigation.map(([label, icon]) => (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(label)}
              aria-current={label === 'Deployment Records' ? 'page' : undefined}
              className="flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left text-black hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="archived-workers-sidebar-label whitespace-nowrap text-sm font-normal">{label}</span>}
            </button>
          ))}
        </nav>

        <div className="flex-1" />
        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]">
          <img src={`${assets}/profile.png`} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && (
            <span className="archived-workers-profile-label flex-col whitespace-nowrap">
              <strong className="text-[13px] font-medium">{displayName}</strong>
              <span className="text-[11px] text-[#525252]">HR Manager</span>
            </span>
          )}
        </ProfileMenu>
        <button
          type="button"
          onClick={() => setCollapsed((current) => !current)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="archived-workers-collapse absolute right-[-22px] top-8 h-11 w-11 items-center justify-center rounded-[22px] border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
        >
          <img src={`${assets}/collapse.svg`} alt="" className={`h-3.5 w-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="archived-workers-main min-w-0 flex-1 overflow-x-hidden pb-8">
        <div className="mx-auto max-w-[1200px]">
          <header className="mb-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('Deployment Records')}
              aria-label="Back to Deployment Records"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#e2e8f0] bg-white hover:bg-[#f9f9f9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]"
            >
              <img src={`${assets}/back.svg`} alt="" className="h-[18px] w-[18px]" />
            </button>
            <div>
              <h1 className="text-[26px] font-medium leading-normal">Archived Workers</h1>
              <p className="mt-1 text-sm text-[#525252]">Soft-deleted worker records — restore anytime</p>
            </div>
          </header>

          <div aria-live="polite">
            {restoreNotice && (
              <AlertBanner
                variant={restoreNotice.variant}
                message={restoreNotice.message}
                onDismiss={() => setRestoreNotice(null)}
              />
            )}
          </div>

          <section aria-labelledby="archived-workers-heading" className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            <h2 id="archived-workers-heading" className="sr-only">Archived workers list</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1060px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-[260px]" />
                  <col className="w-[190px]" />
                  <col className="w-[170px]" />
                  <col className="w-[150px]" />
                  <col className="w-[170px]" />
                  <col className="w-[120px]" />
                </colgroup>
                <thead className="bg-[#f9f9f9] text-left text-[11px] font-medium text-[#525252]">
                  <tr className="h-12">
                    <th scope="col" className="px-6">WORKER</th>
                    <th scope="col" className="px-3">CLIENT</th>
                    <th scope="col" className="px-3">REASON</th>
                    <th scope="col" className="px-3">ARCHIVED ON</th>
                    <th scope="col" className="px-3">ARCHIVED BY</th>
                    <th scope="col" className="px-6"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && (
                    <tr>
                      <td colSpan={6} className="h-[96px] px-6 text-center text-sm text-[#525252]" role="status" aria-busy="true">
                        Loading archived workers…
                      </td>
                    </tr>
                  )}
                  {isError && (
                    <tr>
                      <td colSpan={6} className="h-[120px] px-6 text-center text-sm text-[#525252]">
                        <p>Archived workers could not be loaded.</p>
                        <button type="button" onClick={() => refetch()} className="mt-3 rounded-lg border border-[#e2e8f0] px-4 py-2 font-medium text-[#b83800] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00]">
                          Try again
                        </button>
                      </td>
                    </tr>
                  )}
                  {!isLoading && !isError && archivedRecords.length === 0 && (
                    <tr>
                      <td colSpan={6} className="h-[120px] px-6 text-center text-sm text-[#525252]" role="status">
                        No archived workers found.
                      </td>
                    </tr>
                  )}
                  {!isLoading && !isError && archivedRecords.map((record) => {
                    const workerName = [record.profile?.first_name, record.profile?.middle_name, record.profile?.last_name]
                      .filter(Boolean)
                      .join(' ') || 'Unnamed Worker'
                    const archivedOn = record.archived_at
                      ? archivedDateFormatter.format(new Date(record.archived_at))
                      : 'Not recorded'
                    const restoring = restore.isPending && restore.variables === record.employee_id

                    return (
                      <tr key={record.employee_id} className="h-[67px] border-t border-[#e2e8f0] text-[13px]">
                        <td className="px-6">
                          <strong className="block text-sm font-medium">{workerName}</strong>
                          <span className="mt-0.5 block text-xs text-[#525252]">{record.employee_no}</span>
                        </td>
                        <td className="px-3">{record.company_name || 'Not recorded'}</td>
                        <td className="px-3 text-[#525252]">{record.archive_reason || 'Not recorded'}</td>
                        <td className="px-3">{archivedOn}</td>
                        <td className="px-3 text-[#525252]">{record.archived_by_name || 'Not recorded'}</td>
                        <td className="px-6 text-right">
                          <button
                            type="button"
                            onClick={() => handleRestore(record.employee_id, workerName)}
                            disabled={restore.isPending}
                            aria-label={`Restore ${workerName}`}
                            className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 font-medium text-[#b83800] hover:bg-[#fff7f3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f54a00] disabled:opacity-60"
                          >
                            <img src={`${assets}/restore.svg`} alt="" className="h-[15px] w-[15px]" />
                            {restoring ? 'Restoring…' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
