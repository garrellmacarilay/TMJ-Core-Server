// Run with Vite on port 5173: playwright-cli -s=archived-workers-check run-code --filename=client/tests/archived-workers.browser.js
// Synthetic session and API responses only; no live worker mutation or database write.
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
  ].map(([id, employeeNo, firstName, lastName, updatedAt]) => ({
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
    requirements: summary,
    compliance: 'Pending',
  }));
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
    if (path === '/api/employees') return route.fulfill({ json: { success: true, data: { data: records, count: records.length } } });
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
  await archivedButton.click();

  await page.getByRole('heading', { name: 'Archived Workers', exact: true }).waitFor();
  await page.getByRole('cell', { name: 'Pedro Santos EMP-1044' }).waitFor();
  check(await page.getByRole('columnheader').allTextContents().then(values => values.join('|')) === 'WORKER|CLIENT|REASON|ARCHIVED ON|ARCHIVED BY|Actions', 'Archived worker headers do not match Figma.');
  check(await page.getByText('Delta Foods Inc.').count() === 2, 'Expected both archived worker rows.');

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
  await page.getByRole('button', { name: 'Restore' }).first().click();
  await page.getByText(/no approved restore endpoint exists/i).waitFor();
  await page.getByRole('button', { name: 'Back to Deployment Records' }).click();
  await page.getByRole('heading', { name: 'Deployment Records', exact: true }).waitFor();
  check(errors.length === 0, `Runtime errors: ${errors.join(' | ')}`);
  console.log(JSON.stringify({ assetChecks, runtimeErrors: errors.length, archivedRows: records.length }));
}
