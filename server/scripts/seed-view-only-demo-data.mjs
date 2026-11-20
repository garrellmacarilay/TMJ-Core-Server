// Creates synthetic records for local/demo viewing only. Run from server/:
// node --env-file=.env scripts/seed-view-only-demo-data.mjs
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
assert(supabaseUrl && serviceRoleKey, 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const workerSeeds = [
  ['worker', 'worker@tmj-demo.com', 'Demo Worker 01'],
  ['view-worker-02', 'view-worker-02@tmj-demo.invalid', 'Demo Worker 02'],
  ['view-worker-03', 'view-worker-03@tmj-demo.invalid', 'Demo Worker 03'],
  ['view-worker-04', 'view-worker-04@tmj-demo.invalid', 'Demo Worker 04'],
  ['view-worker-05', 'view-worker-05@tmj-demo.invalid', 'Demo Worker 05'],
  ['view-worker-06', 'view-worker-06@tmj-demo.invalid', 'Demo Worker 06'],
  ['view-worker-07', 'view-worker-07@tmj-demo.invalid', 'Demo Worker 07'],
  ['view-worker-08', 'view-worker-08@tmj-demo.invalid', 'Demo Worker 08'],
  ['view-worker-09', 'view-worker-09@tmj-demo.invalid', 'Demo Worker 09'],
  ['view-worker-10', 'view-worker-10@tmj-demo.invalid', 'Demo Worker 10'],
]

const applicantSeeds = [
  ['appli', 'appli@tmj-demo.com', 'Demo Applicant 01'],
  ['upcoming-applicant-02', 'upcoming-applicant-02@tmj-demo.invalid', 'Demo Applicant 02'],
  ['upcoming-applicant-03', 'upcoming-applicant-03@tmj-demo.invalid', 'Demo Applicant 03'],
  ['upcoming-applicant-04', 'upcoming-applicant-04@tmj-demo.invalid', 'Demo Applicant 04'],
  ['upcoming-applicant-05', 'upcoming-applicant-05@tmj-demo.invalid', 'Demo Applicant 05'],
]

const { data: roleRows, error: roleError } = await supabase.from('roles').select('id, name')
assert.equal(roleError, null, roleError?.message)
const roleByName = new Map((roleRows ?? []).map((role) => [role.name, role.id]))
assert(roleByName.get('Employee'), 'Employee role is missing')
assert(roleByName.get('Applicant'), 'Applicant role is missing')

const { data: usersPage, error: usersError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
assert.equal(usersError, null, usersError?.message)
const userByEmail = new Map((usersPage?.users ?? []).map((user) => [user.email, user]))

for (const [, email, label] of [...workerSeeds.slice(1), ...applicantSeeds.slice(1)]) {
  if (userByEmail.has(email)) continue
  const [firstName, ...lastNameParts] = label.split(' ')
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { first_name: firstName, last_name: lastNameParts.join(' ') },
  })
  assert.equal(error, null, error?.message)
  assert(data.user, `Could not create synthetic record identity for ${label}`)
  userByEmail.set(email, data.user)
}

const workerUser = userByEmail.get('worker@tmj-demo.com')
const applicantUser = userByEmail.get('appli@tmj-demo.com')
const adminUser = userByEmail.get('admin@tmj-demo.com')
assert(workerUser && applicantUser && adminUser, 'The worker, applicant, and admin demo accounts must exist')

for (const [, email, label] of workerSeeds) {
  const user = userByEmail.get(email)
  assert(user, `Missing worker identity for ${label}`)
  if (email.endsWith('.invalid')) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, { ban_duration: '876000h' })
    assert.equal(error, null, error?.message)
  }
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    role_id: roleByName.get('Employee'),
    first_name: email === 'worker@tmj-demo.com' ? 'worker' : 'Demo',
    middle_name: null,
    last_name: email === 'worker@tmj-demo.com' ? 'Worker' : label.replace('Demo ', ''),
    status: 'Active',
  }, { onConflict: 'id' })
  assert.equal(error, null, error?.message)
}

for (const [, email, label] of applicantSeeds) {
  const user = userByEmail.get(email)
  assert(user, `Missing applicant identity for ${label}`)
  if (email.endsWith('.invalid')) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, { ban_duration: '876000h' })
    assert.equal(error, null, error?.message)
  }
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    role_id: roleByName.get('Applicant'),
    first_name: email === 'appli@tmj-demo.com' ? 'appli' : 'Demo',
    middle_name: null,
    last_name: email === 'appli@tmj-demo.com' ? 'Applicant' : label.replace('Demo ', ''),
    status: 'Active',
  }, { onConflict: 'id' })
  assert.equal(error, null, error?.message)
}

const companyName = 'Demo Workforce Client'
const { data: existingCompany, error: existingCompanyError } = await supabase
  .from('client_companies')
  .select('id')
  .eq('company_name', companyName)
  .maybeSingle()
assert.equal(existingCompanyError, null, existingCompanyError?.message)
const { data: company, error: companyError } = existingCompany
  ? { data: existingCompany, error: null }
  : await supabase.from('client_companies').insert({
    company_name: companyName,
    manager_name: 'Synthetic Demo Manager',
    address: 'Demo Records Only',
  }).select('id').single()
assert.equal(companyError, null, companyError?.message)
assert(company, 'Demo client company could not be created')

for (const [index, [, email]] of workerSeeds.entries()) {
  const user = userByEmail.get(email)
  assert(user, `Missing employee profile at row ${index + 1}`)
  const employeeNo = `DEMO-EMP-${String(index + 1).padStart(3, '0')}`
  const { data: employee, error: employeeError } = await supabase.from('employees').upsert({
    profile_id: user.id,
    employee_no: employeeNo,
    employment_status: index % 2 === 0 ? 'Regular' : 'Trainee',
    hired_at: index % 2 === 0 ? `2026-${String((index % 6) + 1).padStart(2, '0')}-15` : null,
  }, { onConflict: 'employee_no' }).select('id').single()
  assert.equal(employeeError, null, employeeError?.message)
  assert(employee, `Could not create ${employeeNo}`)

  const { data: currentDeployment, error: deploymentLookupError } = await supabase
    .from('deployment')
    .select('id')
    .eq('employee_id', employee.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  assert.equal(deploymentLookupError, null, deploymentLookupError?.message)
  const deploymentValues = {
    employee_id: employee.id,
    company_id: company.id,
    created_by: adminUser.id,
    position: index % 2 === 0 ? 'Production Associate' : 'Warehouse Assistant',
    department: index % 3 === 0 ? 'Production' : 'Operations',
    contract_start: `2026-${String((index % 6) + 1).padStart(2, '0')}-01`,
    contract_end: `2027-${String((index % 6) + 1).padStart(2, '0')}-28`,
    status: index % 2 === 0 ? 'Regular' : 'Trainee',
  }
  const { error: deploymentError } = currentDeployment
    ? await supabase.from('deployment').update(deploymentValues).eq('id', currentDeployment.id)
    : await supabase.from('deployment').insert(deploymentValues)
  assert.equal(deploymentError, null, deploymentError?.message)
}

for (const [index, [, email]] of applicantSeeds.entries()) {
  const user = userByEmail.get(email)
  assert(user, `Missing applicant profile at row ${index + 1}`)
  const applicationNo = `DEMO-APP-202611-${String(index + 1).padStart(2, '0')}`
  const { data: existingApplication, error: applicationLookupError } = await supabase
    .from('applicants')
    .select('id')
    .eq('profile_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  assert.equal(applicationLookupError, null, applicationLookupError?.message)
  const applicationValues = {
    profile_id: user.id,
    application_no: applicationNo,
    status: 'Pending',
    date_applied: `2026-11-${String(15 + index).padStart(2, '0')}`,
    remarks: 'Synthetic view-only demo application',
  }
  const { error: applicationError } = existingApplication
    ? await supabase.from('applicants').update(applicationValues).eq('id', existingApplication.id)
    : await supabase.from('applicants').insert(applicationValues)
  assert.equal(applicationError, null, applicationError?.message)
}

const workerNumbers = workerSeeds.map((_, index) => `DEMO-EMP-${String(index + 1).padStart(3, '0')}`)
const applicationNumbers = applicantSeeds.map((_, index) => `DEMO-APP-202611-${String(index + 1).padStart(2, '0')}`)
const { data: seededEmployees, error: seededEmployeesError } = await supabase.from('employees').select('id, employee_no').in('employee_no', workerNumbers)
assert.equal(seededEmployeesError, null, seededEmployeesError?.message)
assert.equal(seededEmployees?.length, 10, 'Expected 10 demo employee records')
const { data: seededDeployments, error: seededDeploymentsError } = await supabase.from('deployment').select('id').in('employee_id', seededEmployees.map((employee) => employee.id))
assert.equal(seededDeploymentsError, null, seededDeploymentsError?.message)
assert.equal(seededDeployments?.length, 10, 'Expected 10 demo deployment records')
const { data: seededApplications, error: seededApplicationsError } = await supabase.from('applicants').select('id, status').in('application_no', applicationNumbers)
assert.equal(seededApplicationsError, null, seededApplicationsError?.message)
assert.equal(seededApplications?.length, 5, 'Expected 5 demo applicant records')
assert(seededApplications.every((application) => application.status === 'Pending'), 'All demo applications must remain pending')

console.log('Seeded 10 demo worker/deployment records and 5 pending demo applications.')
