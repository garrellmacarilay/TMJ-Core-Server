import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useComplianceOverview, useComplianceAlerts, useAnalyticsDashboard } from '@/modules/employees/hooks/useHrRecords'
import AppSidebar from '@/shared/components/AppSidebar'

const icons = '/images/staff-dashboard'
const actions = { Create: 'Created', Update: 'Updated', Delete: 'Deleted', Generate: 'Generated', Login: 'Signed in' }
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

interface DashboardProps {
  user: User
  role: string
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function Dashboard({ user, onLogout, onNavigate }: DashboardProps) {
  const displayName = user.email?.endsWith('@tmj-demo.com')
    ? user.email.split('@')[0]
    : String(user.user_metadata?.full_name || 'Staff')
  const firstName = displayName.trim().split(/\s+/)[0]
  const [showCompliance, setShowCompliance] = useState(false)
  const { data: overview, isLoading: complianceLoading, isError: overviewError } = useComplianceOverview({ limit: 1000 })
  const { data: alertData, isLoading: alertsLoading, isError: alertsError } = useComplianceAlerts({ limit: 1000 })
  const alerts = alertData?.alerts ?? []
  const { data: analytics, isLoading, isError, refetch } = useAnalyticsDashboard()
  const history = analytics?.recent_history ?? []
  const trend = analytics?.churn_retention ?? []
  const previous = trend[trend.length - 2]
  // Both months describe today's active roster, so the difference counts first deployments.
  const newDeployments = previous ? trend[trend.length - 1].active_workers - previous.active_workers : null
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)

  const cards = [
    { label: 'Total Active Worker', icon: 'worker', value: analytics?.active_workers,
      detail: newDeployments === null ? 'Active deployments' : `${newDeployments.toLocaleString()} new this month` },
    { label: 'Total Active Client Factory', icon: 'factory', value: analytics?.total_active_factories,
      detail: 'With active deployments' },
    { label: 'Urgent Alerts', icon: 'alert', value: overview?.urgent_alerts,
      detail: alertData?.escalated_count ? `${alertData.escalated_count} escalated · View details` : 'View compliance details' },
    { label: 'Upcoming Renewals', icon: 'calendar', value: analytics?.upcoming_renewals.length,
      detail: 'View all renewals' },
  ]

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d] max-lg:flex-col">
      <AppSidebar role="HR Staff" activePage="Dashboard" user={user} onLogout={onLogout} onNavigate={onNavigate} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:pb-8 lg:pt-10">
        <div className="@container mx-auto flex max-w-[1120px] flex-col gap-6">
          <header>
            <h1 className="text-[26px] font-medium leading-[1.5]">Welcome back, {firstName}</h1>
            <p className="mt-1 text-sm text-[#525252]">Here's what's happening with your records today</p>
          </header>

          <section aria-label="Staff summary" className="grid gap-5 @min-[480px]:grid-cols-2 @min-[920px]:grid-cols-4">
            {cards.map(({ label, icon, value, detail }) => (
              <article key={icon} className={`relative flex min-h-40 flex-col gap-4 border border-[#e2e8f0] bg-white px-4 py-5 @min-[1080px]:px-6 ${icon === 'calendar' ? 'rounded-[14px] shadow-[0_2px_12px_#0000000f]' : 'rounded-xl'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-medium @min-[1080px]:text-sm">{label}</h2>
                  <img src={`${icons}/${icon}.svg`} alt="" className="shrink-0" />
                </div>
                <p className="text-[30px] font-medium leading-[1.5]">
                  {value?.toLocaleString() ?? ((icon === 'alert' ? complianceLoading : isLoading) ? '…' : '—')}
                </p>
                <div className="mt-auto text-[13px] text-[#525252]">
                  {icon === 'calendar' || icon === 'alert' ? (
                    <button
                      type="button"
                      aria-expanded={icon === 'alert' ? showCompliance : undefined}
                      aria-controls={icon === 'alert' ? 'staff-compliance' : undefined}
                      onClick={() => icon === 'calendar' ? onNavigate('Contract Renewals') : setShowCompliance(!showCompliance)}
                      className="flex cursor-pointer items-center gap-1 text-left after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#b83700]"
                    >
                      {detail}
                      {icon === 'calendar' && <img src={`${icons}/chevron.svg`} alt="" />}
                    </button>
                  ) : detail}
                </div>
              </article>
            ))}
          </section>

          <div id="staff-compliance" hidden={!showCompliance}>
            {(overviewError || alertsError) && <p role="alert">Some compliance details could not be loaded.</p>}
            {complianceLoading && <p role="status">Loading compliance details…</p>}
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
                      className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-[12px] ${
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
          </div>

          <section aria-labelledby="staff-audit" className="flex max-h-[540px] flex-col rounded-[14px] bg-white px-4 pb-2 pt-[22px] shadow-[0_2px_12px_#0000000f] sm:px-6">
            <h2 id="staff-audit" className="mb-3 text-base font-medium">Audit Trail</h2>
            {isError ? (
              <p role="alert" className="py-6 text-sm">Dashboard activity could not be loaded. <button className="underline" onClick={() => refetch()}>Retry</button></p>
            ) : history.length === 0 ? (
              <p role="status" className="py-6 text-sm text-[#525252]">{isLoading ? 'Loading activity…' : 'No recent activity.'}</p>
            ) : (
              <ol className="overflow-y-auto" aria-label="Recent activity" tabIndex={0}>
                {history.map((entry) => {
                  const { actor, action, module, created_at } = entry
                  const target = entry.new_values?.employee_no ?? entry.old_values?.employee_no
                  const date = new Date(created_at)
                  const day = date.toDateString() === today.toDateString() ? 'Today'
                    : date.toDateString() === yesterday.toDateString() ? 'Yesterday' : dateFormat.format(date)
                  const icon = action === 'Create' ? 'create' : action === 'Delete' ? 'delete' : 'update'
                  return (
                    <li key={entry.id} className="flex gap-2.5 border-b border-[#e2e8f0] py-2.5">
                      <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#f5f7fa]">
                        <img src={`${icons}/${icon}.svg`} alt="" />
                      </span>
                      <div className="min-w-0 break-words text-[#525252]">
                        <p className="text-[13px] font-medium text-black">{actor ? `${actor.first_name} ${actor.last_name}` : 'System'}</p>
                        <p className="text-[12px]">{actions[action]} {module.replaceAll('_', ' ')}{typeof target === 'string' && ` · ${target}`}</p>
                        <time dateTime={created_at} className="block text-[11px]">{day}, {timeFormat.format(date)}</time>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
