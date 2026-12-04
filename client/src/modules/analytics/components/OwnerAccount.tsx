import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/shared/config/supabase'
import AlertBanner from '@/shared/components/AlertBanner'
import AppSidebar from '@/shared/components/AppSidebar'
import UserAvatar from '@/shared/components/UserAvatar'
import { validateAvatarFile } from '@/modules/auth/api/avatar.api'
import { useAvatarUrl, useRemoveAvatar, useUploadAvatar } from '@/modules/auth/hooks/useAvatar'
import { useWorkerDashboard } from '@/modules/employees/hooks/useWorkerDashboard'

const assetRoot = '/images/owner-account'
const API_BASE = import.meta.env.VITE_API_URL || '/api'
const MY_PROFILE_QUERY_KEY = ['my-profile'] as const

type AccountRole = 'Employee' | 'HR Manager' | 'HR Staff' | 'Owner'

interface MyProfile {
  first_name: string
  middle_name: string | null
  last_name: string
}

async function authorizedFetch(path: string, init: RequestInit = {}) {
  const token = (await supabase.auth.getSession()).data.session?.access_token
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || body?.success === false) throw new Error(body?.error || `Request failed (${res.status})`)
  return body
}

interface OwnerAccountProps {
  onBack: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
  role?: AccountRole
  user: User
}

/**
 * Shared non-Applicant account page (Figma 10:3627). Users can change their own
 * name (PATCH /api/auth/me, account:self) and password. Other personal and
 * emergency-contact data is maintained by HR Staff and shown read-only here.
 */
export default function OwnerAccount({ onBack, onLogout, onNavigate, role = 'Owner', user }: OwnerAccountProps) {
  const queryClient = useQueryClient()
  const metadata = user.user_metadata
  // Workers' HR-managed fields live in their employee record, not in auth metadata.
  // A disabled query still returns cached data, so gate the read on role too.
  const workerQuery = useWorkerDashboard(role === 'Employee')
  const workerRecord = role === 'Employee' ? workerQuery.data : undefined
  const personal = workerRecord?.personal_information
  const roleLabel = role === 'Owner' ? 'Agency Owner' : role === 'Employee' ? 'Deployed Worker' : role

  const profile = useQuery({
    queryKey: MY_PROFILE_QUERY_KEY,
    queryFn: async () => (await authorizedFetch('/auth/me')).data as MyProfile,
  })
  const [names, setNames] = useState({ first_name: '', middle_name: '', last_name: '' })
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; message: string } | null>(null)

  // Own profile photo: validated here for a quick message, and again (authoritatively) by the server.
  const { data: avatarUrl } = useAvatarUrl(user.id)
  const uploadPhoto = useUploadAvatar(user.id)
  const removePhoto = useRemoveAvatar(user.id)
  const photoInput = useRef<HTMLInputElement>(null)
  const photoBusy = uploadPhoto.isPending || removePhoto.isPending
  const choosePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // lets the same file be chosen again after an error
    if (!file) return
    const problem = validateAvatarFile(file)
    if (problem) return setNotice({ variant: 'error', message: problem })
    setNotice(null)
    uploadPhoto.mutate(file, {
      onSuccess: () => setNotice({ variant: 'success', message: 'Your profile photo was updated.' }),
      onError: (error) => setNotice({ variant: 'error', message: error.message }),
    })
  }
  const deletePhoto = () => {
    setNotice(null)
    removePhoto.mutate(undefined, {
      onSuccess: () => setNotice({ variant: 'success', message: 'Your profile photo was removed.' }),
      onError: (error) => setNotice({ variant: 'error', message: error.message }),
    })
  }
  useEffect(() => {
    if (profile.data) {
      setNames({
        first_name: profile.data.first_name ?? '',
        middle_name: profile.data.middle_name ?? '',
        last_name: profile.data.last_name ?? '',
      })
    }
  }, [profile.data])

  const saveNames = useMutation({
    mutationFn: () => authorizedFetch('/auth/me', { method: 'PATCH', body: JSON.stringify(names) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MY_PROFILE_QUERY_KEY })
      setNotice({ variant: 'success', message: 'Your name was updated.' })
    },
    onError: (error) => setNotice({ variant: 'error', message: error.message }),
  })

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const changePassword = useMutation({
    mutationFn: async () => {
      if (!user.email) throw new Error('This account has no email address to verify against.')
      // Confirm the current password before replacing it.
      const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: passwords.current })
      if (verifyError) throw new Error('Current password is incorrect.')
      const { error: updateError } = await supabase.auth.updateUser({ password: passwords.next })
      if (updateError) throw new Error(updateError.message)
      await authorizedFetch('/change-password', { method: 'POST' })
    },
    onSuccess: () => {
      setPasswords({ current: '', next: '', confirm: '' })
      setNotice({ variant: 'success', message: 'Your password was changed.' })
    },
    onError: (error) => setPasswordError(error.message),
  })

  const fullName = profile.data
    ? [profile.data.first_name, profile.data.middle_name, profile.data.last_name].filter(Boolean).join(' ')
    : metadata?.full_name || user.email?.split('@')[0] || roleLabel

  const hrManagedFields = [
    { id: 'owner-email', label: 'Email Address', value: user.email || '' },
    { id: 'owner-phone', label: 'Phone Number', value: personal?.contact_number || user.phone || metadata?.phone_number || metadata?.phone || '' },
    { id: 'owner-employee-id', label: 'Employee ID', value: workerRecord?.employee?.employee_no || metadata?.employee_id || '' },
    { id: 'owner-birth-date', label: 'Date of Birth', value: personal?.birth_date || metadata?.date_of_birth || metadata?.birth_date || '' },
    { id: 'owner-civil-status', label: 'Civil Status', value: personal?.civil_status || metadata?.civil_status || '' },
    { id: 'owner-address', label: 'Home Address', value: personal?.address || metadata?.home_address || metadata?.address || '' },
    { id: 'owner-gender', label: 'Gender', value: personal?.gender || metadata?.gender || '' },
    { id: 'owner-position', label: 'Position', value: workerRecord?.deployment?.position || metadata?.position || roleLabel },
    { id: 'owner-date-hired', label: 'Date Hired', value: workerRecord?.employee?.hired_at?.slice(0, 10) || metadata?.date_hired || '' },
  ]
  const emergencyFields = [
    { id: 'owner-emergency-name', label: 'Contact Person', value: personal?.emergency_contact || metadata?.emergency_contact || '' },
    { id: 'owner-emergency-relationship', label: 'Relationship', value: personal?.emergency_contact_relationship || metadata?.emergency_contact_relationship || '' },
    { id: 'owner-emergency-number', label: 'Contact Number', value: personal?.emergency_contact_number || metadata?.emergency_contact_number || '' },
    { id: 'owner-emergency-address', label: 'Address', value: personal?.emergency_contact_address || metadata?.emergency_contact_address || '' },
  ]

  const submitNames = (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    if (!names.first_name.trim() || !names.last_name.trim()) {
      setNotice({ variant: 'error', message: 'First and last name are required.' })
      return
    }
    saveNames.mutate()
  }

  const submitPassword = (event: FormEvent) => {
    event.preventDefault()
    setNotice(null)
    setPasswordError(null)
    if (!passwords.current || !passwords.next || !passwords.confirm) return setPasswordError('Please fill in all password fields.')
    if (passwords.next.length < 8) return setPasswordError('New password must be at least 8 characters.')
    if (passwords.next !== passwords.confirm) return setPasswordError('New passwords do not match.')
    if (passwords.next === passwords.current) return setPasswordError('Choose a password different from the current one.')
    changePassword.mutate()
  }

  return (
    <div className="owner-portal owner-account max-lg:flex-col">
      <AppSidebar role={role} activePage={null} onLogout={onLogout} onNavigate={onNavigate} user={user} />

      <main className="owner-account__main">
        <div className="owner-account__content">
          <header className="owner-account__header">
            <button type="button" onClick={onBack} aria-label={`Back to ${roleLabel} dashboard`} className="owner-account__back">
              <img src={`${assetRoot}/back.svg`} alt="" />
            </button>
            <h1>My Account</h1>
          </header>

          <div aria-live="polite">
            {notice && <AlertBanner variant={notice.variant} message={notice.message} onDismiss={() => setNotice(null)} />}
          </div>

          <section aria-labelledby="owner-account-profile-heading" className="owner-account__card owner-account__profile-card">
            <UserAvatar src={avatarUrl} fallback={`${assetRoot}/account-avatar.png`} size={80} className="owner-account__avatar" />
            <div className="owner-account__identity">
              <h2 id="owner-account-profile-heading">{fullName}</h2>
              <span className="owner-account__role">
                <img src={`${assetRoot}/role-badge.svg`} alt="" />
                {roleLabel}
              </span>
            </div>
            <div className="owner-account__photo-actions">
              <input
                ref={photoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose a profile photo"
                onChange={choosePhoto}
                hidden
              />
              <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} className="owner-account__action owner-account__photo-action">
                {uploadPhoto.isPending ? 'Uploading…' : 'Change Photo'}
              </button>
              {avatarUrl && (
                <button type="button" onClick={deletePhoto} disabled={photoBusy} className="owner-account__action owner-account__photo-action owner-account__action--secondary">
                  {removePhoto.isPending ? 'Removing…' : 'Remove Photo'}
                </button>
              )}
            </div>
          </section>

          <p id="owner-account-hr-note" className="text-xs text-[#525252]">
            Fields marked "Managed by HR" are maintained by TMJ HR Staff. Contact HR to correct them.
          </p>

          <form onSubmit={submitNames} aria-labelledby="owner-personal-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-personal-heading">Personal Information</h2>
            <div className="owner-account__fields">
              {([['owner-first-name', 'First Name', 'first_name'], ['owner-middle-name', 'Middle Name', 'middle_name'], ['owner-last-name', 'Last Name', 'last_name']] as const).map(([id, label, key]) => (
                <label key={id} className="owner-account__field" htmlFor={id}>
                  <span>{label}</span>
                  <input
                    id={id}
                    value={names[key]}
                    maxLength={100}
                    disabled={profile.isLoading}
                    required={key !== 'middle_name'}
                    onChange={(event) => setNames((current) => ({ ...current, [key]: event.target.value }))}
                  />
                </label>
              ))}
              {hrManagedFields.map((field) => (
                <label key={field.id} className="owner-account__field" htmlFor={field.id}>
                  <span>{field.label} <small className="text-[#737373]">(Managed by HR)</small></span>
                  <input id={field.id} value={String(field.value)} placeholder="Not provided" readOnly aria-describedby="owner-account-hr-note" />
                </label>
              ))}
            </div>
            {profile.isError && <p role="alert" className="text-xs text-[#b91c1c]">Your profile could not be loaded. Refresh to try again.</p>}
            <button type="submit" disabled={saveNames.isPending || profile.isLoading || profile.isError} className="owner-account__action">
              {saveNames.isPending ? 'Saving…' : 'Save Personal Info'}
            </button>
          </form>

          <section aria-labelledby="owner-emergency-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-emergency-heading">Emergency Contact <small className="text-[#737373]">(Managed by HR)</small></h2>
            <div className="owner-account__fields">
              {emergencyFields.map((field) => (
                <label key={field.id} className="owner-account__field" htmlFor={field.id}>
                  <span>{field.label}</span>
                  <input id={field.id} value={String(field.value)} placeholder="Not provided" readOnly aria-describedby="owner-account-hr-note" />
                </label>
              ))}
            </div>
          </section>

          <form onSubmit={submitPassword} aria-labelledby="owner-security-heading" className="owner-account__card owner-account__section">
            <h2 id="owner-security-heading">Security</h2>
            <div className="owner-account__fields">
              <label className="owner-account__field owner-account__field--wide" htmlFor="owner-current-password">
                <span>Current Password</span>
                <input id="owner-current-password" type="password" autoComplete="current-password" value={passwords.current} onChange={(event) => setPasswords((p) => ({ ...p, current: event.target.value }))} />
              </label>
              <label className="owner-account__field" htmlFor="owner-new-password">
                <span>New Password</span>
                <input id="owner-new-password" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" value={passwords.next} onChange={(event) => setPasswords((p) => ({ ...p, next: event.target.value }))} />
              </label>
              <label className="owner-account__field" htmlFor="owner-confirm-password">
                <span>Confirm New Password</span>
                <input id="owner-confirm-password" type="password" autoComplete="new-password" placeholder="Re-enter new password" value={passwords.confirm} onChange={(event) => setPasswords((p) => ({ ...p, confirm: event.target.value }))} />
              </label>
            </div>
            {passwordError && <p role="alert" className="text-xs text-[#b91c1c]">{passwordError}</p>}
            <button type="submit" disabled={changePassword.isPending} className="owner-account__action">
              {changePassword.isPending ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
