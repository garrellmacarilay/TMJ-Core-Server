import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import OwnerNotificationsModal from './OwnerNotificationsModal'
import AppSidebar from '@/shared/components/AppSidebar'
import { downloadCsv } from '@/shared/utils/exportCsv'

const assetRoot = '/images/owner-portal'

interface OwnerReportsProps {
  onLogout: () => void
  onNavigate: (page: string) => void
  role?: 'HR Manager' | 'Owner'
  user: User
}

/** Shared read-only executive report; Owner styling follows Figma node 10:3361. */
export default function OwnerReports({ onLogout, onNavigate, role = 'Owner', user }: OwnerReportsProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsTrigger = useRef<HTMLButtonElement>(null)
  const { data: analytics, isLoading, isError } = useAnalyticsDashboard()
  const [clientFilter, setClientFilter] = useState('')
  const allClients = analytics?.client_drilldown ?? []
  const clients = clientFilter ? allClients.filter((client) => client.name === clientFilter) : allClients
  const renewals = (analytics?.upcoming_renewals ?? [])
    .filter((renewal) => !clientFilter || renewal.company_name === clientFilter)
  const stamp = new Date().toISOString().slice(0, 10)

  const exportCsv = () => {
    downloadCsv(`TMJ-Report-Client-Summary-${stamp}`, ['Client', 'Active Workers'], clients, (row) => [row.name, row.worker_count])
    downloadCsv(
      `TMJ-Report-Contract-Renewals-${stamp}`,
      ['Employee No.', 'Worker', 'Client', 'Contract End', 'Days Remaining'],
      renewals,
      (row) => [row.employee_no, row.worker_name, row.company_name ?? '', row.contract_end.slice(0, 10), row.days_remaining],
    )
  }
  const generatedOn = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="owner-portal owner-reports max-lg:flex-col">
      <AppSidebar role={role} activePage="Reports" onLogout={onLogout} onNavigate={onNavigate} user={user} />

      <main className="owner-main">
        <div className="owner-inner">
          <div className="owner-topbar">
            <button
              ref={notificationsTrigger}
              type="button"
              aria-label="View notifications"
              aria-haspopup="dialog"
              aria-expanded={notificationsOpen}
              aria-controls={notificationsOpen ? 'owner-notifications-modal' : undefined}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="flex h-8 w-8 items-center justify-center"
            >
              <img src={`${assetRoot}/bell.svg`} alt="" className="h-[22px] w-[22px] object-contain" />
            </button>
          </div>

          <header className="owner-page-header owner-page-header--stacked">
            <h1 className="text-2xl font-medium tracking-[-0.02em] sm:text-[28px]">Reports</h1>
            <p className="mt-1 text-sm text-[#525252]">Executive Operations Report — agency analytics overview</p>
          </header>

          <section aria-label="Report filters" className="owner-report-filters">
            <label className="sr-only" htmlFor="owner-report-period">Reporting period</label>
            <select id="owner-report-period" disabled defaultValue="Current snapshot" aria-describedby="owner-export-note" className="h-[46px] min-w-[180px] rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#262626] disabled:cursor-not-allowed disabled:opacity-100">
              <option>Current snapshot</option>
            </select>
            <label className="sr-only" htmlFor="owner-report-clients">Clients</label>
            <select
              id="owner-report-clients"
              value={clientFilter}
              onChange={(event) => setClientFilter(event.target.value)}
              disabled={allClients.length === 0}
              className="h-[46px] min-w-[150px] rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#262626]"
            >
              <option value="">All clients</option>
              {allClients.map((client) => <option key={client.name} value={client.name}>{client.name}</option>)}
            </select>
            <button type="button" onClick={exportCsv} disabled={!analytics} className="ml-auto h-[46px] rounded-[10px] border border-[#e2e8f0] bg-white px-5 text-[13px] font-medium text-[#262626] hover:bg-[#f8f8f8] disabled:opacity-50">
              Export CSV
            </button>
            <button type="button" onClick={() => window.print()} disabled={!analytics} className="h-[46px] rounded-[10px] bg-[#f54a00] px-5 text-[13px] font-medium text-white hover:bg-[#d43f00] disabled:opacity-50">
              Generate PDF
            </button>
            <p id="owner-export-note" className="w-full text-[11px] text-[#737373]">The analytics feed is a current snapshot, so there is no date range to filter. Generate PDF opens the browser's print dialog; choose "Save as PDF".</p>
          </section>

          <article className="owner-report-preview">
            <header className="border-b border-[#eeeeee] pb-7">
              <p className="text-[13px] font-semibold tracking-[0.09em] text-[#f54a00]">TMJ MANPOWER SERVICES</p>
              <h2 className="mt-2 text-[25px] font-medium tracking-[-0.02em]">Executive Operations Report</h2>
              <p className="mt-1 text-[13px] text-[#525252]">Reporting period: Current analytics snapshot{clientFilter ? ` · Client: ${clientFilter}` : ''}</p>
              <div className="mt-5 grid gap-2 text-[12px] text-[#525252] sm:grid-cols-2">
                <p>Generated from authorized {role === 'Owner' ? 'Agency Owner' : 'HR Manager'} analytics</p>
                <p className="sm:text-right">Date generated: {generatedOn}</p>
              </div>
            </header>

            <section aria-labelledby="owner-executive-summary" className="pt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="owner-executive-summary" className="text-[18px] font-medium">Executive Summary</h3>
                {isError && <p role="alert" className="text-[12px] text-[#b42318]">Analytics could not be loaded.</p>}
              </div>
              <div className="owner-report-summary-grid">
                {[
                  // A client filter narrows the tiles it can; agency-wide-only figures say so.
                  ['Active Workers', analytics ? String(clientFilter ? clients.reduce((sum, client) => sum + client.worker_count, 0) : analytics.active_workers) : isLoading ? '…' : '—'],
                  ['Active Factories', analytics ? String(clientFilter ? clients.length : analytics.total_active_factories) : isLoading ? '…' : '—'],
                  [clientFilter ? 'Urgent Alerts (all clients)' : 'Urgent Alerts', analytics ? String(analytics.urgent_alerts) : isLoading ? '…' : '—'],
                  ['Contracts in 30–60 days', analytics ? String(renewals.length) : isLoading ? '…' : '—'],
                  ['Clients with active workers', analytics ? String(clients.length) : isLoading ? '…' : '—'],
                  [clientFilter ? 'Recent history entries (all clients)' : 'Recent history entries', analytics ? String(analytics.recent_history.length) : isLoading ? '…' : '—'],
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
                    {clients.map((client) => (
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

            <section aria-labelledby="owner-renewal-summary" className="mt-9">
              <h3 id="owner-renewal-summary" className="text-[18px] font-medium">Contracts Ending in 30–60 Days</h3>
              <p className="mt-1 text-[12px] text-[#525252]">Active deployments whose contract end date falls 30 to 60 days from today.</p>
              <div className="mt-4 overflow-x-auto rounded-[10px] border border-[#eeeeee]">
                <table className="min-w-[620px] w-full border-collapse text-left">
                  <thead className="bg-[#fafafa] text-[11px] font-medium uppercase tracking-[0.02em] text-[#525252]">
                    <tr>
                      <th scope="col" className="px-4 py-3">Worker</th>
                      <th scope="col" className="px-4 py-3">Client</th>
                      <th scope="col" className="px-4 py-3">Contract End</th>
                      <th scope="col" className="px-4 py-3 text-right">Days Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eeeeee] text-[13px] text-[#262626]">
                    {renewals.map((renewal) => (
                      <tr key={`${renewal.employee_id}-${renewal.contract_end}`}>
                        <th scope="row" className="px-4 py-3.5 font-medium">{renewal.worker_name}<span className="block text-[11px] font-normal text-[#737373]">{renewal.employee_no}</span></th>
                        <td className="px-4 py-3.5">{renewal.company_name || 'Unassigned'}</td>
                        <td className="px-4 py-3.5">{renewal.contract_end.slice(0, 10)}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{renewal.days_remaining}</td>
                      </tr>
                    ))}
                    {renewals.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-[#737373]">{isLoading ? 'Loading contract renewals…' : 'No contracts end in the next 30–60 days.'}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </article>
        </div>
      </main>
      {notificationsOpen && <OwnerNotificationsModal anchorRef={notificationsTrigger} onClose={() => setNotificationsOpen(false)} />}
    </div>
  )
}
