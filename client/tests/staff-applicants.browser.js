// Run with Vite on port 5180: playwright-cli -s=staff-applicants-check run-code --filename=client/tests/staff-applicants.browser.js
// Synthetic session and API responses only; no live authentication, applicant decisions, or database writes.
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const decisions = [];
  page.on('pageerror', error => errors.push(error.message));
  const user = { id: '00000000-0000-4000-8000-000000000116', aud: 'authenticated', role: 'authenticated', email: 'staff@example.test', app_metadata: {}, user_metadata: { full_name: 'Maria Santos' }, created_at: '2026-01-01T00:00:00Z' };
  const applications = [
    ['application-1', 'Michael', 'Torres', '2026-07-10T00:00:00Z'],
    ['application-2', 'Grace', 'Villareal', '2026-07-11T00:00:00Z'],
    ['application-3', 'Daniel', 'Cruz', '2026-07-12T00:00:00Z'],
    ['application-4', 'Jasmine', 'Ortega', '2026-07-12T00:00:00Z'],
  ].map(([id, firstName, lastName, dateApplied], index) => ({
    id, application_no: `APP-2026-${index + 1}`, status: 'Pending', date_applied: dateApplied,
    remarks: null, created_at: dateApplied, document_count: 3,
    profile: { id: `profile-${index + 1}`, first_name: firstName, middle_name: null, last_name: lastName },
  }));
  const analytics = { total_workers: 0, active_workers: 0, total_active_factories: 0, urgent_alerts: 0, client_drilldown: [], department_drilldown: [], churn_retention: [], upcoming_renewals: [], recent_history: [] };
  const detail = {
    ...applications[0], profile_id: applications[0].profile.id, personal_information: null, legal_information: null,
    educational_background: [], employment_history: [], documents: [], stage_history: [],
  };

  await page.route('https://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/profiles')) return route.fulfill({ json: { role_id: 'staff-fixture', roles: { name: 'HR Staff' } } });
    if (path.includes('/rest/')) return route.fulfill({ json: [] });
    return route.fulfill({ json: { user } });
  });
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (!path.startsWith('/api/')) return route.continue();
    if (path.endsWith('/validate-hr-role')) return route.fulfill({ json: { success: true, authorized: true, role: 'HR Staff', allowedRoles: ['HR Staff'] } });
    if (path.endsWith('/employees/analytics')) return route.fulfill({ json: { success: true, data: analytics } });
    if (path.endsWith('/employees/compliance/alerts')) return route.fulfill({ json: { success: true, data: { alerts: [], unresolved_count: 0 } } });
    if (path === '/api/applicants/review/application-1/decision' && route.request().method() === 'POST') {
      decisions.push(route.request().postDataJSON());
      return route.fulfill({ json: { success: true, data: { application_no: 'APP-2026-1', status: 'Approved' } } });
    }
    if (path === '/api/applicants/review/application-1') return route.fulfill({ json: { success: true, data: detail } });
    if (path === '/api/applicants/review') return route.fulfill({ json: { success: true, data: { data: applications, count: applications.length } } });
    return route.fulfill({ json: { needsPasswordChange: false } });
  });
  await page.addInitScript(({ user }) => {
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.fixture`;
    localStorage.setItem('sb-uglqkrgqtjmkrmqvzfez-auth-token', JSON.stringify({ access_token: token, refresh_token: 'fixture-only', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
  }, { user });

  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.goto('http://127.0.0.1:5180/');
  await page.getByRole('heading', { name: 'Welcome back, Maria' }).waitFor();
  await page.getByRole('button', { name: 'Applications', exact: true }).click();
  await page.getByRole('heading', { name: 'Applicants', exact: true }).waitFor();
  await page.getByText('Michael Torres', { exact: true }).waitFor();
  check(await page.getByRole('button', { name: 'Applicants', exact: true }).getAttribute('aria-current') === 'page', 'Applicants navigation is not active');
  check(await page.getByLabel('4 pending applications').count() === 1, 'Live pending application badge is missing');
  check(await page.getByRole('button', { name: 'User Accounts', exact: true }).count() === 0, 'HR Staff Applicants exposes User Accounts');
  check(Math.round((await page.locator('#application-sidebar').boundingBox()).width) === 240, 'Desktop sidebar does not match the 240px Figma width');
  check(Math.round((await page.getByRole('heading', { name: 'APPLICANT', exact: true }).boundingBox()).height) === 35, 'Table header does not match the 35px Figma height');
  check(Math.round((await page.getByText('Michael Torres', { exact: true }).locator('xpath=ancestor::article').boundingBox()).height) === 70, 'Applicant row does not match the 70px Figma height');

  await page.getByRole('button', { name: 'Approve Michael Torres' }).click();
  const approveDialog = page.getByRole('dialog', { name: 'Approve Applicants' });
  await approveDialog.waitFor();
  await page.waitForTimeout(350);
  const approveBox = await approveDialog.boundingBox();
  check(approveBox && Math.round(approveBox.width) === 420, 'Approve dialog does not match the 420px Figma width');
  check(approveBox && Math.round(approveBox.height) === 282, `Approve dialog height is ${Math.round(approveBox?.height || 0)}px instead of 282px`);
  check(await approveDialog.locator('img[src$="approve-modal.svg"]').count() === 1, 'Approve dialog icon is missing');
  await page.screenshot({ path: '.playwright-cli/staff-applicants-approve.png', fullPage: true });
  await approveDialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByText('Application approved. The applicant has been notified.', { exact: true }).waitFor();
  check(decisions.length === 1 && decisions[0].decision === 'Approved', 'Approve did not use the existing application decision endpoint');

  await page.getByRole('button', { name: 'Reject Michael Torres' }).click();
  const rejectDialog = page.getByRole('dialog', { name: 'Reject Applicants' });
  const reason = rejectDialog.getByRole('textbox', { name: 'Reason for rejection' });
  await reason.waitFor();
  await rejectDialog.getByRole('button', { name: 'Reject', exact: true }).click();
  await rejectDialog.getByText('A reason is required when rejecting an application.', { exact: true }).waitFor();
  await reason.fill('Submitted identification is incomplete.');
  check(await reason.inputValue() === 'Submitted identification is incomplete.', 'Rejection reason is not editable');
  await page.screenshot({ path: '.playwright-cli/staff-applicants-reject.png', fullPage: true });
  await rejectDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  check(decisions.length === 1, 'Empty or cancelled rejection submitted a decision');

  await page.getByRole('button', { name: 'Review Michael Torres' }).click();
  await page.getByRole('heading', { name: 'Application Review', exact: true }).waitFor();
  check(await page.getByText('APP-2026-1', { exact: true }).count() === 1, 'Detailed application review no longer opens');
  await page.getByRole('button', { name: '← Back to applications' }).click();

  await page.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const images = await page.locator('img').evaluateAll(images => images.map(image => ({ src: image.getAttribute('src'), width: image.getBoundingClientRect().width, height: image.getBoundingClientRect().height, loaded: image.naturalWidth > 0 })));
  check(images.every(image => image.loaded && image.width > 0 && image.height > 0 && !image.src.includes('figma.com')), 'An Applicants asset is missing, empty, or remote');
  for (const [asset, width, height] of [
    ['logo.png', 36, 36], ['dashboard.svg', 20, 20], ['records.svg', 20, 20], ['applicants.svg', 22, 22], ['profile.png', 32, 32],
    ['applicant-michael.png', 40, 40], ['applicant-grace.png', 40, 40], ['applicant-daniel.png', 40, 40], ['applicant-jasmine.png', 40, 40],
    ['approve.svg', 15, 15], ['reject.svg', 15, 15], ['collapse.svg', 14, 14],
  ]) {
    const rendered = images.find(image => image.src.endsWith(`/applicants-6583/${asset}`));
    check(rendered && Math.round(rendered.width) === width && Math.round(rendered.height) === height, `${asset} does not match its Figma slot geometry`);
  }
  await page.screenshot({ path: '.playwright-cli/staff-applicants-desktop.png', fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Applicants page overflows the mobile viewport');
  const mobileSidebarBox = await page.locator('#application-sidebar').boundingBox();
  const mobileLayout = await page.evaluate(() => ({ innerWidth, ratio: devicePixelRatio, rootFont: getComputedStyle(document.documentElement).fontSize, medium: matchMedia('(min-width: 48rem)').matches }));
  check(Math.round(mobileSidebarBox.width) === 64, `Mobile sidebar is ${Math.round(mobileSidebarBox.width)}px instead of 64px (${JSON.stringify(mobileLayout)})`);
  check(await page.getByRole('button', { name: 'Approve Michael Torres' }).isVisible(), 'Approve action is hidden on mobile');
  await page.screenshot({ path: '.playwright-cli/staff-applicants-mobile.png', fullPage: true });
  check(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ passed: ['server role gate', 'Figma layout', 'live pending applications', 'local assets', 'approve dialog geometry', 'reject reason validation', 'detailed review', 'mobile containment', 'no runtime errors'], images: images.length }));
}
