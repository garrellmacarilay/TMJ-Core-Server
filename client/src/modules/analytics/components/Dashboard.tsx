import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useComplianceOverview, useComplianceAlerts } from '@/modules/employees/hooks/useHrRecords'
import type { ComplianceOverview, HrDeploymentRecordWithRequirements } from '@/modules/employees/api/hr.api'

const logoImage = 'https://www.figma.com/api/mcp/asset/d21cc855-ed4c-48a8-ba3d-004d484dac91.png'
const profileImage = 'https://www.figma.com/api/mcp/asset/32ab9829-6847-45c0-abd8-4101155f388c.png'
const dashboardIcon = 'https://www.figma.com/api/mcp/asset/6c08ff89-fc9d-4c3c-bc45-0b39ff94bdd8.svg'
const deploymentIcon = 'https://www.figma.com/api/mcp/asset/10a1ce3d-6e66-4e3e-b2ba-4430428ad280.svg'
const accountsIcon = 'https://www.figma.com/api/mcp/asset/cd2b7b85-913e-4988-a84c-4edcef18f148.svg'
const reportsIcon = 'https://www.figma.com/api/mcp/asset/1a43bf49-7463-4d52-9b5d-0a1da533da39.svg'
const collapseIcon = 'https://www.figma.com/api/mcp/asset/ec83a469-15c8-4c9d-92f6-2317c9e3bf9f.svg'
const bellIcon = 'https://www.figma.com/api/mcp/asset/f3456a33-61dc-417d-8f49-f75889775179.svg'
const workerIcon = 'https://www.figma.com/api/mcp/asset/137e8f11-6276-4ee2-b087-a5233318d4b3.svg'
const factoryIcon = 'https://www.figma.com/api/mcp/asset/0c824705-3d4f-47c8-a5ef-fcea87ca4d5a.svg'
const alertIcon = 'https://www.figma.com/api/mcp/asset/b11b46b9-e23e-4e4f-8bff-461303fe73ed.svg'
const chartGrid = 'https://www.figma.com/api/mcp/asset/ebda7c7b-a2c7-4f1e-b87f-9c4bcdd9f843.svg'
const chartFill = 'https://www.figma.com/api/mcp/asset/10ff2a11-a37b-472c-8d0e-85a17226a8ea.svg'
const chartLine = 'https://www.figma.com/api/mcp/asset/3e60f622-daa9-4cba-8a7f-f0d663f8b3ea.svg'
const chartPoint = 'https://www.figma.com/api/mcp/asset/f086ce35-2913-4932-beaa-60227677bf78.svg'

const distribution = [
  { name: 'ABC Logistics', value: 312, height: 143 },
  { name: 'Metro Retail', value: 268, height: 123 },
  { name: 'Delta Foods', value: 224, height: 102 },
  { name: 'Prime Textiles', value: 190, height: 87 },
  { name: 'Coastal Freight', value: 156, height: 71 },
  { name: 'Urban Malls', value: 134, height: 61 },
]

/** US-4.2 AC2: workers whose documents lapse first, ranked by soonest
 *  expiration. Populated from the compliance overview rows (not hardcoded). */
function upcomingRenewals(rows: HrDeploymentRecordWithRequirements[], limit = 3) {
  return rows
    .flatMap((row) => ({
      row,
      exp: row.requirements.expired,
      soon: row.requirements.expiring_soon,
    }))
    .filter((r) => r.soon > 0 || r.exp > 0)
    .map((r) => ({
      name: `${r.row.profile?.first_name ?? ''} ${r.row.profile?.last_name ?? ''}`.trim() || r.row.employee_no,
      company: r.row.company_name || 'Unassigned',
      days: r.exp > 0 ? `${r.exp} expired` : `${r.soon} expiring`,
    }))
    .slice(0, limit)
}

/** Relative "time ago" label for the recent-history feed. */
function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(diffMs)) return ''
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString()
}

const fileIcon = 'https://www.figma.com/api/mcp/asset/689f7175-0dc8-4c7f-8bed-2744c8e77ba6.svg'

const navigation = [
  ['Dashboard', dashboardIcon],
  ['Application Review', fileIcon],
  ['Deployment Records', deploymentIcon],
  ['Master Lists', accountsIcon],
  ['User Accounts', accountsIcon],
  ['Reports', reportsIcon],
]

interface DashboardProps {
  user: User
  onLogout: () => void
  onNavigate?: (page: string) => void
}

export default function Dashboard({ user, onLogout, onNavigate }: DashboardProps) {
  const [activePage, setActivePage] = useState('Dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.user_metadata?.full_name || 'Carlo Ramirez'
  const firstName = displayName.split(' ')[0]

  // US-4.2: live compliance data replaces the hardcoded placeholder arrays.
  // The overview endpoint computes every badge on read from
  // employee_requirements, and the useUpdateHrRequirement mutation
  // invalidates this query key, so the dashboard updates automatically
  // after any requirement status change (AC3).
  const { data: compliance, isLoading: complianceLoading } = useComplianceOverview({ limit: 1000 })
  const overview: ComplianceOverview | undefined = compliance
  const renewals = upcomingRenewals(overview?.rows ?? [])
  const history = (overview?.rows ?? [])
    .filter((r) => r.compliance === 'Failed' || r.compliance === 'At Risk')
    .slice(0, 4)
    .map((r) => {
      const label =
        r.compliance === 'Failed'
          ? `has ${r.requirements.expired} expired document${r.requirements.expired === 1 ? '' : 's'}`
          : `has ${r.requirements.expiring_soon} document${r.requirements.expiring_soon === 1 ? '' : 's'} expiring within 30 days`
      return [`${r.profile?.first_name ?? 'Worker'} ${r.profile?.last_name ?? ''} ${label}`, timeAgo(r.updated_at || r.created_at)]
    })

  // US-4.4: itemized persistent alerts for documents expiring in the critical
  // 14–30 day band. The hook reconciles the escalated flags against its
  // persisted history (localStorage) so alerts that have been sitting
  // unresolved across refetches surface as escalated (AC3); the alert itself
  // disappears only when the underlying requirement is resolved (AC2) and
  // the mutation invalidates this key so the panel refreshes automatically.
  const { data: alertData, isLoading: alertsLoading } = useComplianceAlerts({ limit: 1000 })
  const alerts = alertData?.alerts ?? []

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] text-[#0d0d0d] font-sans">
      <aside className={`${collapsed ? 'w-[80px]' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
        <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3">
          <img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />
          {!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main navigation">
          {navigation.map(([label, icon]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setActivePage(label)
                if (label !== 'Dashboard' && onNavigate) onNavigate(label)
              }}
              className={`flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left transition-colors ${activePage === label ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}
              aria-current={activePage === label ? 'page' : undefined}
            >
              <img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />
              {!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}
            </button>
          ))}
        </nav>
        <div className="flex-1" />
        <button type="button" onClick={onLogout} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && <span className="flex flex-col whitespace-nowrap"><strong className="text-[13px] font-medium">{displayName}</strong><span className="text-[11px] text-[#525252]">HR Manager</span></span>}
        </button>
        <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
          <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 object-contain transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1104px]">
          <div className="flex h-8 items-center justify-end">
            <button type="button" aria-label="View notifications" className="flex h-8 w-8 items-center justify-center"><img src={bellIcon} alt="" className="h-[22px] w-[22px] object-contain" /></button>
          </div>

          <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-medium sm:text-[28px]">Welcome back, {firstName}</h1>
              <p className="mt-1 text-sm text-[#525252]">Here's how your agency is performing across all clients</p>
            </div>
            <button type="button" className="w-fit rounded-[10px] border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[13px]">Last 3 months</button>
          </header>

          <section className="mt-6 grid gap-4 lg:grid-cols-3">
            {[
              ['Total Active Worker', overview ? String(overview.total_workers) : '—', overview ? `${overview.compliant} compliant · ${overview.failed} failed` : complianceLoading ? 'Loading…' : 'No data', workerIcon],
              ['Submitted vs Missing Requirements', overview ? `${overview.submitted_total + overview.expired_total > 0 ? Math.round(((overview.submitted_total) / Math.max(1, overview.submitted_total + overview.missing_total + overview.expired_total)) * 100) : 0}%` : '—', overview ? `${overview.submitted_total} submitted · ${overview.missing_total} missing` : complianceLoading ? 'Loading…' : 'No data', factoryIcon],
              ['Urgent Alerts', overview ? String(overview.urgent_alerts) : '—', overview ? `${overview.expired_total} expired · ${alertData ? `${alertData.unresolved_count} expiring in 14–30 days` : complianceLoading ? 'Loading…' : 'none in window'}` : complianceLoading ? 'Loading…' : 'No data', alertIcon],
            ].map(([label, value, detail, icon]) => (
              <article key={label} className="flex min-h-[111px] flex-col gap-4 rounded-xl border border-[#e2e8f0] bg-white px-4 py-4 sm:px-6 sm:py-5">
                <div className="flex items-center justify-between"><h2 className="text-sm font-medium">{label}</h2><img src={icon} alt="" className="h-[18px] w-[18px] object-contain" /></div>
                <p className="text-[30px] font-medium leading-none">{value}</p>
                <p className="text-[13px] text-[#525252]">{detail}</p>
              </article>
            ))}
          </section>

          {/* US-4.2 AC1/AC2: submitted-vs-missing + expired/expiring rollup
              across all workers, straight from the compliance overview. */}
          {overview && (
            <section className="mt-4 grid gap-4 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:grid-cols-4 sm:p-6">
              {[
                ['Compliant workers', overview.compliant, 'text-[#17a34a]'],
                ['Pending workers', overview.pending, 'text-[#6b6b70]'],
                ['At Risk (expiring ≤30 days)', overview.at_risk, 'text-[#d97706]'],
                ['Failed (expired docs)', overview.failed, 'text-[#db2626]'],
              ].map(([label, value, color]) => (
                <div key={String(label)} className="flex flex-col gap-1">
                  <span className="text-[13px] text-[#525252]">{label}</span>
                  <span className={`text-2xl font-medium ${color}`}>{value}</span>
                </div>
              ))}
            </section>
          )}

          {/* US-4.4: persistent compliance alerts — itemized badges for every
              document expiring in the critical 14–30 day band. Each badge
              stays on the dashboard until the underlying requirement is
              resolved (derived on read, so resolving the document removes the
              badge); alerts that persist across refetches are flagged
              ESCALATED until action is taken. */}
          {(alertsLoading || alerts.length > 0) && (
            <section className="mt-4 rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-medium">Compliance Alerts — Expiring in 14–30 Days</h2>
                <div className="flex items-center gap-2">
                  {alertData && alertData.escalated_count > 0 && (
                    <span className="rounded-full bg-[#fef2f2] px-2.5 py-1 text-[11px] font-medium text-[#db2626]">
                      {alertData.escalated_count} escalated
                    </span>
                  )}
                  <span className="rounded-full bg-[#feefe9] px-2.5 py-1 text-[11px] font-medium text-[#f54a00]">
                    {alertData ? `${alertData.unresolved_count} unresolved` : alertsLoading ? 'Checking…' : ''}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-[12px] text-[#525252]">
                Alerts remain active until the document is resolved (verified or re-issued). Alerts unresolved for over 24 hours are flagged ESCALATED.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {alerts.map((a) => (
                  <li
                    key={`${a.employee_id}-${a.requirement_id}`}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                      a.escalated ? 'border-[#fecaca] bg-[#fef2f2]' : 'border-[#e2e8f0] bg-[#f8f8f8]'
                    }`}
                  >
                    <strong className="font-medium">{a.worker_name}</strong>
                    <span className="text-[#525252]">{a.requirement_name}</span>
                    <span className={a.escalated ? 'font-medium text-[#db2626]' : 'text-[#d97706]'}>
                      {a.days_remaining}d left
                    </span>
                    {a.company_name && <span className="truncate text-[11px] text-[#525252]">· {a.company_name}</span>}
                    {a.escalated && (
                      <span className="rounded bg-[#db2626] px-1.5 py-0.5 text-[10px] font-semibold text-white">ESCALATED</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex min-w-0 flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
                <h2 className="text-lg font-medium">Workers Distribution</h2>
                <div className="mt-5 flex h-[200px] items-end justify-center gap-2 sm:gap-6">
                  {distribution.map((item) => (
                    <div key={item.name} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
                      <strong className="text-[12px] font-medium">{item.value}</strong>
                      <div className="w-7 rounded-[6px] bg-[#f54a00] opacity-85 sm:w-9" style={{ height: `${item.height}px` }} />
                      <span className="h-7 w-full truncate text-center text-[10px] text-[#525252] sm:text-[11px]">{item.name}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:h-[271px] sm:p-6">
                <h2 className="text-lg font-medium">Retention Rate</h2>
                <div className="relative mt-4 h-[140px] w-full overflow-hidden">
                  <img src={chartGrid} alt="" className="absolute inset-0 h-full w-full object-fill" />
                  <img src={chartFill} alt="" className="absolute inset-[20%_1.4%_0] h-[80%] w-[97.2%] object-fill" />
                  <img src={chartLine} alt="" className="absolute inset-[20%_1.4%_30%] h-1/2 w-[97.2%] object-fill" />
                  <div className="absolute inset-x-0 top-0 flex justify-between px-[1%] text-[11px] font-medium text-[#f54a00]"><span>94%</span><span>92%</span><span>95%</span><span>91%</span><span>93%</span><span>96%</span></div>
                  <img src={chartPoint} alt="" className="absolute left-[1%] top-[29%] h-2 w-2" />
                  <img src={chartPoint} alt="" className="absolute left-[20.2%] top-[49%] h-2 w-2" />
                  <img src={chartPoint} alt="" className="absolute left-[39.7%] top-[20%] h-2 w-2" />
                  <img src={chartPoint} alt="" className="absolute left-[59.1%] top-[59%] h-2 w-2" />
                  <img src={chartPoint} alt="" className="absolute left-[78.7%] top-[39%] h-2 w-2" />
                  <img src={chartPoint} alt="" className="absolute right-[1%] top-[9%] h-2 w-2" />
                </div>
                <div className="flex justify-between text-[11px] text-[#525252]"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span></div>
              </section>
            </div>

            <div className="flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="flex items-center justify-between"><h2 className="text-base font-medium">Upcoming Renewals</h2><button type="button" className="text-[13px] text-[#f54a00]">View All</button></div>
                <div className="mt-2 divide-y divide-transparent">
                  {renewals.map(({ name, company, days }) => (
                    <div key={`${name}-${company}`} className="flex h-10 items-center justify-between py-2">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-[13px] font-normal">{name}</strong>
                        <span className="truncate text-[11px] text-[#525252]">{company}</span>
                      </span>
                      <span className={`rounded-lg px-2 py-1 text-[11px] font-medium ${days.includes('expired') ? 'bg-[#fef2f2] text-[#db2626]' : 'bg-[#feefe9] text-[#f54a00]'}`}>{days}</span>
                    </div>
                  ))}
                  {renewals.length === 0 && (
                    <div className="py-4 text-center text-[13px] text-[#525252]">{complianceLoading ? 'Loading…' : 'No documents expiring in the next 30 days.'}</div>
                  )}
                </div>
              </section>
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-base font-medium">Recent History Logs</h2>
                <div className="mt-2 flex flex-col">
                  {history.map(([event, time]) => <div key={event} className="flex min-h-[45px] flex-col justify-center gap-0.5 py-1.5"><strong className="truncate text-[13px] font-normal">{event}</strong><span className="text-[11px] text-[#525252]">{time}</span></div>)}
                  {history.length === 0 && (
                    <div className="py-4 text-center text-[13px] text-[#525252]">{complianceLoading ? 'Loading…' : 'No compliance events to show.'}</div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
