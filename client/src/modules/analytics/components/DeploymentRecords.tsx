import { useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'

const logoImage = 'https://www.figma.com/api/mcp/asset/1f77b323-20f9-4221-bc21-b5e02b7b90cf.png'
const profileImage = 'https://www.figma.com/api/mcp/asset/1ad393ed-8ca8-4a2e-b0f4-56d2188f589e.png'
const dashboardIcon = 'https://www.figma.com/api/mcp/asset/8d951b1e-115c-42e0-8ffa-5588e4031348.svg'
const deploymentIcon = 'https://www.figma.com/api/mcp/asset/eedb7f10-d618-41d5-bebd-c4620306942a.svg'
const accountsIcon = 'https://www.figma.com/api/mcp/asset/cfe97775-f1e9-4570-a748-7d16af38ff8b.svg'
const reportsIcon = 'https://www.figma.com/api/mcp/asset/689f7175-0dc8-4c7f-8bed-2744c8e77ba6.svg'
const collapseIcon = 'https://www.figma.com/api/mcp/asset/ae845bb5-c59a-4b83-a412-fbf057bf3754.svg'
const archiveIcon = 'https://www.figma.com/api/mcp/asset/4ac143ef-b8b7-46b6-926e-d767203fbd9c.svg'
const searchIcon = 'https://www.figma.com/api/mcp/asset/631e9b41-ec7d-462e-bccb-97909efe001e.svg'
const filterIcon = 'https://www.figma.com/api/mcp/asset/e7ac4037-a56f-4d83-92d6-1a196a02d1e8.svg'
const regularIcon = 'https://www.figma.com/api/mcp/asset/bb1c8097-3036-45e6-a251-dfa5ccf167c2.svg'
const doneIcon = 'https://www.figma.com/api/mcp/asset/f61d0446-7cd5-4008-a0b9-64e8476c1d1a.svg'
const pendingIcon = 'https://www.figma.com/api/mcp/asset/9eba9a8c-7ed6-40f2-9b78-ba12911405e8.svg'
const traineeIcon = 'https://www.figma.com/api/mcp/asset/428d0515-48c9-4aa3-88a2-075cf06f0a33.svg'
const failedIcon = 'https://www.figma.com/api/mcp/asset/37f2c796-282c-43ce-9415-59ddc1082f04.svg'
const menuIcon = 'https://www.figma.com/api/mcp/asset/2ba25213-f268-47fe-a850-f55be8a3f4b1.svg'
const paginationIcons = ['https://www.figma.com/api/mcp/asset/10bc5e78-cfdc-4dbe-9718-8740d9ce006c.svg', 'https://www.figma.com/api/mcp/asset/7cd32738-d6dd-4c4e-83ee-93b430640b6b.svg', 'https://www.figma.com/api/mcp/asset/152e1eb4-d511-4be1-a0e3-69e15e10dad4.svg', 'https://www.figma.com/api/mcp/asset/d2009508-6ee9-4082-9524-a235756d7a8c.svg']
const bulletIcon = 'https://www.figma.com/api/mcp/asset/b1bbc44a-d59c-43cc-917c-5448ea5ffd41.svg'

type RecordStatus = 'Regular' | 'Trainee'
type ComplianceStatus = 'Done' | 'Pending' | 'Failed'
type DeploymentRecord = { name: string; id: string; factory: string; deployment: RecordStatus; compliance: ComplianceStatus; ends: string }

const records: DeploymentRecord[] = [
  ['Juan Dela Cruz', 'EMP-1042', 'ABC Logistics Corp', 'Regular', 'Done', 'Aug 14, 2026'], ['Maria Reyes', 'EMP-1043', 'Metro Retail Group', 'Trainee', 'Pending', 'Sep 2, 2026'], ['Pedro Santos', 'EMP-1044', 'Delta Foods Inc.', 'Regular', 'Failed', 'Sep 20, 2026'], ['Ana Lopez', 'EMP-1045', 'Prime Textiles', 'Regular', 'Done', 'Oct 5, 2026'], ['Carlos Villanueva', 'EMP-1046', 'Coastal Freight', 'Trainee', 'Pending', 'Oct 18, 2026'], ['Rosa Fernandez', 'EMP-1047', 'Urban Malls Group', 'Regular', 'Done', 'Nov 1, 2026'], ['Ferdinand Bautista', 'EMP-1048', 'Coastal Freight', 'Trainee', 'Pending', 'Nov 20, 2026'], ['Cristina Mendoza', 'EMP-1049', 'Prime Textiles', 'Regular', 'Done', 'Dec 5, 2026'], ['Antonio Reyes', 'EMP-1050', 'Delta Foods Inc.', 'Regular', 'Failed', 'Dec 18, 2026'],
].map(([name, id, factory, deployment, compliance, ends]) => ({ name, id, factory, deployment: deployment as RecordStatus, compliance: compliance as ComplianceStatus, ends }))

const navigation = [['Dashboard', dashboardIcon], ['Deployment Records', deploymentIcon], ['User Accounts', accountsIcon], ['Reports', reportsIcon]]

function StatusPill({ type, value }: { type: 'deployment' | 'compliance'; value: RecordStatus | ComplianceStatus }) {
  const config = type === 'deployment' ? { Regular: [regularIcon, 'text-[#0f66c7]'], Trainee: [traineeIcon, 'text-[#088078]'] }[value as RecordStatus] : { Done: [doneIcon, 'text-[#17a34a]'], Pending: [pendingIcon, 'text-[#6b6b70]'], Failed: [failedIcon, 'text-[#db2626]'] }[value as ComplianceStatus]
  return <span className="inline-flex h-[37px] w-[120px] items-center justify-center gap-[7px] rounded-[20px] border border-[#e2e8f0] bg-white px-3.5 py-2 text-sm font-medium"><img src={config[0]} alt="" className={`h-4 w-4 ${value === 'Pending' ? 'animate-[spin_2s_linear_infinite]' : ''}`} /><span className={config[1]}>{value}</span></span>
}

interface DeploymentRecordsProps { user: User; onLogout: () => void; onNavigate: (page: string) => void }

export default function DeploymentRecords({ user, onLogout, onNavigate }: DeploymentRecordsProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [filterOpen, setFilterOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const displayName = user.user_metadata?.full_name || 'Carlo Ramirez'
  const visibleRecords = useMemo(() => records.filter((record) => `${record.name} ${record.id} ${record.factory}`.toLowerCase().includes(search.toLowerCase())), [search])
  const allSelected = visibleRecords.length > 0 && visibleRecords.every((record) => selected.includes(record.id))
  const toggleAll = () => setSelected(allSelected ? selected.filter((id) => !visibleRecords.some((record) => record.id === id)) : [...new Set([...selected, ...visibleRecords.map((record) => record.id)])])

  return <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d]"><aside className={`${collapsed ? 'w-20' : 'w-[240px]'} relative flex shrink-0 flex-col gap-2 border-r border-[#e2e8f0] bg-white px-4 py-6 transition-[width] duration-200`}>
    <div className="flex h-12 w-full items-center gap-2.5 overflow-hidden pb-3 pl-3"><img src={logoImage} alt="TMJ Manpower" className="h-9 w-9 shrink-0 object-contain" />{!collapsed && <span className="whitespace-nowrap text-sm font-medium">TMJ Manpower</span>}</div>
    <nav className="flex flex-col gap-1" aria-label="Main navigation">{navigation.map(([label, icon]) => <button key={label} type="button" onClick={() => onNavigate(label)} className={`flex h-11 w-full items-center gap-3 overflow-hidden rounded-lg p-3 text-left ${label === 'Deployment Records' ? 'bg-[#feefe9] text-[#f54a00]' : 'text-black hover:bg-[#f8f8f8]'}`}><img src={icon} alt="" className="h-5 w-5 shrink-0 object-contain" />{!collapsed && <span className="whitespace-nowrap text-sm font-medium">{label}</span>}</button>)}</nav>
    <div className="flex-1" /><button type="button" onClick={onLogout} className="flex h-[52px] w-full items-center gap-2.5 overflow-hidden px-3 py-2.5 text-left hover:bg-[#f8f8f8]"><img src={profileImage} alt="" className="h-8 w-8 shrink-0 object-contain" />{!collapsed && <span className="flex flex-col whitespace-nowrap"><strong className="text-[13px] font-medium">{displayName}</strong><span className="text-[11px] text-[#525252]">HR Manager</span></span>}</button>
    <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="absolute right-[-16px] top-8 flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#e2e8f0] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.12)]"><img src={collapseIcon} alt="" className={`h-3.5 w-3.5 ${collapsed ? 'rotate-180' : ''}`} /></button>
  </aside><main className="min-w-0 flex-1 overflow-auto px-5 pb-12 pt-8 sm:px-8 lg:px-10"><div className="mx-auto max-w-[1120px]">
    <header className="flex min-h-[55px] flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h1 className="text-[26px] font-medium">Deployment Records</h1><p className="mt-1 text-sm text-[#525252]">Track worker requirements, compliance, and contract status</p></div><div className="flex flex-wrap gap-3"><button type="button" className="flex h-11 items-center gap-2 rounded-[10px] border border-[#e2e8f0] bg-white px-4 text-[13px] font-medium"><img src={archiveIcon} alt="" className="h-[18px] w-[18px]" />View Archived Workers</button><button type="button" className="h-12 rounded-[10px] bg-[#f54a00] px-4 text-[15px] font-medium text-white">+ Add Record</button></div></header>
    <div className="flex h-12 items-center gap-3 py-3"><label className="flex h-8 w-[280px] items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5"><img src={searchIcon} alt="" className="h-4 w-4" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, ID, or department" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#525252]" /></label><div className="flex-1" /><button type="button" onClick={() => setFilterOpen(!filterOpen)} className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-medium ${filterOpen ? 'border-[#f54a00] text-[#f54a00]' : 'border-[#e2e8f0]'}`}><img src={filterIcon} alt="" className="h-4 w-4" />Filters</button></div>
    <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]"><div className="overflow-x-auto"><div className="min-w-[960px]"><div className="grid h-[45px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center bg-[#f9f9f9] px-5 text-[11px] font-medium text-[#525252]"><button type="button" aria-label="Select all records" onClick={toggleAll} className={`h-[18px] w-[18px] rounded border-[1.4px] border-[#e2e8f0] ${allSelected ? 'bg-[#f54a00]' : 'bg-white'}`} />{['WORKER', 'FACTORY', 'STATUS', 'COMPLIANCE', 'CONTRACT ENDS', ''].map((heading) => <span key={heading}>{heading}</span>)}</div>
      {visibleRecords.map((record) => <div key={record.id} className="grid h-[66px] grid-cols-[40px_220px_190px_130px_130px_150px_44px] items-center border-b border-[#e2e8f0] px-5"><button type="button" aria-label={`Select ${record.name}`} onClick={() => setSelected(selected.includes(record.id) ? selected.filter((id) => id !== record.id) : [...selected, record.id])} className={`h-[18px] w-[18px] rounded border-[1.4px] border-[#e2e8f0] ${selected.includes(record.id) ? 'bg-[#f54a00]' : 'bg-white'}`} /><div className="flex flex-col gap-0.5"><strong className="text-sm font-medium">{record.name}</strong><span className="text-xs text-[#525252]">{record.id}</span></div><span className="w-[170px] rounded-[14px] border border-[#e2e8f0] px-2.5 py-1 text-center text-xs text-[#525252]">{record.factory}</span><StatusPill type="deployment" value={record.deployment} /><StatusPill type="compliance" value={record.compliance} /><span className="text-[13px]">{record.ends}</span><div className="relative"><button type="button" aria-label={`Actions for ${record.name}`} onClick={() => setOpenMenu(openMenu === record.id ? null : record.id)} className="flex h-8 w-8 items-center justify-center rounded-lg"><img src={menuIcon} alt="" className="h-[18px] w-[18px]" /></button>{openMenu === record.id && <div className="absolute right-0 top-8 z-10 w-28 rounded-lg border border-[#e2e8f0] bg-white p-1 text-xs shadow-lg"><button type="button" className="w-full rounded px-2 py-1.5 text-left hover:bg-[#f8f8f8]" onClick={() => setOpenMenu(null)}>View record</button></div>}</div></div>)}
      <div className="flex h-[46px] items-center justify-between border-t border-[#e2e8f0] px-5 py-3 text-xs"><span className="text-[#525252]">{selected.length} of {records.length} row(s) selected.</span><div className="flex items-center gap-6"><strong>Page 1 of 1</strong><div className="flex gap-1.5">{paginationIcons.map((icon, index) => <button key={icon} type="button" disabled aria-label={['First page', 'Previous page', 'Next page', 'Last page'][index]} className="flex h-7 w-7 items-center justify-center rounded-md border border-[#eceef1] opacity-50"><img src={icon} alt="" className="h-3.5 w-3.5" /></button>)}</div></div></div>
    </div></div></section>
    <section className="mt-4 flex flex-col gap-3.5 rounded-xl border border-[#e2e8f0] bg-white px-6 py-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)]"><h2 className="text-lg font-medium">Activity Log</h2>{[['updated the deployment record for Pedro Santos', '12 minutes ago'], ['added a new record for Rosa Fernandez', '1 hour ago'], ['deleted a duplicate record for Ana Lopez', 'Yesterday, 4:32pm']].map(([event, time]) => <div key={event} className="flex min-h-[30px] items-center gap-2.5 py-2"><img src={bulletIcon} alt="" className="h-1.5 w-1.5" /><p className="flex-1 text-[13px]"><strong className="font-medium">Carlo Ramirez</strong> {event}</p><span className="text-xs text-[#525252]">{time}</span></div>)}</section>
  </div></main></div>
}