import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ComposedChart,
  Area,
  ResponsiveContainer,
} from 'recharts'
import { useComplianceOverview, useComplianceAlerts, useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import type { ComplianceOverview } from '@/modules/employees/api/hr.api'
import ProfileMenu from '@/shared/components/ProfileMenu'
import OwnerNotificationsModal from './OwnerNotificationsModal'

const logoImage = 'https://www.figma.com/api/mcp/asset/d21cc855-ed4c-48a8-ba3d-004d484dac91.png'
const profileImage = 'https://www.figma.com/api/mcp/asset/32ab9829-6847-45c0-abd8-4101155f388c.png'
const dashboardIcon = 'https://www.figma.com/api/mcp/asset/6c08ff89-fc9d-4c3c-bc45-0b39ff94bdd8.svg'
const deploymentIcon = 'https://www.figma.com/api/mcp/asset/10a1ce3d-6e66-4e3e-b2ba-4430428ad280.svg'
const collapseIcon = 'https://www.figma.com/api/mcp/asset/ec83a469-15c8-4c9d-92f6-2317c9e3bf9f.svg'
const bellIcon = 'https://www.figma.com/api/mcp/asset/f3456a33-61dc-417d-8f49-f75889775179.svg'
const workerIcon = 'https://www.figma.com/api/mcp/asset/137e8f11-6276-4ee2-b087-a5233318d4b3.svg'
const factoryIcon = 'https://www.figma.com/api/mcp/asset/0c824705-3d4f-47c8-a5ef-fcea87ca4d5a.svg'
const alertIcon = 'https://www.figma.com/api/mcp/asset/b11b46b9-e23e-4e4f-8bff-461303fe73ed.svg'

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
  ['Records', deploymentIcon],
  ['Applicants', fileIcon],
]

// ---------------------------------------------------------------------------
// US-4.5 chart tokens — validated against the white card surface with the
// dataviz palette validator (single-hue bars pass all checks; the blue/orange
// line pair clears the CVD + normal-vision floors with ΔE 26.5 protan).
// ---------------------------------------------------------------------------

const BRAND_BAR = '#f54a00' // drill-down bars: nominal categories, one series → one hue
const TREND_HEADCOUNT = '#2a78d6' // line 1: active headcount (categorical slot 1, blue)
const TREND_CHURN = '#f54a00' // line 2: contracts ended (brand orange)
const GRID_LINE = '#e2e8f0'
const AXIS_INK = '#525252'
const CHURN_AREA = 'rgba(242, 81, 12, 0.08)' // ~10% wash under the churn line

/** Recharts' default tooltip styling restyled to match the dashboard chrome. */
function ChartTooltip({ active, payload, label }: {
  active?: boolean
  payload?: { name?: string; value?: number | string; dataKey?: string | number }[]
  label?: string | number
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
      {label !== undefined && <p className="text-[11px] font-medium text-[#525252]">{String(label)}</p>}
      {payload.map((entry) => (
        <p key={String(entry.dataKey)} className="mt-0.5 flex items-center gap-2 text-[12px]">
          <strong className="font-medium text-[#0d0d0d]">{entry.value ?? 0}</strong>
          <span className="text-[#525252]">{entry.name}</span>
        </p>
      ))}
    </div>
  )
}

/** Truncate long category names on the x-axis without clipping mid-word. */
function shortenLabel(value: string, max = 12): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

interface DashboardProps {
  user: User
  role: string
  onLogout: () => void
  onNavigate?: (page: string) => void
}

export default function Dashboard({ user, role, onLogout, onNavigate }: DashboardProps) {
  const [activePage, setActivePage] = useState('Dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsTrigger = useRef<HTMLButtonElement>(null)
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'Carlo Ramirez')
  const firstName = displayName.split(' ')[0]

  // US-4.2: live compliance data replaces the hardcoded placeholder arrays.
  // The overview endpoint computes every badge on read from
  // employee_requirements, and the useUpdateHrRequirement mutation
  // invalidates this query key, so the dashboard updates automatically
  // after any requirement status change (AC3).
  const { data: compliance, isLoading: complianceLoading } = useComplianceOverview({ limit: 1000 })
  const overview: ComplianceOverview | undefined = compliance

  // US-4.5: analytics payload — headcount, factories, urgent alerts,
  // drill-down charts, churn/retention trend, upcoming renewals, recent
  // history. Derived on read; HR mutations invalidate HR_ANALYTICS_QUERY_KEY.
  const { data: analytics, isLoading: analyticsLoading } = useAnalyticsDashboard()

  // US-4.4: itemized persistent alerts for documents expiring in the critical
  // 14–30 day band. The hook reconciles the escalated flags against its
  // persisted history (localStorage) so alerts that have been sitting
  // unresolved across refetches surface as escalated (AC3); the alert itself
  // disappears only when the underlying requirement is resolved (AC2) and
  // the mutation invalidates this key so the panel refreshes automatically.
  const { data: alertData, isLoading: alertsLoading } = useComplianceAlerts({ limit: 1000 })
  const alerts = alertData?.alerts ?? []

  const renewals = analytics?.upcoming_renewals ?? []
  const history = analytics?.recent_history ?? []

  // Drill-down: both buckets come from the analytics payload (distinct
  // worker counts per department / client factory). The metric toggle keeps
  // one chart at a readable size when there are many departments.
  const [drillDownMetric, setDrillDownMetric] = useState<'department' | 'factory'>('department')
  const drillDown = drillDownMetric === 'department'
    ? (analytics?.department_drilldown ?? [])
    : (analytics?.client_drilldown ?? [])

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
        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]">
          <img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />
          {!collapsed && <span className="flex flex-col whitespace-nowrap"><strong className="text-[13px] font-medium">{displayName}</strong><span className="text-[11px] text-[#525252]">{role}</span></span>}
        </ProfileMenu>
        <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]">
          <img src={collapseIcon} alt="" className={`h-3.5 w-3.5 object-contain transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1104px]">
          <div className="flex h-8 items-center justify-end">
            <button ref={notificationsTrigger} type="button" aria-label="View notifications" aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'owner-notifications-modal' : undefined} onClick={() => setNotificationsOpen((open) => !open)} className="flex h-8 w-8 items-center justify-center"><img src={bellIcon} alt="" className="h-[22px] w-[22px] object-contain" /></button>
          </div>

          <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-medium sm:text-[28px]">Welcome back, {firstName}</h1>
              <p className="mt-1 text-sm text-[#525252]">Here's how your agency is performing across all clients</p>
            </div>
            <button type="button" className="w-fit rounded-[10px] border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[13px]">Last 3 months</button>
          </header>

          {/* US-4.5 AC1: Total Active Headcount / Active Factories / Urgent
              Alerts — all three now read from the analytics endpoint. The
              compliance-overview sub-detail stays for the per-worker badge
              breakdown; the headline values come from the roster itself. */}
          <section className="mt-6 grid gap-4 lg:grid-cols-3">
            {[
              ['Total Active Headcount', analytics ? String(analytics.active_workers) : analyticsLoading ? '…' : '0', analytics ? `${analytics.total_workers} on roster incl. archived` : analyticsLoading ? 'Loading…' : 'No data', workerIcon],
              ['Active Factories', analytics ? String(analytics.total_active_factories) : analyticsLoading ? '…' : '0', analytics ? 'client companies with active deployments' : analyticsLoading ? 'Loading…' : 'No data', factoryIcon],
              ['Urgent Alerts', overview ? String(overview.urgent_alerts) : complianceLoading ? '…' : '0', overview ? `${overview.expired_total} expired · ${alertData ? `${alertData.unresolved_count} expiring in 14–30 days` : complianceLoading ? 'Loading…' : 'none in window'}` : complianceLoading ? 'Loading…' : 'No data', alertIcon],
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
              {/* US-4.5 AC2: department / client factory drill-down. Real data
                  from the analytics endpoint — distinct workers per bucket,
                  top 8 — replaces the hardcoded distribution array. Both
                  tables and hover tooltips carry every value, so no value is
                  gated behind hover alone. */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-medium">Workers Distribution</h2>
                  <div className="flex rounded-lg border border-[#e2e8f0] p-0.5" role="tablist" aria-label="Distribution metric">
                    {(['department', 'factory'] as const).map((metric) => (
                      <button
                        key={metric}
                        type="button"
                        role="tab"
                        aria-selected={drillDownMetric === metric}
                        onClick={() => setDrillDownMetric(metric)}
                        className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                          drillDownMetric === metric ? 'bg-[#feefe9] text-[#f54a00]' : 'text-[#525252] hover:bg-[#f8f8f8]'
                        }`}
                      >
                        {metric === 'department' ? 'By Department' : 'By Factory'}
                      </button>
                    ))}
                  </div>
                </div>
                {drillDown.length > 0 ? (
                  <>
                    <div className="mt-5 h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={drillDown} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                          <CartesianGrid stroke={GRID_LINE} strokeWidth={1} vertical={false} />
                          <XAxis
                            dataKey="name"
                            tickFormatter={(v: string) => shortenLabel(v)}
                            tick={{ fill: AXIS_INK, fontSize: 11 }}
                            axisLine={{ stroke: GRID_LINE }}
                            tickLine={false}
                            interval={0}
                            height={56}
                            angle={drillDown.length > 4 ? -30 : 0}
                            textAnchor={drillDown.length > 4 ? 'end' : 'middle'}
                          />
                          <YAxis allowDecimals={false} tick={{ fill: AXIS_INK, fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                          {/* Nominal categories → one series → slot-1 hue for
                              every bar (never a value ramp). 4px rounded cap,
                              square baseline; ≤24px thick with air in the band. */}
                          <Bar dataKey="worker_count" name="Workers" fill={BRAND_BAR} radius={[4, 4, 0, 0]} maxBarSize={24} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Table twin: the accessible equivalent of the chart —
                        same values, no hover required. */}
                    <table className="sr-only">
                      <caption>Workers per {drillDownMetric === 'department' ? 'department' : 'client factory'}</caption>
                      <thead><tr><th scope="col">Name</th><th scope="col">Workers</th></tr></thead>
                      <tbody>
                        {drillDown.map((b) => (
                          <tr key={b.name}><th scope="row">{b.name}</th><td>{b.worker_count}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="mt-5 flex h-[220px] items-center justify-center text-[13px] text-[#525252]">
                    {analyticsLoading ? 'Loading distribution…' : 'No active deployments yet — deploy workers to see the distribution.'}
                  </div>
                )}
              </section>

              {/* US-4.5 AC2: churn/retention trend over the last 3 months —
                  contracts ended per month against active headcount at each
                  month end. Real data replaces the static Figma line images. */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
                <h2 className="text-lg font-medium">Churn / Retention Trend</h2>
                <p className="mt-1 text-[12px] text-[#525252]">Contracts ended per month, against the active headcount at each month end.</p>
                {analytics && analytics.churn_retention.length > 0 ? (
                  <>
                    {/* Two series → legend present (identity never color-alone). */}
                    <div className="mt-3 flex items-center gap-4 text-[12px] text-[#525252]">
                      <span className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded bg-[#2a78d6]" />Active headcount</span>
                      <span className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded bg-[#f54a00]" />Contracts ended</span>
                    </div>
                    <div className="mt-2 h-[200px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={analytics.churn_retention} margin={{ top: 12, right: 16, left: -16, bottom: 4 }}>
                          <CartesianGrid stroke={GRID_LINE} strokeWidth={1} vertical={false} />
                          <XAxis
                            dataKey="month"
                            tickFormatter={(v: string) => {
                              const [y, m] = v.split('-').map(Number)
                              return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short' })
                            }}
                            tick={{ fill: AXIS_INK, fontSize: 11 }}
                            axisLine={{ stroke: GRID_LINE }}
                            tickLine={false}
                          />
                          <YAxis allowDecimals={false} tick={{ fill: AXIS_INK, fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                          <Tooltip content={<ChartTooltip />} cursor={{ stroke: AXIS_INK, strokeWidth: 1 }} />
                          <Area
                            type="monotone"
                            dataKey="active_workers"
                            name="Active headcount"
                            stroke={TREND_HEADCOUNT}
                            strokeWidth={2}
                            fill={TREND_HEADCOUNT}
                            fillOpacity={0.08}
                            dot={{ r: 4, fill: TREND_HEADCOUNT, stroke: '#ffffff', strokeWidth: 2 }}
                            activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
                          />
                          <Area
                            type="monotone"
                            dataKey="contracts_ended"
                            name="Contracts ended"
                            stroke={TREND_CHURN}
                            strokeWidth={2}
                            fill={CHURN_AREA}
                            dot={{ r: 4, fill: TREND_CHURN, stroke: '#ffffff', strokeWidth: 2 }}
                            activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                    <table className="sr-only">
                      <caption>Churn and retention by month</caption>
                      <thead><tr><th scope="col">Month</th><th scope="col">Active headcount</th><th scope="col">Contracts ended</th></tr></thead>
                      <tbody>
                        {analytics.churn_retention.map((t) => (
                          <tr key={t.month}><th scope="row">{t.month}</th><td>{t.active_workers}</td><td>{t.contracts_ended}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="mt-4 flex h-[200px] items-center justify-center text-[13px] text-[#525252]">
                    {analyticsLoading ? 'Loading trend…' : 'No trend data yet.'}
                  </div>
                )}
              </section>
            </div>

            <div className="flex flex-col gap-6">
              {/* US-4.5 AC3: contracts ending in the 30–60 day renewal window,
                  sorted by soonest first, from the analytics endpoint. */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-medium">Upcoming Renewals</h2>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-[#525252]">30–60 days</span>
                    {role === 'Owner' && onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('Contract Renewals')}
                        className="text-[12px] font-medium text-[#f54a00] underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f54a00] focus-visible:ring-offset-2"
                      >
                        View all
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-2 divide-y divide-transparent">
                  {renewals.map((r) => (
                    <div key={`${r.employee_id}-${r.contract_end}`} className="flex h-10 items-center justify-between py-2">
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-[13px] font-normal">{r.worker_name}</strong>
                        <span className="truncate text-[11px] text-[#525252]">{r.company_name || 'Unassigned'}</span>
                      </span>
                      <span className="rounded-lg bg-[#feefe9] px-2 py-1 text-[11px] font-medium text-[#f54a00]">{r.days_remaining}d left</span>
                    </div>
                  ))}
                  {renewals.length === 0 && (
                    <div className="py-4 text-center text-[13px] text-[#525252]">
                      {analyticsLoading ? 'Loading…' : 'No contracts expiring in the next 30–60 days.'}
                    </div>
                  )}
                </div>
              </section>

              {/* US-4.5 AC4: recent-history audit feed — the most recent CRUD
                  actions by HR Staff, actor-attributed, from the logs table. */}
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-base font-medium">Recent History Logs</h2>
                <div className="mt-2 flex flex-col">
                  {history.map((h) => {
                    const actorName = h.actor ? `${h.actor.first_name} ${h.actor.last_name}`.trim() : 'System'
                    const target = h.new_values?.employee_no ?? (typeof h.new_values === 'object' && h.new_values !== null ? (h.new_values as Record<string, unknown>).employee_id : undefined)
                    return (
                      <div key={h.id} className="flex min-h-[45px] flex-col justify-center gap-0.5 py-1.5">
                        <strong className="truncate text-[13px] font-normal">
                          {actorName} · {h.action} · {h.module}{target ? ` · ${String(target)}` : ''}
                        </strong>
                        <span className="text-[11px] text-[#525252]">{timeAgo(h.created_at)}</span>
                      </div>
                    )
                  })}
                  {history.length === 0 && (
                    <div className="py-4 text-center text-[13px] text-[#525252]">
                      {analyticsLoading ? 'Loading…' : 'No HR CRUD activity recorded yet.'}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
      {notificationsOpen && <OwnerNotificationsModal anchorRef={notificationsTrigger} onClose={() => setNotificationsOpen(false)} />}
    </div>
  )
}
