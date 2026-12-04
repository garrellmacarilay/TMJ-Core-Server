// Runs every scripts/check-*.mjs and reports one line each; exits non-zero if any fail.
// Run: npm run check (from server/)
// Live sections need TMJ_CHECK_EMAIL / TMJ_CHECK_PASSWORD (a seeded HR Manager demo account);
// without them each script runs its static checks only and says so.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const serverRoot = fileURLToPath(new URL('..', import.meta.url))
const scripts = readdirSync(new URL('.', import.meta.url)).filter((f) => /^check-.*\.mjs$/.test(f)).sort()

let failed = 0
for (const script of scripts) {
  const run = spawnSync(process.execPath, [`scripts/${script}`], { cwd: serverRoot, encoding: 'utf8', env: process.env })
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`
  if (run.status === 0) {
    const note = /live checks skipped|LIVE (SHAPE )?CHECKS SKIPPED/i.test(output) ? ' (static only: live checks skipped)' : ''
    console.log(`PASS  ${script}${note}`)
  } else {
    failed++
    console.log(`FAIL  ${script}`)
    console.log(output.split(/\r?\n/).filter((l) => /Error|assert|rejected|expected|actual/i.test(l)).slice(0, 4).map((l) => `      ${l.trim()}`).join('\n'))
  }
}
console.log(`\n${scripts.length - failed}/${scripts.length} check scripts passed`)
process.exit(failed ? 1 : 0)
