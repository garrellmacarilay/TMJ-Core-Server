import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', ...parts), 'utf8')
const routes = read('routes', 'auth.routes.ts')
const controller = read('controllers', 'avatar.controller.ts')
const upload = read('middleware', 'avatar-upload.ts')
const authService = read('services', 'auth.service.ts')
const avatarLines = routes.split(/\r?\n/).filter((line) => line.includes("'/auth/me/avatar'"))

test('there are exactly three photo routes, all behind authentication and the account:self permission', () => {
  assert.equal(avatarLines.length, 3)
  assert.deepEqual(avatarLines.map((l) => l.match(/authRouter\.(\w+)/)?.[1]).sort(), ['delete', 'get', 'put'])
  for (const line of avatarLines) assert.ok(line.includes("requirePermission('account:self')"), line)
  // Every route is registered after the router-wide authenticate middleware.
  assert.ok(routes.indexOf('authRouter.use(authenticate)') < routes.indexOf("'/auth/me/avatar'"))
})

test('the upload body is parsed only after the permission check, so unauthenticated bodies are never read', () => {
  const put = avatarLines.find((l) => l.includes('authRouter.put')) ?? ''
  assert.ok(put.indexOf("requirePermission('account:self')") < put.indexOf('avatarUpload'))
})

test('a user can only ever address their own photo: the id comes from the session, never the request', () => {
  assert.doesNotMatch(avatarLines.join('\n'), /:id|:profileId|:userId/)
  assert.doesNotMatch(controller, /req\.params|req\.query|req\.body/)
  assert.equal((controller.match(/req\.userId!/g) ?? []).length, 3)
})

test('uploads are limited to one 2 MB file in the "photo" field and fail with the standard error shape', () => {
  assert.match(upload, /limits: \{ fileSize: AVATAR_MAX_BYTES, files: 1, fields: 0 \}/)
  assert.match(upload, /\.single\('photo'\)/)
  assert.match(upload, /LIMIT_FILE_SIZE[\s\S]*?413/)
  assert.match(upload, /multer\.memoryStorage\(\)/)
})

test('deleting an account also deletes its stored photo', () => {
  const deleteUser = authService.split('async deleteUser')[1]?.split('async needsPasswordChange')[0] ?? ''
  assert.match(deleteUser, /avatarService\.purge\(userId\)/)
  assert.ok(deleteUser.indexOf('avatarService.purge') < deleteUser.indexOf('auth.admin.deleteUser'), 'the file is removed before the account row is gone')
})
