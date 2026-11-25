import type { User } from '@supabase/supabase-js'
import ProfileMenu from '@/shared/components/ProfileMenu'
import OwnerSidebar from './OwnerSidebar'

const assetRoot = '/images/owner-account'
const portalAssetRoot = '/images/owner-portal'
const managerAssetRoot = '/images/manager-dashboard'

type AccountRole = 'Employee' | 'HR Manager' | 'HR Staff' | 'Owner'

const accountNavigation: Record<AccountRole, Array<[string, string]>> = {
  Employee: [['Dashboard', '/images/worker-portal/dashboard.svg']],
  'HR Manager': [
    ['Dashboard', `${managerAssetRoot}/dashboard.svg`],
    ['Deployment Records', `${managerAssetRoot}/application-review.svg`],
    ['User Accounts', `${managerAssetRoot}/accounts.svg`],
    ['Reports', `${managerAssetRoot}/reports.svg`],
  ],
  'HR Staff': [
    ['Dashboard', `${managerAssetRoot}/dashboard.svg`],
    ['Records', `${managerAssetRoot}/application-review.svg`],
    ['Applicants', `${managerAssetRoot}/accounts.svg`],
  ],
  Owner: [],
}

interface OwnerAccountProps {
  onBack: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
  role?: AccountRole
  user: User
}

/** Shared non-Applicant account page, based on the Figma 10:3627 presentation. */
export default function OwnerAccount({ onBack, onLogout, onNavigate, role = 'Owner', user }: OwnerAccountProps) {
  const metadata = user.user_metadata
  const metadataName = [metadata?.first_name, metadata?.last_name].filter(Boolean).join(' ')
  const roleLabel = role === 'Owner' ? 'Agency Owner' : role === 'Employee' ? 'Deployed Worker' : role
  const displayName = metadata?.full_name || metadataName || user.email?.split('@')[0] || roleLabel
  const personalFields = [
    { id: 'owner-full-name', label: 'Full Name', value: displayName },
    { id: 'owner-email', label: 'Email Address', value: user.email || '' },
    { id: 'owner-phone', label: 'Phone Number', value: user.phone || metadata?.phone_number || metadata?.phone || '' },
    { id: 'owner-employee-id', label: 'Employee ID', value: metadata?.employee_id || '' },
    { id: 'owner-birth-date', label: 'Date of Birth', value: metadata?.date_of_birth || metadata?.birth_date || '' },
    { id: 'owner-civil-status', label: 'Civil Status', value: metadata?.civil_status || '' },
    { id: 'owner-address', label: 'Home Address', value: metadata?.home_address || metadata?.address || '' },
    { id: 'owner-gender', label: 'Gender', value: metadata?.gender || '' },
    { id: 'owner-position', label: 'Position', value: metadata?.position || roleLabel },
    { id: 'owner-date-hired', label: 'Date Hired', value: metadata?.date_hired || '' },
  ]
  const emergencyFields = [
    { id: 'owner-emergency-name', label: 'Contact Person', value: metadata?.emergency_contact || '' },
    { id: 'owner-emergency-relationship', label: 'Relationship', value: metadata?.emergency_contact_relationship || '' },
    { id: 'owner-emergency-number', label: 'Contact Number', value: metadata?.emergency_contact_number || '' },
    { id: 'owner-emergency-address', label: 'Address', value: metadata?.emergency_contact_address || '' },
  ]

  return (
    <div className="owner-portal owner-account">
      {role === 'Owner' ? (
        <OwnerSidebar activePage={null} onLogout={onLogout} onNavigate={onNavigate} user={user} />
      ) : (
        <aside className="owner-sidebar">
          <div className="owner-sidebar__brand">
            <img src={`${portalAssetRoot}/logo.png`} alt="TMJ Manpower" className="owner-sidebar__logo" />
            <span className="owner-sidebar__brand-name">TMJ Manpower</span>
          </div>
          <nav className="owner-sidebar__nav" aria-label={`${roleLabel} navigation`}>
            {accountNavigation[role].map(([label, icon]) => (
              <button key={label} type="button" onClick={() => onNavigate(label)} className="owner-sidebar__nav-button">
                <img src={icon} alt="" className="owner-sidebar__nav-icon" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="flex-1" />
          <ProfileMenu user={user} onLogout={onLogout} onNavigate={onNavigate} className="owner-sidebar__profile">
            <img src={`${portalAssetRoot}/profile.png`} alt="" className="owner-sidebar__profile-image" />
            <span className="owner-sidebar__profile-copy">
              <strong>{displayName}</strong>
              <span>{roleLabel}</span>
            </span>
          </ProfileMenu>
        </aside>
      )}

      <main className="owner-account__main">
        <div className="owner-account__content">
          <header className="owner-account__header">
            <button type="button" onClick={onBack} aria-label={`Back to ${roleLabel} dashboard`} className="owner-account__back">
              <img src={`${assetRoot}/back.svg`} alt="" />
            </button>
            <h1>My Account</h1>
          </header>

          <section aria-labelledby="owner-account-profile-heading" className="owner-account__card owner-account__profile-card">
            <img src={`${assetRoot}/account-avatar.png`} alt="" className="owner-account__avatar" />
            <div className="owner-account__identity">
              <h2 id="owner-account-profile-heading">{displayName}</h2>
              <span className="owner-account__role">
                <img src={`${assetRoot}/role-badge.svg`} alt="" />
                {roleLabel}
              </span>
            </div>
            <button type="button" disabled title="Profile photo updates are not available" className="owner-account__action owner-account__photo-action">
              Change Photo
            </button>
          </section>

          <p id="owner-account-readonly-note" className="sr-only">
            Account details are shown from the authenticated profile. Editing is not available on this screen.
          </p>

          <section aria-labelledby="owner-personal-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-personal-heading">Personal Information</h2>
            <div className="owner-account__fields">
              {personalFields.map((field) => (
                <label key={field.id} className="owner-account__field" htmlFor={field.id}>
                  <span>{field.label}</span>
                  <input
                    id={field.id}
                    value={String(field.value)}
                    placeholder="Not provided"
                    readOnly
                    aria-describedby="owner-account-readonly-note"
                  />
                </label>
              ))}
            </div>
            <button type="button" disabled className="owner-account__action">Save Personal Info</button>
          </section>

          <section aria-labelledby="owner-emergency-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-emergency-heading">Emergency Contact</h2>
            <div className="owner-account__fields">
              {emergencyFields.map((field) => (
                <label key={field.id} className="owner-account__field" htmlFor={field.id}>
                  <span>{field.label}</span>
                  <input
                    id={field.id}
                    value={String(field.value)}
                    placeholder="Not provided"
                    readOnly
                    aria-describedby="owner-account-readonly-note"
                  />
                </label>
              ))}
            </div>
            <button type="button" disabled className="owner-account__action owner-account__action--wide">
              Save Emergency Contact
            </button>
          </section>

          <section aria-labelledby="owner-security-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-security-heading">Security</h2>
            <div className="owner-account__fields">
              <label className="owner-account__field owner-account__field--wide" htmlFor="owner-current-password">
                <span>Current Password</span>
                <input id="owner-current-password" type="password" placeholder="••••••••" readOnly aria-describedby="owner-account-readonly-note" />
              </label>
              <label className="owner-account__field" htmlFor="owner-new-password">
                <span>New Password</span>
                <input id="owner-new-password" type="password" placeholder="Enter new password" readOnly aria-describedby="owner-account-readonly-note" />
              </label>
              <label className="owner-account__field" htmlFor="owner-confirm-password">
                <span>Confirm New Password</span>
                <input id="owner-confirm-password" type="password" placeholder="Re-enter new password" readOnly aria-describedby="owner-account-readonly-note" />
              </label>
            </div>
            <button type="button" disabled className="owner-account__action">Update Password</button>
          </section>
        </div>
      </main>
    </div>
  )
}
