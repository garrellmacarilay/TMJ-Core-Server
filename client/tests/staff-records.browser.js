// Build with VITE_SUPABASE_URL=https://records-fixture.supabase.co,
// VITE_SUPABASE_ANON_KEY=fixture-key and VITE_API_URL=/api, then `vite preview` on port 5197
// (the dev server's /src/**/api/** module URLs collide with the **/api/** route mock).
// Run with playwright-cli run-code --filename=client/tests/staff-records.browser.js.
async page => {
  const check = (condition, message) => { if (!condition) throw new Error(message) }
  const user = { id: '00000000-0000-4000-8000-000000000114', role: 'authenticated', aud: 'authenticated', email: 'staff@example.test', user_metadata: { full_name: 'Staff Reviewer' }, app_metadata: {} }
  const workers = Array.from({ length: 12 }, (_, i) => ({
    employee_id: 'worker-' + i, employee_no: 'EMP-' + (1042 + i), profile: { first_name: 'Worker', last_name: String(i + 1) },
    company_name: 'Example Factory', position: 'Operator', employment_status: i % 2 ? 'Trainee' : 'Regular',
    status: i === 11 ? 'Ended' : 'Regular', compliance: ['Compliant', 'Pending', 'At Risk', 'Failed'][i % 4], contract_end: '2027-01-01',
  }))
  const generated = []
  const errors = []
  let releaseList
  const listReady = new Promise(resolve => { releaseList = resolve })
  let failList = true
  let failGeneration = false
  page.on('pageerror', error => errors.push(error.message))
  await page.route('https://records-fixture.supabase.co/**', route => route.fulfill({
    json: route.request().url().includes('/profiles') ? { roles: { name: 'HR Staff' } } : { user },
  }))
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    const json = data => route.fulfill({ json: { success: true, data } })
    if (url.pathname.endsWith('/validate-hr-role')) return route.fulfill({ json: { success: true, authorized: true, role: 'HR Staff' } })
    if (url.pathname.endsWith('/analytics')) return json({ churn_retention: [], recent_history: [], upcoming_renewals: [], client_drilldown: [], department_drilldown: [] })
    if (url.pathname.endsWith('/review')) return json({ data: [], count: 4 })
    if (url.pathname.endsWith('/reference')) return json({ companies: [], positions: [], requirements: [] })
    if (url.pathname === '/api/employees') {
      await listReady
      if (failList) return route.fulfill({ json: { success: false, error: 'Fixture unavailable' }, status: 503 })
      const query = url.searchParams
      const rows = workers.filter(w => (!query.has('status') || w.employment_status === query.get('status')) &&
        (!query.has('search') || w.employee_no.includes(query.get('search'))))
      const offset = Number(query.get('offset'))
      return json({ data: rows.slice(offset, offset + Number(query.get('limit'))), count: rows.length })
    }
    if (/\/dispatch-slip$/.test(url.pathname) && route.request().method() === 'POST') {
      if (failGeneration) return route.fulfill({ status: 422, json: { error: 'Slip logging unavailable.' } })
      generated.push(url.pathname)
      return json({})
    }
    if (/\/(coe|id-card)$/.test(url.pathname)) {
      if (route.request().method() === 'POST') {
        if (failGeneration) return route.fulfill({ status: 422, json: { error: 'Generation unavailable for this worker.' } })
        generated.push(url.pathname)
        return route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.4\n%%EOF\n' })
      }
      return json({ ...workers[0], full_name: 'Worker 1', card_type: 'Regular', issued_date: '2026-12-01',
        valid_until: '2027-12-01', verification_note: 'Fixture preview', date_hired: '2025-01-15' })
    }
    return json({})
  })
  await page.addInitScript(user => {
    const part = value => btoa(JSON.stringify(value))
    const exp = Math.floor(Date.now() / 1000) + 3600
    const token = part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({ sub: user.id, exp }) + '.fixture'
    sessionStorage.setItem('sb-records-fixture-auth-token', JSON.stringify({ access_token: token, refresh_token: 'fixture', token_type: 'bearer', expires_at: exp, user }))
  }, user)

  await page.setViewportSize({ width: 1440, height: 1024 })
  await page.goto('http://127.0.0.1:5197/')
  const button = name => page.getByRole('button', { name, exact: true })
  await button('Records').click()
  await page.getByText('Loading worker records…').waitFor()
  releaseList()
  await page.getByText('Worker records could not be loaded.').waitFor({ timeout: 30000 })
  failList = false
  await button('Try again').click()
  await page.getByText('1–10 of 12 workers').waitFor()
  check(await page.getByRole('table').getByRole('row').count() === 11, 'Expected ten workers and the column headers')
  await page.getByLabel('4 pending applications').waitFor()
  check(await page.locator('.staff-records-actions img').evaluateAll(images =>
    images.every(img => img.complete && img.naturalWidth === 14 && img.getBoundingClientRect().width === 14)),
    'Expected local 14px document icons')
  check(await page.locator('.staff-records-panel').evaluate(el => el.scrollWidth <= el.clientWidth), 'Desktop table overflows')
  check(await button('Previous page').isDisabled(), 'First page must disable Previous')
  await button('Last page').focus()
  await page.keyboard.press('Enter')
  await page.getByText('11–12 of 12 workers').waitFor()
  check(await page.getByText('Page 2 of 2').evaluate(el => el === document.activeElement), 'Uncached page navigation lost focus')
  await page.getByText('Ended', { exact: true }).waitFor()
  await page.getByRole('textbox', { name: 'Search records' }).fill('trainee')
  await page.getByText('1–6 of 6 workers').waitFor()
  await page.getByRole('textbox', { name: 'Search records' }).fill('nobody')
  await page.getByText('No worker records found.').waitFor()
  await page.getByRole('textbox', { name: 'Search records' }).fill('')
  await page.getByText('1–10 of 12 workers').waitFor()
  const label = 'Worker 1 (EMP-1042)'

  for (const [action, title, target] of [
    ['Generate ID', 'Generate ID Template', 'id-card'],
    ['Generate Certificate of Employment', 'Generate Certificate of Employment', 'coe'],
    ['Preview Dispatch Slip', 'Generate Dispatch Slip', null],
  ]) {
    const trigger = button(action + ' for ' + label)
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: title, exact: true })
    await dialog.waitFor()
    await dialog.getByRole('button', { name: 'Preview', exact: true }).waitFor()
    check(Math.round((await dialog.boundingBox()).width) === 480, 'Expected 480px dialog')
    const close = dialog.getByRole('button', { name: 'Close dialog' })
    await close.focus()
    await page.keyboard.press('Shift+Tab')
    const last = dialog.getByRole('button', { name: target ? 'Save & Print' : 'Print Slip', exact: true })
    check(await last.evaluate(el => el === document.activeElement), 'Shift+Tab must wrap within the dialog')
    await page.keyboard.press('Tab')
    check(await close.evaluate(el => el === document.activeElement), 'Tab must return to Close')
    const before = generated.length
    await dialog.getByRole('button', { name: 'Preview', exact: true }).click()
    check((await dialog.locator('[data-expanded=true]').innerText()).includes('Worker 1'), 'Preview must show the target worker')
    check(generated.length === before, 'Preview must issue no document')
    if (target) {
      if (target === 'coe') {
        failGeneration = true
        await dialog.getByRole('button', { name: 'Save & Print' }).click()
        await dialog.getByRole('alert').waitFor()
        failGeneration = false
      }
      const popup = page.waitForEvent('popup')
      await dialog.getByRole('button', { name: 'Save & Print' }).click()
      const viewer = await popup
      await dialog.getByText('PDF opened. Use the viewer to save or print.').waitFor()
      await viewer.close()
      check(generated.at(-1) === '/api/employees/worker-0/' + target, 'Incorrect PDF request')
    } else {
      // US-3.8: a slip is printed only after its issuance is logged.
      const print = dialog.getByRole('button', { name: 'Print Slip' })
      failGeneration = true
      await print.click()
      await dialog.getByRole('alert').waitFor()
      failGeneration = false
      check(await page.locator('iframe[aria-hidden=true]').count() === 0, 'Slip must not print when logging fails')
      await print.click()
      await dialog.getByText('Sent to the print dialog. Choose your 58mm printer.').waitFor()
      check(generated.at(-1) === '/api/employees/worker-0/dispatch-slip', 'Slip issuance was not logged')
      const slip = await page.locator('iframe[aria-hidden=true]').getAttribute('srcdoc')
      check(slip.includes('size: 58mm auto') && slip.includes('Worker 1') && slip.includes('EMP-1042'), 'Incorrect 58mm slip content')
    }
    await page.keyboard.press('Escape')
    check(await trigger.evaluate(el => el === document.activeElement), 'Focus must return to the document trigger')
  }
  await button('More record tools').click()
  await button('Archived').waitFor()
  await button('Import Excel').waitFor()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 390, height: 844 })
  await button('Preview Dispatch Slip for ' + label).click()
  const mobileDialog = page.getByRole('dialog', { name: 'Generate Dispatch Slip' })
  await mobileDialog.getByRole('button', { name: 'Preview' }).click()
  check(await mobileDialog.evaluate(el => el.scrollWidth <= el.clientWidth), 'Mobile dialog overflows horizontally')
  await page.keyboard.press('Escape')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile page overflows horizontally')
  check(await page.locator('.staff-records-table img').evaluateAll(imgs => imgs.every(img => img.complete && img.naturalWidth > 0)), 'Missing table asset')
  check(errors.length === 0, errors.join('\n'))
  return 'Passed desktop, mobile, pagination, search, error recovery, keyboard, document preview and PDF action checks.'
}
