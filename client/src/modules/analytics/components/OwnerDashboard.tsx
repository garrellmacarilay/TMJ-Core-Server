import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import OwnerNotificationsModal from './OwnerNotificationsModal'
import AppSidebar from '@/shared/components/AppSidebar'

const assetRoot = '/images/owner-portal'
const gridLine = '#eeeeee'
const axisInk = '#737373'

interface OwnerDashboardProps {
  onLogout: () => void
  onNavigate: (page: string) => void
  user: User
}

/** Agency Owner landing view reconstructed from Figma node 10:3218. */
export default function OwnerDashboard({ onLogout, onNavigate, user }: OwnerDashboardProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsTrigger = useRef<HTMLButtonElement>(null)
  const { data: analytics, isLoading, isError } = useAnalyticsDashboard()
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'Agency Owner')
  const firstName = displayName.split(' ')[0]
  const clients = analytics?.client_drilldown ?? []
  const renewals = analytics?.upcoming_renewals ?? []
  const history = analytics?.recent_history ?? []
  const trend = analytics?.churn_retention ?? []

  return (
    <div className="owner-portal owner-dashboard max-lg:flex-col">
      <AppSidebar role="Owner" activePage="Dashboard" onLogout={onLogout} onNavigate={onNavigate} user={user} />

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

          <header className="owner-page-header">
            <div>
              <h1 className="text-2xl font-medium tracking-[-0.02em] sm:text-[28px]">Welcome back, {firstName}</h1>
              <p className="mt-1 text-sm text-[#525252]">Here's how your agency is performing across all clients</p>
            </div>
            <button type="button" className="owner-period-control">
              Last 3 months
              <img src={`${assetRoot}/chevron.svg`} alt="" className="h-3.5 w-3.5" />
            </button>
          </header>

          <section aria-label="Agency summary" className="owner-summary">
            {[
              ['Total Active Worker', analytics ? String(analytics.active_workers) : isLoading ? '…' : '—', 'Across all active client deployments', 'worker.svg'],
              ['Total Active Factory', analytics ? String(analytics.total_active_factories) : isLoading ? '…' : '—', 'Clients with active workers', 'factory.svg'],
              ['Urgent Alerts', analytics ? String(analytics.urgent_alerts) : isLoading ? '…' : '—', 'Agency alerts requiring review', 'alert.svg'],
            ].map(([label, value, detail, icon]) => (
              <article key={label} className="owner-summary-card">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-medium">{label}</h2>
                  <img src={`${assetRoot}/${icon}`} alt="" className="h-[18px] w-[18px] object-contain" />
                </div>
                <p className="mt-4 text-[28px] font-medium leading-none">{value}</p>
                <p className="mt-3 text-[12px] text-[#737373]">{detail}</p>
              </article>
            ))}
          </section>

          <div className="owner-dashboard-grid">
            <div className="owner-dashboard-grid__primary">
              <section className="owner-panel">
                <h2 className="text-base font-medium">Workers by Client</h2>
                <div className="owner-chart owner-chart--bar" aria-live="polite">
                  {clients.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={clients.slice(0, 8)} margin={{ top: 8, right: 8, left: -14, bottom: 4 }}>
                        <CartesianGrid vertical={false} stroke={gridLine} />
                        <XAxis dataKey="name" tick={{ fill: axisInk, fontSize: 11 }} axisLine={{ stroke: gridLine }} tickLine={false} interval={0} height={44} />
                        <YAxis allowDecimals={false} tick={{ fill: axisInk, fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
                        <Tooltip cursor={{ fill: 'rgba(0,0,0,0.025)' }} />
                        <Bar dataKey="worker_count" name="Workers" fill="#f54a00" radius={[3, 3, 0, 0]} maxBarSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-[13px] text-[#737373]">
                      {isLoading ? 'Loading client distribution…' : isError ? 'Agency analytics could not be loaded.' : 'No active client deployments yet.'}
                    </div>
                  )}
                </div>
              </section>

              <section className="owner-panel">
                <h2 className="text-base font-medium">Active Worker Trend</h2>
                <p className="mt-1 text-[12px] text-[#737373]">Active workers at each month end</p>
                <div className="owner-chart owner-chart--trend" aria-live="polite">
                  {trend.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={trend} margin={{ top: 12, right: 10, left: -14, bottom: 4 }}>
                        <CartesianGrid vertical={false} stroke={gridLine} />
                        <XAxis dataKey="month" tick={{ fill: axisInk, fontSize: 11 }} axisLine={{ stroke: gridLine }} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: axisInk, fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
                        <Tooltip cursor={{ stroke: '#d4d4d4', strokeWidth: 1 }} />
                        <Area type="monotone" dataKey="active_workers" name="Active workers" stroke="#2a78d6" strokeWidth={2} fill="#2a78d6" fillOpacity={0.08} dot={{ r: 3, fill: '#2a78d6', stroke: '#ffffff', strokeWidth: 2 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center text-[13px] text-[#737373]">
                      {isLoading ? 'Loading trend…' : isError ? 'Agency analytics could not be loaded.' : 'No monthly trend data yet.'}
                    </div>
                  )}
                </div>
              </section>
            </div>

            <div className="owner-dashboard-grid__secondary">
              <section className="owner-panel owner-panel--compact">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-medium">Upcoming Renewals</h2>
                    <p className="mt-1 text-[11px] text-[#737373]">30–60 days</p>
                  </div>
                  <button type="button" onClick={() => onNavigate('Contract Renewals')} className="text-[12px] font-medium text-[#f54a00] hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f54a00] focus-visible:ring-offset-2">View All</button>
                </div>
                <div className="mt-3 divide-y divide-[#f0f0f0]">
                  {renewals.slice(0, 3).map((renewal) => (
                    <div key={`${renewal.employee_id}-${renewal.contract_end}`} className="flex min-h-[56px] items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <strong className="block truncate text-[13px] font-medium">{renewal.worker_name}</strong>
                        <span className="block truncate text-[11px] text-[#737373]">{renewal.company_name || 'Unassigned'}</span>
                      </span>
                      <span className="shrink-0 rounded-lg bg-[#feefe9] px-2 py-1 text-[11px] font-medium text-[#f54a00]">{renewal.days_remaining}d left</span>
                    </div>
                  ))}
                  {renewals.length === 0 && (
                    <p className="py-6 text-center text-[13px] text-[#737373]">{isLoading ? 'Loading…' : 'No contracts expiring in the next 30–60 days.'}</p>
                  )}
                </div>
              </section>

              <section className="owner-panel owner-panel--compact">
                <h2 className="text-base font-medium">Recent History Logs</h2>
                <div className="mt-3 divide-y divide-[#f0f0f0]">
                  {history.slice(0, 4).map((entry) => (
                    <div key={entry.id} className="py-3">
                      <p className="truncate text-[13px] font-medium">{entry.actor ? `${entry.actor.first_name} ${entry.actor.last_name}`.trim() : 'System'} · {entry.action} · {entry.module}</p>
                      <p className="mt-1 text-[11px] text-[#737373]">{new Date(entry.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                    </div>
                  ))}
                  {history.length === 0 && (
                    <p className="py-6 text-center text-[13px] text-[#737373]">{isLoading ? 'Loading…' : 'No HR activity recorded yet.'}</p>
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
