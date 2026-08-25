import { useState } from 'react'
import type { User } from '@supabase/supabase-js'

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

interface DashboardProps {
  user: User
  onLogout: () => void
}

const distribution = [
  { name: 'ABC Logistics', value: 312, height: 143 },
  { name: 'Metro Retail', value: 268, height: 123 },
  { name: 'Delta Foods', value: 224, height: 102 },
  { name: 'Prime Textiles', value: 190, height: 87 },
  { name: 'Coastal', value: 156, height: 71 },
  { name: 'Urban Malls', value: 134, height: 61 },
]

const renewals = [
  ['Juan Dela Cruz', 'ABC Logistics Corp', '32 days'],
  ['Maria Reyes', 'Metro Retail Group', '41 days'],
  ['Pedro Santos', 'Delta Foods Inc.', '48 days'],
]

const history = [
  ['Maria Santos validated 3 documents', '10 min ago'],
  ['Carlo Ramirez created a new employee record', '1 hour ago'],
  ['Maria Santos updated compliance status', '3 hours ago'],
  ['Carlo Ramirez generated a dispatch slip', 'Yesterday'],
]

const navigation = [
  ['Dashboard', dashboardIcon],
  ['Reports', reportsIcon],
]

export default function Dashboard({ user, onLogout }: DashboardProps) {
  const [activePage, setActivePage] = useState('Dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.user_metadata?.full_name || 'Roberto Ramirez'
  const userRole = user.user_metadata?.role || 'Agency Owner'
  const firstName = displayName.split(' ')[0]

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
              onClick={() => setActivePage(label)}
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
          {!collapsed && (
            <span className="flex flex-col whitespace-nowrap">
              <strong className="text-[13px] font-medium">{displayName}</strong>
              <span className="text-[11px] text-[#525252]">{userRole}</span>
            </span>
          )}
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
              ['Total Active Worker', '1,100', '+42 this month', workerIcon],
              ['Total Active Factory', '11', 'Across 12 cities', factoryIcon],
              ['Urgent Alerts', '6', 'Compliance expirations this month', alertIcon],
            ].map(([label, value, detail, icon]) => (
              <article key={label} className="flex min-h-[111px] flex-col gap-4 rounded-xl border border-[#e2e8f0] bg-white px-4 py-4 sm:px-6 sm:py-5">
                <div className="flex items-center justify-between"><h2 className="text-sm font-medium">{label}</h2><img src={icon} alt="" className="h-[18px] w-[18px] object-contain" /></div>
                <p className="text-[30px] font-medium leading-none">{value}</p>
                <p className="text-[13px] text-[#525252]">{detail}</p>
              </article>
            ))}
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex min-w-0 flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
                <h2 className="text-lg font-medium">Workers by Client</h2>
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

              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] sm:p-6">
                <h2 className="text-lg font-medium">Retention Rate</h2>
                <div className="relative mt-4 h-[140px] w-full">
                  <svg viewBox="0 0 600 140" className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f54a00" stopOpacity="0.15" />
                        <stop offset="100%" stopColor="#f54a00" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    {/* Grid Lines */}
                    <line x1="0" y1="20" x2="600" y2="20" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="50" x2="600" y2="50" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="80" x2="600" y2="80" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="110" x2="600" y2="110" stroke="#f1f5f9" strokeWidth="1" />

                    {/* Fill Area */}
                    <path
                      d="M 20 50 L 132 80 L 244 35 L 356 95 L 468 65 L 580 35 L 580 110 L 20 110 Z"
                      fill="url(#chartGradient)"
                    />

                    {/* Line */}
                    <path
                      d="M 20 50 L 132 80 L 244 35 L 356 95 L 468 65 L 580 35"
                      fill="none"
                      stroke="#f54a00"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Dots, Values, and Months */}
                    {[
                      { x: 20, y: 50, val: '94%', month: 'Jan' },
                      { x: 132, y: 80, val: '92%', month: 'Feb' },
                      { x: 244, y: 35, val: '95%', month: 'Mar' },
                      { x: 356, y: 95, val: '91%', month: 'Apr' },
                      { x: 468, y: 65, val: '93%', month: 'May' },
                      { x: 580, y: 35, val: '95%', month: 'Jun' },
                    ].map((pt, idx) => (
                      <g key={idx}>
                        {/* Dot */}
                        <circle cx={pt.x} cy={pt.y} r="4.5" fill="#f54a00" stroke="#ffffff" strokeWidth="2" />
                        
                        {/* Value Label */}
                        <text
                          x={pt.x}
                          y={pt.y - 12}
                          textAnchor="middle"
                          fill="#f54a00"
                          className="text-[11px] font-semibold font-sans"
                        >
                          {pt.val}
                        </text>

                        {/* Month Label */}
                        <text
                          x={pt.x}
                          y={135}
                          textAnchor="middle"
                          fill="#525252"
                          className="text-[11px] font-medium font-sans"
                        >
                          {pt.month}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              </section>
            </div>

            <div className="flex flex-col gap-6">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <div className="flex items-center justify-between"><h2 className="text-base font-medium">Upcoming Renewals</h2><button type="button" className="text-[13px] text-[#f54a00]">View All</button></div>
                <div className="mt-2 divide-y divide-transparent">
                  {renewals.map(([name, company, days]) => <div key={name} className="flex h-10 items-center justify-between py-2"><span className="flex min-w-0 flex-col gap-0.5"><strong className="text-[13px] font-normal">{name}</strong><span className="truncate text-[11px] text-[#525252]">{company}</span></span><span className="rounded-lg bg-[#feefe9] px-2 py-1 text-[11px] font-medium text-[#f54a00]">{days}</span></div>)}
                </div>
              </section>
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
                <h2 className="text-base font-medium">Recent History Logs</h2>
                <div className="mt-2 flex flex-col">
                  {history.map(([event, time]) => <div key={event} className="flex min-h-[45px] flex-col justify-center gap-0.5 py-1.5"><strong className="truncate text-[13px] font-normal">{event}</strong><span className="text-[11px] text-[#525252]">{time}</span></div>)}
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
