import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const result = await build({
  entryPoints: [fileURLToPath(new URL('./ApplicationReview.tsx', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  plugins: [{ name: 'application-review-fixtures', setup(build) {
    build.onResolve({ filter: /useApplicationReview|useHrRecords|useAvatar|useRole|ProfileMenu|NotificationBell|Modal|AlertBanner|applicant\.api$/ }, args => ({ path: args.path, namespace: 'fixture' }))
    build.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({
      contents: args.path.includes('useApplicationReview')
        ? `
          export const useApplicationQueue = params => { globalThis.applicationQueueParams = params; return globalThis.applicationQueue }
          export const usePendingApplicationCount = () => ({ data: globalThis.applicationQueue?.data?.count, isLoading: Boolean(globalThis.applicationQueue?.isLoading), isError: Boolean(globalThis.applicationQueue?.isError) })
          export const useApplicationForReview = () => ({ data: null, refetch() {} })
          export const useUpdateApplicationData = () => ({ isPending: false, mutateAsync: async () => ({}) })
          export const useDecideApplication = () => ({ isPending: false, mutateAsync: async () => ({}) })
          export const useRejectApplicationDocument = () => ({ isPending: false, mutate() {} })
        `
        : args.path.includes('useHrRecords')
          ? 'export const usePendingFactoryDeletionCount = () => ({ data: 0 })'
        : args.path.includes('NotificationBell')
          ? 'export default function NotificationBell() { return null }'
        : args.path.includes('useAvatar')
          ? 'export const useAvatarUrl = () => ({ data: null })'
        : args.path.includes('useRole')
          ? 'export const useRole = () => ({ data: globalThis.applicationRole })'
          : args.path.includes('ProfileMenu')
            ? 'export default function ProfileMenu(props) { return props.children }'
            : args.path.includes('Modal')
              ? 'export default function Modal() { return null }'
              : args.path.includes('AlertBanner')
                ? 'export default function AlertBanner(props) { return props.message }'
                : `export const EDUCATION_LEVELS = []`,
    }))
  } }],
})

const module = { exports: {} }
new Function('require', 'module', 'exports', result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports)
const ApplicationReview = module.exports.default
const source = readFileSync(new URL('./ApplicationReview.tsx', import.meta.url), 'utf8')

const applications = [
  ['application-1', 'Michael', 'Torres', '2026-07-10T00:00:00Z'],
  ['application-2', 'Grace', 'Villareal', '2026-07-11T00:00:00Z'],
  ['application-3', 'Daniel', 'Cruz', '2026-07-12T00:00:00Z'],
  ['application-4', 'Jasmine', 'Ortega', '2026-07-12T00:00:00Z'],
].map(([id, firstName, lastName, dateApplied], index) => ({
  id,
  application_no: `APP-2026-${index + 1}`,
  status: 'Pending',
  date_applied: dateApplied,
  remarks: null,
  created_at: dateApplied,
  profile: { id: `profile-${index + 1}`, first_name: firstName, middle_name: null, last_name: lastName },
  document_count: 3,
}))

function render(queue = { data: { data: applications, count: 4 } }, role = 'HR Staff') {
  globalThis.applicationQueue = queue
  globalThis.applicationRole = role
  return renderToStaticMarkup(React.createElement(ApplicationReview, {
    user: { id: 'staff-1', user_metadata: { full_name: 'Maria Santos' } },
    onLogout() {},
    onNavigate() {},
  }))
}

test('HR Staff Applicants matches Figma 10:6583 with live pending data and local assets', () => {
  const html = render()
  assert.deepEqual(globalThis.applicationQueueParams, { status: 'Pending', limit: 50 })
  assert.match(html, /<h1[^>]*>Applicants<\/h1>/)
  assert.match(html, /Review submitted applications and decide to approve or reject/)
  assert.match(html, /aria-label="Staff navigation"/)
  assert.match(html, /aria-current="page"[^>]*aria-label="Applicants"|aria-label="Applicants"[^>]*aria-current="page"/)
  assert.match(html, /4 pending applications/)
  assert.match(html, /Michael Torres/)
  assert.match(html, /Submitted Jul 10, 2026/)
  assert.match(html, /Review Michael Torres/)
  assert.match(html, /Approve Michael Torres/)
  assert.match(html, /Reject Michael Torres/)
  assert.match(html, />MT<\/span>/)
  assert.doesNotMatch(html, /applicant-(michael|grace|daniel|jasmine)\.png/)
  assert.match(html, /applicants-6583\/approve\.svg/)
  assert.match(html, /applicants-6583\/reject\.svg/)
  assert.doesNotMatch(html, /figma\.com\/api\/mcp\/asset|Application Review<\/h1>|APPLICATION NO\.|DOCUMENTS/)
})

test('Applicants exposes loading, empty, and error states without demo data', () => {
  assert.match(render({ isLoading: true }), /Loading applications/)
  const failed = render({ isError: true, refetch() {} })
  assert.match(failed, /Unable to load pending applications/)
  assert.match(failed, /Application count unavailable/)
  assert.doesNotMatch(failed, /Michael Torres|Demo data|demo pending/)
  assert.match(render({ isError: true, refetch() {} }, 'HR Manager'), /Unable to load pending applications/)
  assert.match(render({ data: { data: [], count: 0 } }), /No pending applications/)
  delete globalThis.applicationQueue
  delete globalThis.applicationQueueParams
  delete globalThis.applicationRole
})

test('Applicant review includes the four Figma states and a persisted document rejection', () => {
  assert.match(source, /applicant-review-6636/)
  assert.match(source, /Documents Uploaded/)
  assert.match(source, /Profile Details/)
  assert.match(source, /\['Blood Type', personalInformation\?\.blood_type\]/)
  assert.match(source, /Uploaded Documents/)
  assert.match(source, /Preview not available — use Download to view the full file/)
  assert.match(source, /Reject Document/)
  assert.match(source, /A reason is required when rejecting a document\./)
  assert.doesNotMatch(source, /not connected to an approved server workflow/)
  assert.match(source, /rejectDocumentMutation\.mutate\(\s*\{ applicantId: selectedId, documentId: rejectDocument\.id, reason \}/)
  assert.match(source, /document\.review_status === 'Rejected'/)
  assert.match(source, /detail\?\.status === 'Pending' && \(/)
  assert.doesNotMatch(source, /figma\.com\/api\/mcp\/asset/)
})

test('decision dialog announces its title and description once', () => {
  assert.match(source, /\[&>div>h2\]:sr-only \[&>div>p\]:sr-only/)
  assert.match(source, /<h2 aria-hidden="true" className="min-h-7 text-center/)
  assert.match(source, /<p aria-hidden="true" className="flex min-h-\[60px\]/)
})
