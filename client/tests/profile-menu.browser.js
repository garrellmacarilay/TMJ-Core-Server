// Run with Vite on port 5180: playwright-cli -s=profile-menu-check run-code --filename=client/tests/profile-menu.browser.js
// Synthetic sessions and API responses only; no live authentication or database writes.
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const appUrl = 'http://127.0.0.1:5180/';
  let role = 'Owner';
  let user = null;
  const analytics = {
    total_workers: 0, active_workers: 0, total_active_factories: 0, urgent_alerts: 0,
    client_drilldown: [], department_drilldown: [], churn_retention: [], upcoming_renewals: [], recent_history: [],
  };

  await page.route('https://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/profiles')) return route.fulfill({ json: { role_id: `${role}-fixture`, roles: { name: role } } });
    if (path.includes('/rest/')) return route.fulfill({ json: [] });
    return route.fulfill({ json: { user } });
  });
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/src/')) return route.continue();
    if (path.endsWith('/validate-hr-role')) return route.fulfill({ json: { success: true, authorized: true, role, allowedRoles: ['HR Staff', 'HR Manager', 'Owner'] } });
    if (path.endsWith('/password-change-required')) return route.fulfill({ json: { needsPasswordChange: false } });
    if (path.endsWith('/employees/analytics')) return route.fulfill({ json: { success: true, data: analytics } });
    if (path.endsWith('/employees/compliance/overview')) return route.fulfill({ json: { success: true, data: { total: 0, compliant: 0, pending: 0, at_risk: 0, failed: 0, urgent_alerts: 0, expired_total: 0 } } });
    if (path.endsWith('/employees/compliance/alerts')) return route.fulfill({ json: { success: true, data: { alerts: [], unresolved_count: 0, escalated_count: 0 } } });
    if (path.includes('/applicants/review')) return route.fulfill({ json: { success: true, data: { data: [], count: 0 } } });
    if (path.endsWith('/worker/dashboard')) return route.fulfill({ json: { success: true, data: {
      profile: { id: user.id, first_name: 'Wendy', middle_name: null, last_name: 'Worker', email: user.email },
      employee: { id: 'employee-1', profile_id: user.id, employee_no: 'EMP-DEMO', employment_status: 'Regular', status: 'Active', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
      personal_information: null, government_identifiers: null, educational_background: [], employment_history: [], deployment: null, requirements: [], notifications: [],
    } } });
    return route.fulfill({ json: { success: true, data: {} } });
  });

  const loginAs = async (nextRole, fullName, email) => {
    role = nextRole;
    user = {
      id: `00000000-0000-4000-8000-${String(['Owner', 'HR Manager', 'HR Staff', 'Employee'].indexOf(role) + 1).padStart(12, '0')}`,
      aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: { full_name: fullName }, created_at: '2026-01-01T00:00:00Z',
    };
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.fixture`;
    await page.goto(appUrl);
    await page.evaluate(({ user, token }) => {
      localStorage.clear();
      localStorage.setItem('sb-uglqkrgqtjmkrmqvzfez-auth-token', JSON.stringify({ access_token: token, refresh_token: 'fixture-only', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }));
    }, { user, token });
    await page.reload();
    await page.getByRole('heading', { name: new RegExp(`Welcome back, ${fullName.split(' ')[0]}`) }).waitFor();
  };

  const verifyMenu = async (expectedName, expectedEmail) => {
    await page.getByRole('button', { name: 'Profile menu' }).click();
    const menu = page.getByRole('menu', { name: 'Profile' });
    await menu.waitFor();
    const box = await menu.boundingBox();
    check(box && Math.round(box.width) === 260, `Profile menu width is ${Math.round(box?.width || 0)}px instead of 260px`);
    check(box && Math.round(box.height) === 160, `Profile menu height is ${Math.round(box?.height || 0)}px instead of 160px`);
    check(await menu.getByText(expectedName, { exact: true }).count() === 1, `Profile name is missing for ${role}`);
    check(await menu.getByText(expectedEmail, { exact: true }).count() === 1, `Profile email is missing for ${role}`);
    for (const [asset, width, height] of [['profile-menu-avatar.png', 40, 40], ['profile-menu-account.svg', 18, 18], ['profile-menu-logout.svg', 18, 18]]) {
      const image = menu.locator(`img[src$="/${asset}"]`);
      check(await image.count() === 1, `${asset} is missing for ${role}`);
      const imageBox = await image.boundingBox();
      check(imageBox && Math.round(imageBox.width) === width && Math.round(imageBox.height) === height, `${asset} has incorrect geometry for ${role}`);
    }
    check(await menu.getByRole('menuitem', { name: 'Account' }).count() === 1, `Account action is missing for ${role}`);
    check(await menu.getByRole('menuitem', { name: 'Log out' }).count() === 1, `Log out action is missing for ${role}`);
    await menu.getByRole('menuitem', { name: 'Account' }).click();
    await page.getByRole('heading', { name: 'My Account', exact: true }).waitFor();
  };

  await page.setViewportSize({ width: 1440, height: 1024 });
  for (const [nextRole, fullName, email] of [
    ['Owner', 'Olivia Owner', 'olivia.owner@example.test'],
    ['HR Manager', 'Carlo Ramirez', 'carlo.ramirez@example.test'],
    ['HR Staff', 'Maria Santos', 'maria.santos@example.test'],
    ['Employee', 'Wendy Worker', 'wendy.worker@example.test'],
  ]) {
    await loginAs(nextRole, fullName, email);
    await verifyMenu(fullName, email);
  }

  await page.screenshot({ path: '.playwright-cli/profile-menu-worker-account.png', fullPage: true });
}
