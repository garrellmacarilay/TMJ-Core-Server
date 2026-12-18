import { useQuery } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { fetchOwnerContractRenewals } from '@/modules/employees/api/hr.api'
import AppSidebar from '@/shared/components/AppSidebar'
import type { PortalRole } from '@/shared/navigation/navigation'
const contractDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

interface ContractRenewalsProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
  /** contracts:view roles; the parent Dashboard stays active in each role's own navigation. */
  role?: PortalRole
}

/** Read-only drill-down for contracts ending in 30–60 days (Owner, HR Manager, HR Staff). */
export default function ContractRenewals({ user, onLogout, onNavigate, role = 'Owner' }: ContractRenewalsProps) {
  const isOwner = role === 'Owner'
  const {
    data: renewals = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['contract-renewals'],
    queryFn: async () => {
      const result = await fetchOwnerContractRenewals()
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to load contract renewals')
      }
      return result.data
    },
    staleTime: 60_000,
  })

  return (
    <div className="owner-portal owner-renewals max-lg:flex-col">
      <AppSidebar role={role} activePage="Dashboard" onLogout={onLogout} onNavigate={onNavigate} user={user} />

      <main className="owner-main" data-role={role}>
        <div className="owner-inner">
          <header className="owner-renewals__header">
            <button
              type="button"
              onClick={() => onNavigate('Dashboard')}
              aria-label="Back to dashboard"
              className={`${isOwner ? 'size-11 rounded-[10px]' : 'h-10 w-10 rounded-full'} flex shrink-0 items-center justify-center border border-[#e2e8f0] bg-white transition-colors hover:bg-[#fafafa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f54a00] focus-visible:ring-offset-2 active:scale-[0.97]`}
            >
              {isOwner ? <img src="/images/owner-account/back.svg" width="18" height="18" alt="" /> : <span aria-hidden="true" className="text-lg leading-none">←</span>}
            </button>
            <div className="min-w-0">
              <h1 id="contract-renewals-heading" className="text-[24px] font-medium leading-tight sm:text-[26px]">Contract Renewals</h1>
              <p className="mt-1 text-[13px] text-[#525252]">Workers whose contracts are expiring soon</p>
            </div>
          </header>

          <section aria-labelledby="contract-renewals-heading" className="owner-renewals__table-card">
            {isError ? (
              <div role="alert" className="flex min-h-48 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                <p className="text-sm font-medium text-[#b42318]">Contract renewals could not be loaded.</p>
                <p className="max-w-lg text-[13px] text-[#525252]">{error instanceof Error ? error.message : 'Please try again.'}</p>
                <button type="button" onClick={() => refetch()} className="rounded-lg bg-[#f54a00] px-4 py-2 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f54a00] focus-visible:ring-offset-2 active:scale-[0.97]">
                  Try again
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto" aria-live="polite">
                <table className="w-full min-w-[720px] border-collapse text-left">
                  <thead className="bg-[#fafafa] text-[11px] font-medium uppercase tracking-[0.02em] text-[#525252]">
                    <tr>
                      <th scope="col" className="w-[32%] px-6 py-3.5">Employee</th>
                      <th scope="col" className="w-[32%] px-6 py-3.5">Client</th>
                      <th scope="col" className="w-[20%] px-6 py-3.5">{isOwner ? 'Contract Ends' : 'Contract End'}</th>
                      <th scope="col" className="w-[16%] px-6 py-3.5 text-right">{isOwner ? 'Days Left' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eeeeee]">
                    {isLoading && (
                      <tr>
                        <td colSpan={4} className="h-40 px-6 text-center text-sm text-[#525252]">Loading contract renewals…</td>
                      </tr>
                    )}
                    {!isLoading && renewals.length === 0 && (
                      <tr>
                        <td colSpan={4} className="h-40 px-6 text-center text-sm text-[#525252]">No contracts are expiring in the next 30–60 days.</td>
                      </tr>
                    )}
                    {renewals.map((renewal) => (
                      <tr key={`${renewal.employee_id}-${renewal.contract_end}`} className="h-[66px]">
                        <th scope="row" className="px-6 py-3 font-normal">
                          <span className="flex flex-col gap-0.5">
                            <span className="text-[13px] font-medium text-[#0d0d0d]">{renewal.worker_name}</span>
                            <span className="text-[11px] text-[#737373]">{renewal.employee_no}</span>
                          </span>
                        </th>
                        <td className="px-6 py-3 text-[13px] text-[#262626]">{renewal.company_name || 'Unassigned'}</td>
                        <td className="px-6 py-3 text-[13px] tabular-nums text-[#262626]">
                          {contractDateFormatter.format(new Date(`${renewal.contract_end}T00:00:00`))}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <span className="inline-flex min-w-[66px] justify-center rounded-lg bg-[#feefe9] px-2.5 py-1.5 text-[11px] font-medium tabular-nums text-[#f54a00]">
                            {renewal.days_remaining} {renewal.days_remaining === 1 ? 'day' : 'days'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
