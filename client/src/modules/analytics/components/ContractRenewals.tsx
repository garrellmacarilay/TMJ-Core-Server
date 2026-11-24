import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { fetchOwnerContractRenewals } from '@/modules/employees/api/hr.api'

const assetRoot = '/images/archived-workers-4041'
const contractDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const navigation = [
  ['Dashboard', `${assetRoot}/dashboard.svg`],
  ['Deployment Records', `${assetRoot}/deployment.svg`],
  ['User Accounts', `${assetRoot}/accounts.svg`],
  ['Reports', `${assetRoot}/reports.svg`],
]

interface ContractRenewalsProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

/** Read-only Agency Owner drill-down for contracts ending in 30–60 days. */
export default function ContractRenewals({ user, onLogout, onNavigate }: ContractRenewalsProps) {
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'Agency Owner')

  const {
    data: renewals = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['owner-contract-renewals'],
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
    <div className="flex min-h-dvh flex-col bg-[#f5f5f5] font-sans text-[#0d0d0d] md:flex-row">
      <aside
        className={`${collapsed ? 'md:w-[80px]' : 'md:w-[240px]'} relative flex w-full shrink-0 flex-col gap-3 border-b border-[#e2e8f0] bg-white px-4 py-3 transition-[width] duration-200 md:min-h-dvh md:gap-2 md:border-b-0 md:border-r md:py-6`}
      >
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-2 pl-1 md:pb-3 md:pl-3">
          <img src={`${assetRoot}/logo.png`} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>

        <nav className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0" aria-label="Main navigation">
          {navigation.map(([label, icon]) => (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(label)}
              className={`flex h-11 shrink-0 items-center gap-3 overflow-hidden rounded-lg p-3 text-left transition-colors md:w-full ${label === 'Dashboard' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
              aria-current={label === 'Dashboard' ? 'page' : undefined}
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
            </button>
          ))}
        </nav>

        <div className="hidden flex-1 md:block" />
        <button type="button" onClick={onLogout} className="hidden h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8] md:flex">
          <img src={`${assetRoot}/profile.png`} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && (
            <span className="flex min-w-0 flex-col whitespace-nowrap">
              <strong className="truncate text-[13px] font-medium">{displayName}</strong>
              <span className="text-[11px] text-[#525252]">Agency Owner</span>
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute right-[-16px] top-8 hidden h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] md:flex"
        >
          <img src={`${assetRoot}/collapse.svg`} alt="" className={`h-3.5 w-3.5 object-contain transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-12 pt-7 sm:px-8 md:px-10 md:pt-10">
        <div className="mx-auto max-w-[1120px]">
          <header className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('Dashboard')}
              aria-label="Back to dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e2e8f0] bg-white transition-colors hover:bg-[#fafafa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f54a00] focus-visible:ring-offset-2 active:scale-[0.97]"
            >
              <img src={`${assetRoot}/back.svg`} alt="" className="h-[18px] w-[18px]" />
            </button>
            <div className="min-w-0">
              <h1 id="contract-renewals-heading" className="text-[24px] font-medium leading-tight sm:text-[26px]">Contract Renewals</h1>
              <p className="mt-1 text-[13px] text-[#525252]">Workers whose contracts are expiring soon</p>
            </div>
          </header>

          <section aria-labelledby="contract-renewals-heading" className="mt-6 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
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
                      <th scope="col" className="w-[20%] px-6 py-3.5">Contract End</th>
                      <th scope="col" className="w-[16%] px-6 py-3.5 text-right">Status</th>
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
