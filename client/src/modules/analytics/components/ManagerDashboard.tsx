import { useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import ProfileMenu from '@/shared/components/ProfileMenu'
import OwnerNotificationsModal from './OwnerNotificationsModal'
import './ManagerDashboard.css'

const assetRoot = '/images/manager-dashboard'
const historyDateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  month: 'short',
})

const navigation = [
  ['Dashboard', 'dashboard.svg'],
  ['Deployment Records', 'application-review.svg'],
  ['User Accounts', 'accounts.svg'],
  ['Reports', 'reports.svg'],
] as const

interface ManagerDashboardProps {
  onLogout: () => void
  onNavigate: (page: string) => void
  user: User
}

/** HR Manager/Admin analytics presentation reconstructed from Figma 10:4829. */
export default function ManagerDashboard({ onLogout, onNavigate, user }: ManagerDashboardProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsTrigger = useRef<HTMLButtonElement>(null)
  const { data: analytics, isError, isLoading } = useAnalyticsDashboard()
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : (user.user_metadata?.full_name || 'HR Manager')
  const firstName = displayName.split(' ')[0]
  const distribution = analytics?.client_drilldown.slice(0, 6) ?? []
  const renewals = analytics?.upcoming_renewals.slice(0, 3) ?? []
  const history = analytics?.recent_history.slice(0, 4) ?? []
  const stats = [
    {
      detail: analytics ? `${analytics.total_workers} workers on the agency roster` : isLoading ? 'Loading agency roster…' : 'No roster data available',
      icon: 'worker.svg',
      label: 'Total Active Worker',
      value: analytics ? String(analytics.active_workers) : isLoading ? '…' : '0',
    },
    {
      detail: analytics ? 'Across active client deployments' : isLoading ? 'Loading client factories…' : 'No factory data available',
      icon: 'factory.svg',
      label: 'Total Active Client Factory',
      value: analytics ? String(analytics.total_active_factories) : isLoading ? '…' : '0',
    },
    {
      detail: analytics ? 'Agency alerts requiring review' : isLoading ? 'Loading alerts…' : 'No alert data available',
      icon: 'alert.svg',
      label: 'Urgent Alerts',
      value: analytics ? String(analytics.urgent_alerts) : isLoading ? '…' : '0',
    },
  ]

  return (
    <div className="manager-dashboard">
      <aside className={`manager-dashboard__sidebar ${collapsed ? 'is-collapsed' : ''}`}>
        <div className="manager-dashboard__brand">
          <img src={`${assetRoot}/logo.png`} alt="TMJ Manpower" />
          {!collapsed && <span>TMJ Manpower</span>}
        </div>

        <nav className="manager-dashboard__nav" aria-label="Admin navigation">
          {navigation.map(([label, icon]) => {
            const active = label === 'Dashboard'
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (!active) onNavigate(label)
                }}
                aria-current={active ? 'page' : undefined}
                className={`manager-dashboard__nav-button ${active ? 'is-active' : ''}`}
              >
                <img src={`${assetRoot}/${icon}`} alt="" className={icon === 'application-review.svg' ? 'is-application-icon' : ''} />
                {!collapsed && <span>{label}</span>}
              </button>
            )
          })}
        </nav>

        <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="manager-dashboard__profile">
          <img src={`${assetRoot}/profile.png`} alt="" />
          {!collapsed && (
            <span>
              <strong>{displayName}</strong>
              <small>HR Manager</small>
            </span>
          )}
        </ProfileMenu>

        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="manager-dashboard__collapse"
        >
          <img src={`${assetRoot}/collapse.svg`} alt="" className={collapsed ? 'is-collapsed' : ''} />
        </button>
      </aside>

      <main className="manager-dashboard__main">
        <div className="manager-dashboard__content">
          <div className="manager-dashboard__utility">
            <button ref={notificationsTrigger} type="button" aria-label="View notifications" aria-haspopup="dialog" aria-expanded={notificationsOpen} aria-controls={notificationsOpen ? 'owner-notifications-modal' : undefined} onClick={() => setNotificationsOpen((open) => !open)}>
              <img src={`${assetRoot}/bell.svg`} alt="" />
            </button>
          </div>

          <header className="manager-dashboard__welcome">
            <div>
              <h1>Welcome back, {firstName}</h1>
              <p>Here's how your agency is performing across all clients</p>
            </div>
            <button type="button" disabled>Last 3 months</button>
          </header>

          {isError && (
            <p role="status" className="manager-dashboard__status">
              Dashboard analytics are temporarily unavailable. Please try again later.
            </p>
          )}

          <section aria-label="Agency summary" className="manager-dashboard__stats">
            {stats.map((stat) => (
              <article key={stat.label} className="manager-dashboard__stat-card">
                <div>
                  <h2>{stat.label}</h2>
                  <img src={`${assetRoot}/${stat.icon}`} alt="" />
                </div>
                <strong>{stat.value}</strong>
                <p>{stat.detail}</p>
              </article>
            ))}
          </section>

          <div className="manager-dashboard__columns">
            <div className="manager-dashboard__primary-column">
              <section aria-labelledby="manager-distribution-heading" className="manager-dashboard__card manager-dashboard__distribution">
                <h2 id="manager-distribution-heading">Workers Distribution</h2>
                {distribution.length > 0 ? (
                  <>
                    <div className="manager-dashboard__chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={distribution} margin={{ top: 22, right: 4, left: 4, bottom: 0 }}>
                          <XAxis dataKey="name" axisLine={false} tickLine={false} interval={0} tick={{ fill: '#525252', fontSize: 11 }} />
                          <Tooltip cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                          <Bar dataKey="worker_count" name="Workers" fill="#f54a00" fillOpacity={0.85} maxBarSize={36} radius={[6, 6, 0, 0]}>
                            <LabelList dataKey="worker_count" position="top" fill="#0d0d0d" fontSize={12} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <table className="sr-only">
                      <caption>Workers per active client factory</caption>
                      <thead><tr><th scope="col">Client factory</th><th scope="col">Workers</th></tr></thead>
                      <tbody>
                        {distribution.map((item, index) => <tr key={`${item.name}-${index}`}><th scope="row">{item.name}</th><td>{item.worker_count}</td></tr>)}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="manager-dashboard__empty">{isLoading ? 'Loading worker distribution…' : 'No active deployment distribution is available.'}</div>
                )}
              </section>

              <section aria-labelledby="manager-retention-heading" className="manager-dashboard__card manager-dashboard__retention">
                <h2 id="manager-retention-heading">Retention Rate</h2>
                <div className="manager-dashboard__retention-empty">
                  <strong>Retention percentage unavailable</strong>
                  <span>The current analytics API does not provide historical retention-rate data.</span>
                </div>
              </section>
            </div>

            <div className="manager-dashboard__secondary-column">
              <section aria-labelledby="manager-renewals-heading" className="manager-dashboard__card manager-dashboard__side-card">
                <div className="manager-dashboard__side-heading">
                  <h2 id="manager-renewals-heading">Upcoming Renewals</h2>
                  <button type="button" disabled title="A dedicated Manager renewal list is not available">View All</button>
                </div>
                <div className="manager-dashboard__side-list">
                  {renewals.map((renewal) => (
                    <div key={`${renewal.employee_id}-${renewal.contract_end}`} className="manager-dashboard__renewal-row">
                      <span>
                        <strong>{renewal.worker_name}</strong>
                        <small>{renewal.company_name || 'Unassigned'}</small>
                      </span>
                      <em>{renewal.days_remaining} days</em>
                    </div>
                  ))}
                  {renewals.length === 0 && <p className="manager-dashboard__side-empty">{isLoading ? 'Loading renewals…' : 'No upcoming renewals.'}</p>}
                </div>
              </section>

              <section aria-labelledby="manager-history-heading" className="manager-dashboard__card manager-dashboard__side-card">
                <h2 id="manager-history-heading">Recent History Logs</h2>
                <div className="manager-dashboard__side-list">
                  {history.map((entry) => {
                    const actorName = entry.actor ? `${entry.actor.first_name} ${entry.actor.last_name}`.trim() : 'System'
                    return (
                      <div key={entry.id} className="manager-dashboard__history-row">
                        <strong>{actorName} · {entry.action} · {entry.module}</strong>
                        <small>{historyDateFormatter.format(new Date(entry.created_at))}</small>
                      </div>
                    )
                  })}
                  {history.length === 0 && <p className="manager-dashboard__side-empty">{isLoading ? 'Loading history…' : 'No recent HR activity.'}</p>}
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
