// Run with Vite on port 5173: playwright-cli -s=archived-workers-check run-code --filename=client/tests/archived-workers.browser.js
// Synthetic session and API responses only; mutations hit mocked routes, never a database.
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  const user = {
    id: '00000000-0000-4000-8000-000000000119',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'manager@example.test',
    app_metadata: {},
    user_metadata: { full_name: 'Carlo Ramirez' },
    created_at: '2026-01-01T00:00:00Z',
  };
  const summary = { total: 0, verified: 0, submitted: 0, missing: 0, expired: 0, expiring_soon: 0 };
  const records = [
    ['worker-1', 'EMP-1044', 'Pedro', 'Santos', '2026-07-20T00:00:00.000Z'],
    ['worker-2', 'EMP-1050', 'Antonio', 'Reyes', '2026-07-12T00:00:00.000Z'],
  ].map(([id, employeeNo, firstName, lastName, updatedAt], index) => ({
    id,
    employee_id: id,
    employee_no: employeeNo,
    employment_status: 'Regular',
    profile: { id: `profile-${id}`, first_name: firstName, middle_name: null, last_name: lastName, status: 'Inactive' },
    company_id: 'company-1',
    company_name: 'Delta Foods Inc.',
    position: 'Worker',
    department: 'Operations',
    contract_start: '2026-01-01',
    contract_end: updatedAt.slice(0, 10),
    status: 'Ended',
    created_by: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: updatedAt,
    archived_at: updatedAt,
    archive_reason: index === 0 ? 'Contract completed' : 'Resigned',
    archived_by_name: 'Carlo Ramirez',
    requirements: summary,
    compliance: 'Pending',
  }));
  let activeRecords = [{
    ...records[0], id: 'worker-3', employee_id: 'worker-3', employee_no: 'EMP-1060',
    profile: { id: 'profile-worker-3', first_name: 'Maria', middle_name: null, last_name: 'Cruz', status: 'Active' },
    company_name: 'Acme Plant', status: 'Regular', contract_end: '2026-12-31',
    archived_at: null, archive_reason: null, archived_by_name: null,
  }];
  let archivedRecords = records;
  const mutations = [];
  const analytics = {
    total_workers: 2,
    active_workers: 0,
    total_active_factories: 0,
    urgent_alerts: 0,
    client_drilldown: [],
    department_drilldown: [],
    churn_retention: [],
    upcoming_renewals: [],
    recent_history: [],
  };

  await page.route('https://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/profiles')) return route.fulfill({ json: { role_id: 'manager-fixture', roles: { name: 'HR Manager' } } });
    if (path.includes('/rest/')) return route.fulfill({ json: [] });
    return route.fulfill({ json: { user } });
  });
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (!path.startsWith('/api/')) return route.continue();
    if (path.endsWith('/validate-hr-role')) return route.fulfill({ json: { success: true, authorized: true, role: 'HR Manager', allowedRoles: ['HR Manager'] } });
    if (path.endsWith('/password-change-required')) return route.fulfill({ json: { needsPasswordChange: false } });
    if (path.endsWith('/employees/analytics')) return route.fulfill({ json: { success: true, data: analytics } });
    if (path.endsWith('/employees/compliance/alerts')) return route.fulfill({ json: { success: true, data: { alerts: [], unresolved_count: 0 } } });
    if (path.endsWith('/employees/reference')) return route.fulfill({ json: { success: true, data: { companies: [], positions: [], requirements: [] } } });
    const method = route.request().method();
    const workerAction = path.match(/^\/api\/employees\/([^/]+)\/(archive|restore|contract-extensions)$/);
    if (workerAction && method !== 'GET') {
      const [, id, action] = workerAction;
      mutations.push({ id, action, body: route.request().postDataJSON?.() ?? null });
      if (action === 'archive') {
        const worker = activeRecords.find(record => record.employee_id === id);
        activeRecords = activeRecords.filter(record => record.employee_id !== id);
        archivedRecords = [...archivedRecords, { ...worker, status: 'Ended', archived_at: '2026-11-30T00:00:00.000Z', archive_reason: route.request().postDataJSON().reason, archived_by_name: 'Carlo Ramirez' }];
      }
      if (action === 'restore') archivedRecords = archivedRecords.filter(record => record.employee_id !== id);
      return route.fulfill({ status: action === 'contract-extensions' ? 201 : 200, json: { success: true, data: {} } });
    }
    if (path === '/api/employees') {
      const list = new URL(route.request().url()).searchParams.get('archived') === 'true' ? archivedRecords : activeRecords;
      return route.fulfill({ json: { success: true, data: { data: list, count: list.length } } });
    }
    return route.fulfill({ json: { success: true, data: {} } });
  });
  await page.addInitScript(({ user }) => {
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.fixture`;
    localStorage.setItem('sb-uglqkrgqtjmkrmqvzfez-auth-token', JSON.stringify({ access_token: token, refresh_token: 'fixture-only', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
  }, { user });

  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.goto('http://127.0.0.1:5173/');
  await page.getByRole('heading', { name: 'Welcome back, Carlo' }).waitFor();
  await page.getByRole('button', { name: 'Deployment Records', exact: true }).click();
  await page.getByRole('heading', { name: 'Deployment Records', exact: true }).waitFor();

  const archivedButton = page.getByRole('button', { name: 'View Archived Workers' });
  const addButton = page.getByRole('button', { name: '+ Add Record' });
  const archivedBox = await archivedButton.boundingBox();
  const addBox = await addButton.boundingBox();
  check(archivedBox && addBox && archivedBox.x < addBox.x, 'Archived workers button must sit left of Add Record.');
  check(await archivedButton.locator('img').getAttribute('src') === '/images/archived-workers-4041/archive.svg', 'Archive button must use the local Figma icon.');

  // Extend Contract (Figma 10:5048) posts the new end date and a required reason.
  await page.getByRole('button', { name: 'Actions for Maria' }).click();
  await page.getByRole('button', { name: 'Extend Contract', exact: true }).click();
  const extendDialog = page.getByRole('dialog', { name: 'Extend Contract' });
  await extendDialog.waitFor();
  check(await extendDialog.getByText('Dec 31, 2026', { exact: true }).isVisible(), 'Extend dialog must show the current end date.');
  await extendDialog.getByLabel('New End Date').fill('2027-06-30');
  await extendDialog.getByRole('button', { name: 'Extend Contract', exact: true }).click();
  await extendDialog.getByText('A reason is required to extend a contract.', { exact: true }).waitFor();
  check(mutations.length === 0, 'Extension without a reason must not be submitted.');
  await extendDialog.getByLabel('Reason').fill('Client requested continued deployment');
  await extendDialog.getByRole('button', { name: 'Extend Contract', exact: true }).click();
  await page.getByText("Maria Cruz's contract now ends 2027-06-30.", { exact: true }).waitFor();
  check(mutations[0]?.action === 'contract-extensions' && mutations[0].body.new_contract_end === '2027-06-30' && mutations[0].body.reason === 'Client requested continued deployment', 'Extension did not POST the new date and reason.');

  // Archive requires a reason and is a soft archive.
  await page.getByRole('button', { name: 'Actions for Maria' }).click();
  await page.getByRole('button', { name: 'Archive', exact: true }).click();
  const archiveDialog = page.getByRole('dialog', { name: 'Archive this record?' });
  await archiveDialog.waitFor();
  check(await archiveDialog.getByText(/permanently|can't be undone/i).count() === 0, 'Archive dialog must not promise a permanent delete.');
  await archiveDialog.getByRole('button', { name: 'Archive Record' }).click();
  await archiveDialog.getByText('A reason is required to archive a worker.', { exact: true }).waitFor();
  await archiveDialog.getByLabel('Reason for archiving').fill('Contract completed');
  await archiveDialog.getByRole('button', { name: 'Archive Record' }).click();
  await page.getByText('Maria Cruz was archived.', { exact: true }).waitFor();
  check(mutations[1]?.action === 'archive' && mutations[1].body.reason === 'Contract completed', 'Archive did not PATCH the reason.');
  await archivedButton.click();

  await page.getByRole('heading', { name: 'Archived Workers', exact: true }).waitFor();
  await page.getByRole('cell', { name: 'Pedro Santos EMP-1044' }).waitFor();
  check(await page.getByRole('columnheader').allTextContents().then(values => values.join('|')) === 'WORKER|CLIENT|REASON|ARCHIVED ON|ARCHIVED BY|Actions', 'Archived worker headers do not match Figma.');
  check(await page.getByText('Delta Foods Inc.').count() === 2, 'Expected both archived worker rows.');
  check(await page.getByRole('cell', { name: 'Maria Cruz EMP-1060' }).count() === 1, 'Newly archived worker must appear in Archived Workers.');
  check(await page.getByRole('cell', { name: 'Resigned', exact: true }).count() === 1, 'Archive reason must be shown.');
  check(await page.getByRole('cell', { name: 'Carlo Ramirez', exact: true }).count() === 3, 'Archiver must be shown.');

  const assetChecks = await page.locator('img[src^="/images/archived-workers-4041/"]').evaluateAll(images => images.map(image => ({
    src: image.getAttribute('src'),
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    width: Math.round(image.getBoundingClientRect().width),
    height: Math.round(image.getBoundingClientRect().height),
  })));
  check(assetChecks.length >= 9, 'Expected the visible Figma assets on the archived page.');
  check(assetChecks.every(asset => asset.naturalWidth > 0 && asset.naturalHeight > 0), 'Every visible Figma asset must load.');
  check(assetChecks.some(asset => asset.src?.endsWith('/back.svg') && asset.width === 18 && asset.height === 18), 'Back icon geometry must be 18x18.');
  check(assetChecks.filter(asset => asset.src?.endsWith('/restore.svg')).every(asset => asset.width === 15 && asset.height === 15), 'Restore icon geometry must be 15x15.');
  const desktopSidebar = await page.locator('aside').boundingBox();
  const desktopTable = await page.locator('section[aria-labelledby="archived-workers-heading"]').boundingBox();
  check(desktopSidebar?.width === 240, 'Desktop archived workers sidebar must be 240px wide.');
  check(desktopTable && Math.round(desktopTable.x) === 280, 'Desktop archived workers content must begin at x=280.');

  await page.screenshot({ path: '.playwright-cli/archived-workers-desktop.png', fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  check(await page.getByRole('heading', { name: 'Archived Workers', exact: true }).isVisible(), 'Archived workers heading must remain visible on mobile.');
  check((await page.locator('aside').boundingBox())?.width === 80, 'Mobile archived workers sidebar must be 80px wide.');
  check(await page.evaluate(() => document.body.scrollWidth === window.innerWidth), 'Archived workers page must not overflow the mobile viewport.');
  await page.screenshot({ path: '.playwright-cli/archived-workers-mobile.png' });

  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.getByRole('button', { name: 'Restore Pedro Santos' }).click();
  await page.getByText('Pedro Santos was restored. Edit their record to assign a new deployment.', { exact: true }).waitFor();
  check(mutations.some(mutation => mutation.action === 'restore' && mutation.id === 'worker-1'), 'Restore did not PATCH the selected worker.');
  await page.getByRole('cell', { name: 'Pedro Santos EMP-1044' }).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Back to Deployment Records' }).click();
  await page.getByRole('heading', { name: 'Deployment Records', exact: true }).waitFor();
  check(errors.length === 0, `Runtime errors: ${errors.join(' | ')}`);
  console.log(JSON.stringify({ assetChecks, runtimeErrors: errors.length, archivedRows: records.length }));
}
