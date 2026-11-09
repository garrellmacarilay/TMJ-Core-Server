import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import type { HrDeploymentRecordWithRequirements as RecordRow } from '@/modules/employees/api/hr.api'
import ProfileMenu from '@/shared/components/ProfileMenu'
import './StaffWorkerDetails.css'

const deploymentAssets = '/images/deployment/'
const dashboardAssets = '/images/staff-dashboard-6444/'
const workerDetailsAssets = '/images/worker-details-6801/'

export const DEMO_WORKER_ID = 'demo-worker-juan-dela-cruz'

export const DEMO_WORKER_RECORD: RecordRow = {
  id: 'demo-deployment-juan-dela-cruz',
  employee_id: DEMO_WORKER_ID,
  employee_no: 'EMP-1042',
  employment_status: 'Regular',
  profile: {
    id: 'demo-profile-juan-dela-cruz',
    first_name: 'Juan',
    middle_name: 'Santos',
    last_name: 'Dela Cruz',
    status: 'Active',
  },
  company_id: 'demo-company-abc-logistics',
  company_name: 'ABC Logistics Corp',
  position: 'Warehouse Associate',
  department: 'Warehouse Operations',
  contract_start: '2025-01-15',
  contract_end: '2026-08-14',
  status: 'Regular',
  created_by: null,
  created_at: '2025-01-15T00:00:00.000Z',
  updated_at: null,
  requirements: {
    total: 5,
    verified: 4,
    submitted: 0,
    missing: 1,
    expired: 0,
    expiring_soon: 0,
  },
  compliance: 'Pending',
}

export interface StaffWorkerProfile {
  employeeId: string
  employeeNo: string
  employmentStatus: 'Trainee' | 'Regular'
  firstName: string
  middleName: string
  lastName: string
  companyName: string
  gender: string
  birthDate: string | null
  birthPlace: string
  address: string
  contactNumber: string
  atmAccountNumber: string
  vaccine: string
  department: string
  position: string
  shift: string
  firstContractStart: string | null
  newContractStart: string | null
  newContractEnd: string | null
  sssNumber: string
  philHealthNumber: string
  pagIbigNumber: string
  emergencyContactName: string
  emergencyContactRelationship: string
  emergencyContactNumber: string
  documents: Array<{ id: string; name: string; status: string }>
  isDemo?: boolean
}

export const DEMO_WORKER_PROFILE: StaffWorkerProfile = {
  employeeId: DEMO_WORKER_ID,
  employeeNo: 'EMP-1042',
  employmentStatus: 'Regular',
  firstName: 'Juan',
  middleName: 'Santos',
  lastName: 'Dela Cruz',
  companyName: 'ABC Logistics Corp',
  gender: 'Male',
  birthDate: '2000-01-01',
  birthPlace: 'Meycauayan, Bulacan',
  address: '057 Bagbaguin, Meycauayan, Bulacan',
  contactNumber: '0917 234 5678',
  atmAccountNumber: '1234-5678-9012',
  vaccine: 'Fully Vaccinated (Booster)',
  department: 'ABC Logistics Corp',
  position: 'Warehouse Associate',
  shift: 'Day',
  firstContractStart: '2025-01-15',
  newContractStart: '2026-01-15',
  newContractEnd: '2026-08-14',
  sssNumber: '34-1234567-8',
  philHealthNumber: '12-345678901-2',
  pagIbigNumber: '1234-5678-9012',
  emergencyContactName: 'Maria Dela Cruz',
  emergencyContactRelationship: 'Mother',
  emergencyContactNumber: '0917 987 6543',
  documents: [
    { id: 'demo-resume', name: 'Resume / Bio Data', status: 'Verified' },
    { id: 'demo-nbi', name: 'NBI Clearance', status: 'Verified' },
    { id: 'demo-sss', name: 'SSS E-1 Form', status: 'Verified' },
    { id: 'demo-philhealth', name: 'PhilHealth MDR', status: 'Pending' },
    { id: 'demo-medical', name: 'Medical Certificate', status: 'Verified' },
  ],
  isDemo: true,
}

interface Props {
  user: User
  profile: StaffWorkerProfile | null
  isLoading: boolean
  isError: boolean
  applicationBadge: string | number | null
  applicationLabel: string
  onBack: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
}

export default function StaffWorkerDetails({
  user,
  profile,
  isLoading,
  isError,
  applicationBadge,
  applicationLabel,
  onBack,
  onLogout,
  onNavigate,
}: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const displayName = user.user_metadata?.full_name || 'HR Staff'
  const fullName = profile ? [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(' ') : ''
  const personalFields = profile ? [
    ['First Name', profile.firstName],
    ['Middle Name', profile.middleName],
    ['Last Name', profile.lastName],
    ['Gender', profile.gender],
    ['Birthdate', profile.birthDate ? new Intl.DateTimeFormat('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${profile.birthDate.slice(0, 10)}T00:00:00Z`)) : 'Not recorded'],
    ['Birthplace', profile.birthPlace],
    ['Address', profile.address],
    ['Contact No.', profile.contactNumber],
    ['ATM Acc. No.', profile.atmAccountNumber],
    ['Vaccine', profile.vaccine],
  ] : []
  const employmentFields = profile ? [
    ['Department Assigned', profile.department],
    ['Position', profile.position],
    ['Shift', profile.shift],
  ] : []
  const contractFields = profile ? [
    ['1st Contract — Start', profile.firstContractStart ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${profile.firstContractStart.slice(0, 10)}T00:00:00Z`)) : 'Not recorded'],
    ['New Contract — Start', profile.newContractStart ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${profile.newContractStart.slice(0, 10)}T00:00:00Z`)) : 'Not recorded'],
    ['End Date of New Contract', profile.newContractEnd ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${profile.newContractEnd.slice(0, 10)}T00:00:00Z`)) : 'Not recorded'],
  ] : []
  const governmentFields = profile ? [
    ['SSS No.', profile.sssNumber],
    ['PhilHealth No.', profile.philHealthNumber],
    ['Pag-IBIG No.', profile.pagIbigNumber],
  ] : []
  const emergencyFields = profile ? [
    ['Full Name of Contact Person', profile.emergencyContactName],
    ['Relationship', profile.emergencyContactRelationship],
    ['Contact Number', profile.emergencyContactNumber],
  ] : []

  return <div className="staff-worker-details" data-demo-worker={profile?.isDemo ? 'true' : undefined}>
    <aside id="staff-worker-details-sidebar" className={collapsed ? 'collapsed' : ''}>
      <div className="staff-worker-brand">
        <img src={`${deploymentAssets}66b1a.png`} alt="TMJ Manpower" width="36" height="36" />
        <span>TMJ Manpower</span>
      </div>
      <nav aria-label="Staff navigation">
        <button type="button" aria-label="Dashboard" onClick={() => onNavigate('Dashboard')}>
          <img src={`${deploymentAssets}5c33f.svg`} alt="" /><span>Dashboard</span>
        </button>
        <button type="button" aria-label="Records" aria-current="page" onClick={onBack}>
          <img src={`${deploymentAssets}4809e.svg`} alt="" /><span>Records</span>
        </button>
        <button type="button" aria-label="Applications" onClick={() => onNavigate('Application Review')}>
          <span className="staff-worker-nav-icon"><img src={`${dashboardAssets}7d500.svg`} alt="" /></span><span>Applicants</span>
          {applicationBadge !== null && <span className="staff-worker-application-badge" aria-label={applicationLabel}>{applicationBadge}</span>}
        </button>
      </nav>
      <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="staff-worker-profile-menu">
        <img src={`${dashboardAssets}a5558.png`} alt="" width="32" height="32" />
        <span><strong>{displayName}</strong><small>HR Staff</small></span>
      </ProfileMenu>
      <button
        type="button"
        className="staff-worker-collapse"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        aria-controls="staff-worker-details-sidebar"
        onClick={() => setCollapsed(!collapsed)}
      ><img src={`${deploymentAssets}83366.svg`} alt="" /></button>
    </aside>

    <main>
      <header className="staff-worker-page-header">
        <button type="button" aria-label="Back to worker records" onClick={onBack}>
          <img src={`${workerDetailsAssets}b0d07.svg`} alt="" />
        </button>
        <h1>Worker Profile</h1>
      </header>

      {isLoading && <div className="staff-worker-detail-state" role="status">Loading worker profile…</div>}
      {isError && <div className="staff-worker-detail-state error" role="alert">Unable to load worker profile. <button type="button" onClick={onBack}>Back to records</button></div>}
      {!isLoading && !isError && profile && <>
        <section className="staff-worker-hero" aria-labelledby="staff-worker-name">
          <img src={`${workerDetailsAssets}f7f46.png`} alt="" width="80" height="80" />
          <div>
            <div className="staff-worker-name-row">
              <h2 id="staff-worker-name">{fullName}</h2>
              {profile.isDemo && <span className="staff-worker-demo-badge">Demo data</span>}
            </div>
            <p>{profile.employeeNo} — {profile.companyName}</p>
            <span className={`staff-worker-status ${profile.employmentStatus.toLowerCase()}`}>
              <img src={`${deploymentAssets}${profile.employmentStatus === 'Regular' ? '38dfe.svg' : '10937.svg'}`} alt="" />
              {profile.employmentStatus}
            </span>
          </div>
        </section>

        <section className="staff-worker-detail-card">
          <h2>Personal Information</h2>
          <dl className="staff-worker-fields personal">
            {personalFields.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value || 'Not recorded'}</dd></div>)}
          </dl>
        </section>

        <section className="staff-worker-detail-card">
          <h2>Employment Details</h2>
          <dl className="staff-worker-fields">
            {employmentFields.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value || 'Not recorded'}</dd></div>)}
          </dl>
        </section>

        <section className="staff-worker-detail-card">
          <h2>Contract Information</h2>
          <dl className="staff-worker-fields">
            {contractFields.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value}</dd></div>)}
          </dl>
        </section>

        <section className="staff-worker-detail-card">
          <h2>Government IDs</h2>
          <dl className="staff-worker-fields three-column">
            {governmentFields.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value || 'Not recorded'}</dd></div>)}
          </dl>
        </section>

        <section className="staff-worker-detail-card">
          <h2>Emergency Contact</h2>
          <dl className="staff-worker-fields">
            {emergencyFields.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value || 'Not recorded'}</dd></div>)}
          </dl>
        </section>

        <section className="staff-worker-detail-card compliance-documents">
          <h2>Compliance Documents</h2>
          <ul>
            {profile.documents.length > 0 ? profile.documents.map(document => {
              const isDone = document.status === 'Verified'
              return <li key={document.id}>
                <span>{document.name}</span>
                <span className={`staff-worker-document-status ${isDone ? 'done' : 'pending'}`}>
                  <img src={`${deploymentAssets}${isDone ? '2b5e1.svg' : '80a70.svg'}`} alt="" />
                  {isDone ? 'Done' : 'Pending'}
                </span>
              </li>
            }) : <li className="empty">No compliance documents recorded.</li>}
          </ul>
        </section>
      </>}
    </main>
  </div>
}
