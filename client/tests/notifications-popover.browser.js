// Run with Vite on port 5174: playwright-cli -s=notifications-check run-code --filename=client/tests/notifications-popover.browser.js
// Synthetic sessions and API responses only; no live authentication or database writes.
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const appUrl = 'http://127.0.0.1:5174/';
  let role = 'Owner';
  let user = null;
  const markAllCalls = [];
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
    if (path === '/api/notifications/read-all' && route.request().method() === 'PATCH') {
      markAllCalls.push(role);
      return route.fulfill({ json: { success: true, data: { updated: 2 } } });
    }
    if (path === '/api/notifications') return route.fulfill({ json: { success: true, data: { count: 2, unread_count: 2, data: [
      { id: `${role}-notice-1`, title: 'Application approved', message: 'APP-2026-1 was approved.', type: 'Approval', is_read: false, created_at: '2026-11-26T09:14:00+08:00' },
      { id: `${role}-notice-2`, title: 'Contract expiring', message: 'A contract ends in 12 days.', type: 'Expiration', is_read: false, created_at: '2026-11-25T18:40:00+08:00' },
    ] } } });
    if (path.endsWith('/worker/dashboard')) return route.fulfill({ json: { success: true, data: {
      profile: { id: user.id, first_name: 'Wendy', middle_name: null, last_name: 'Worker', email: user.email },
      employee: { id: 'employee-1', profile_id: user.id, employee_no: 'EMP-DEMO', employment_status: 'Regular', status: 'Active', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' },
      personal_information: null, government_identifiers: null, educational_background: [], employment_history: [], deployment: null, requirements: [],
      notifications: [
        { id: 'worker-notice-1', sender_id: null, receiver_id: user.id, title: 'Document approved', message: 'Your Resume / Bio Data was approved.', type: 'Approval', is_read: false, created_at: '2026-11-26T09:14:00+08:00' },
        { id: 'worker-notice-2', sender_id: null, receiver_id: user.id, title: 'Contract update', message: 'Your contract renewal is being processed.', type: 'Reminder', is_read: false, created_at: '2026-11-25T18:40:00+08:00' },
      ],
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

  const verifyNotifications = async () => {
    const trigger = page.getByRole('button', { name: /^View notifications/ });
    const lastLink = await page.getByRole('navigation').getByRole('button').last().boundingBox();
    const triggerBox = await trigger.boundingBox();
    check(lastLink && triggerBox && triggerBox.y === lastLink.y + lastLink.height + 4, `${role} bell should follow the last page link`);
    await trigger.click();
    const popover = page.getByRole('dialog', { name: 'Your Notifications' });
    await popover.waitFor();
    await popover.getByRole('tab', { name: /^Documents\s*1$/ }).waitFor();
    const box = await popover.boundingBox();
    check(box && Math.round(box.width) === 420, `${role} popover width is ${Math.round(box?.width || 0)}px instead of 420px`);
    check(box && Math.round(box.height) <= 480, `${role} popover exceeds the 480px maximum height`);
    check(box && triggerBox && Math.abs(box.y - (triggerBox.y + triggerBox.height + 8)) <= 1, `${role} popover is not 8px below the bell`);
    check(box && box.x === 8, `${role} sidebar popover should respect the left viewport margin`);
    check(await popover.getByRole('tab', { name: /^All/ }).count() === 1, `${role} All filter is missing`);
    check(await popover.getByRole('tab', { name: /^Compliance/ }).count() === 1, `${role} Compliance filter is missing`);
    check(await popover.getByRole('tab', { name: /^Documents/ }).count() === 1, `${role} Documents filter is missing`);
    check(await popover.getByRole('tab', { name: /^Dispatch/ }).count() === 1, `${role} Dispatch filter is missing`);
    check(await popover.getByRole('button', { name: 'Mark all as read' }).count() === 1, `${role} mark-all action is missing`);
    const avatar = popover.locator('img[src*="/images/owner-notifications/avatar-"]').first();
    check(await avatar.count() === 1, `${role} notification avatar is missing`);
    const avatarBox = await avatar.boundingBox();
    check(avatarBox && Math.round(avatarBox.width) === 40 && Math.round(avatarBox.height) === 40, `${role} avatar geometry is incorrect`);
    check(await popover.getByRole('tab', { name: /^Documents\s*1$/ }).count() === 1, `${role} Approval notification is not categorized as Documents`);
    check(await popover.getByRole('tab', { name: /^Compliance\s*1$/ }).count() === 1, `${role} Expiration/Reminder notification is not categorized as Compliance`);
    check(await popover.getByText('Maria Santos approved your Resume / Bio Data').count() === 0, `${role} still shows hardcoded sample notifications`);
    if (role !== 'Employee') {
      await popover.getByRole('button', { name: 'Mark all as read' }).click();
      await page.waitForTimeout(200);
      check(markAllCalls.includes(role), `${role} mark-all did not call PATCH /api/notifications/read-all`);
    }
    check(await page.locator('.owner-notifications__backdrop').count() === 0, `${role} still renders a full-screen notification backdrop`);
    await page.keyboard.press('Escape');
    await popover.waitFor({ state: 'hidden' });
    check(await trigger.evaluate(element => document.activeElement === element), `${role} bell focus was not restored`);

    await page.setViewportSize({ width: 667, height: 375 });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await trigger.click();
    await page.waitForFunction(() => {
      const dialog = document.getElementById('owner-notifications-modal');
      return dialog && dialog.getBoundingClientRect().bottom <= window.innerHeight - 8 && dialog.querySelector('ul')?.clientHeight > 0;
    });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1440, height: 1024 });
  };

  await page.setViewportSize({ width: 1440, height: 1024 });
  for (const [nextRole, fullName, email] of [
    ['Owner', 'Olivia Owner', 'olivia.owner@example.test'],
    ['HR Manager', 'Carlo Ramirez', 'carlo.ramirez@example.test'],
    ['HR Staff', 'Maria Santos', 'maria.santos@example.test'],
    ['Employee', 'Wendy Worker', 'wendy.worker@example.test'],
  ]) {
    await loginAs(nextRole, fullName, email);
    await verifyNotifications();
  }

  await page.getByRole('button', { name: /^View notifications/ }).click();
  await page.screenshot({ path: '.playwright-cli/notifications-worker.png', fullPage: true });
}
