import type { User } from '@supabase/supabase-js'
import { useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import OwnerSidebar from './OwnerSidebar'

const assetRoot = '/images/owner-portal'

interface OwnerReportsProps {
  onLogout: () => void
  onNavigate: (page: string) => void
  user: User
}

/** Read-only Agency Owner report presentation reconstructed from Figma node 10:3361. */
export default function OwnerReports({ onLogout, onNavigate, user }: OwnerReportsProps) {
  const { data: analytics, isLoading, isError } = useAnalyticsDashboard()
  const clients = analytics?.client_drilldown ?? []
  const generatedOn = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="flex min-h-dvh flex-col bg-[#f5f5f5] font-sans text-[#0d0d0d] md:flex-row">
      <OwnerSidebar activePage="Reports" onLogout={onLogout} onNavigate={onNavigate} user={user} />

      <main className="min-w-0 flex-1 px-4 pb-12 pt-7 sm:px-8 md:px-10 md:pt-10">
        <div className="mx-auto max-w-[1120px]">
          <div className="flex h-8 items-center justify-end">
            <button type="button" aria-label="View notifications" className="flex h-8 w-8 items-center justify-center">
              <img src={`${assetRoot}/bell.svg`} alt="" className="h-[22px] w-[22px] object-contain" />
            </button>
          </div>

          <header className="mt-6">
            <h1 className="text-2xl font-medium tracking-[-0.02em] sm:text-[28px]">Reports</h1>
            <p className="mt-1 text-sm text-[#525252]">Executive Operations Report — agency analytics overview</p>
          </header>

          <section aria-label="Report filters" className="mt-6 flex flex-wrap items-center gap-3 rounded-[14px] bg-white p-[18px] shadow-[0_4px_16px_rgba(0,0,0,0.05)]">
            <label className="sr-only" htmlFor="owner-report-period">Reporting period</label>
            <select id="owner-report-period" disabled defaultValue="Current snapshot" className="h-[46px] min-w-[180px] rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#262626] disabled:cursor-not-allowed disabled:opacity-100">
              <option>Current snapshot</option>
            </select>
            <label className="sr-only" htmlFor="owner-report-clients">Clients</label>
            <select id="owner-report-clients" disabled defaultValue="All clients" className="h-[46px] min-w-[150px] rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#262626] disabled:cursor-not-allowed disabled:opacity-100">
              <option>All clients</option>
            </select>
            <label className="sr-only" htmlFor="owner-report-frequency">Frequency</label>
            <select id="owner-report-frequency" disabled defaultValue="Monthly" className="h-[46px] min-w-[132px] rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#262626] disabled:cursor-not-allowed disabled:opacity-100">
              <option>Monthly</option>
            </select>
            <button type="button" disabled aria-describedby="owner-export-note" className="ml-auto h-[46px] rounded-[10px] bg-[#f54a00] px-5 text-[13px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-100">
              Generate PDF
            </button>
            <p id="owner-export-note" className="w-full text-[11px] text-[#737373]">Filters and PDF export are not available in this read-only report view.</p>
          </section>

          <article className="mt-6 overflow-hidden rounded-[4px] border border-[#e2e8f0] bg-white px-5 py-10 shadow-[0_4px_16px_rgba(0,0,0,0.06)] sm:px-10 md:px-12">
            <header className="border-b border-[#eeeeee] pb-7">
              <p className="text-[13px] font-semibold tracking-[0.09em] text-[#f54a00]">TMJ MANPOWER SERVICES</p>
              <h2 className="mt-2 text-[25px] font-medium tracking-[-0.02em]">Executive Operations Report</h2>
              <p className="mt-1 text-[13px] text-[#525252]">Reporting period: Current analytics snapshot</p>
              <div className="mt-5 grid gap-2 text-[12px] text-[#525252] sm:grid-cols-2">
                <p>Generated from authorized Agency Owner analytics</p>
                <p className="sm:text-right">Date generated: {generatedOn}</p>
              </div>
            </header>

            <section aria-labelledby="owner-executive-summary" className="pt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="owner-executive-summary" className="text-[18px] font-medium">Executive Summary</h3>
                {isError && <p role="alert" className="text-[12px] text-[#b42318]">Analytics could not be loaded.</p>}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Active Workers', analytics ? String(analytics.active_workers) : isLoading ? '…' : '—'],
                  ['Active Factories', analytics ? String(analytics.total_active_factories) : isLoading ? '…' : '—'],
                  ['Urgent Alerts', analytics ? String(analytics.urgent_alerts) : isLoading ? '…' : '—'],
                  ['Contracts in 30–60 days', analytics ? String(analytics.upcoming_renewals.length) : isLoading ? '…' : '—'],
                  ['Clients with active workers', analytics ? String(clients.length) : isLoading ? '…' : '—'],
                  ['Recent history entries', analytics ? String(analytics.recent_history.length) : isLoading ? '…' : '—'],
                  ['Recruitment data', '—'],
                  ['Compliance detail', '—'],
                ].map(([label, value]) => (
                  <div key={label} className="min-h-20 rounded-[10px] bg-[#f9f9f9] px-4 py-3.5">
                    <p className="text-[12px] text-[#525252]">{label}</p>
                    <p className="mt-2 text-[22px] font-medium leading-none">{value}</p>
                    {(label === 'Recruitment data' || label === 'Compliance detail') && <p className="mt-1 text-[10px] text-[#737373]">Not in this analytics feed</p>}
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="owner-client-summary" className="mt-9">
              <h3 id="owner-client-summary" className="text-[18px] font-medium">Client Summary</h3>
              <p className="mt-1 text-[12px] text-[#525252]">Active workers by client from the current agency analytics snapshot.</p>
              <div className="mt-4 overflow-x-auto rounded-[10px] border border-[#eeeeee]">
                <table className="min-w-[560px] w-full border-collapse text-left">
                  <thead className="bg-[#fafafa] text-[11px] font-medium uppercase tracking-[0.02em] text-[#525252]">
                    <tr>
                      <th scope="col" className="px-4 py-3">Client</th>
                      <th scope="col" className="px-4 py-3 text-right">Active Workers</th>
                      <th scope="col" className="px-4 py-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eeeeee] text-[13px] text-[#262626]">
                    {clients.slice(0, 8).map((client) => (
                      <tr key={client.name}>
                        <th scope="row" className="px-4 py-3.5 font-medium">{client.name}</th>
                        <td className="px-4 py-3.5 text-right tabular-nums">{client.worker_count}</td>
                        <td className="px-4 py-3.5 text-[#525252]">Deployment analytics</td>
                      </tr>
                    ))}
                    {clients.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-[#737373]">{isLoading ? 'Loading client summary…' : 'No active client deployment data is available.'}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </article>
        </div>
      </main>
    </div>
  )
}
