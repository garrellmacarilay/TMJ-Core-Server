// Run with Vite on port 5180: playwright-cli -s=staff-applicants-check run-code --filename=client/tests/staff-applicants.browser.js
// Synthetic session and API responses only; no live authentication, applicant decisions, or database writes.
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const errors = [];
  const decisions = [];
  let queueFails = false;
  let demoDetailRequests = 0;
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
  const documentSpecs = [
    ['resume', 'Identity', 'Resume', 'resume.pdf', 'application/pdf', 1258291],
    ['photo', 'Identity', '2x2 ID Photo', '2x2_id.jpg', 'image/jpeg', 245760],
    ['valid-id', 'Identity', 'Valid ID', 'valid_id.jpg', 'image/jpeg', 327680],
    ['contact-sheet', 'Identity', 'Contact Sheet', 'contact_sheet.pdf', 'application/pdf', 532480],
    ['diploma', 'Education', 'College Diploma', 'diploma.pdf', 'application/pdf', 786432],
    ['tor', 'Education', 'Transcript of Records', 'tor.pdf', 'application/pdf', 901120],
    ['tesda', 'Education', 'TESDA Certificate', 'tesda_cert.pdf', 'application/pdf', 614400],
    ['sss', 'Government', 'SSS E-1 Form', 'sss_e1.pdf', 'application/pdf', 430080],
    ['philhealth', 'Government', 'PhilHealth MDR', 'philhealth_mdr.pdf', 'application/pdf', 460800],
    ['pagibig', 'Government', 'Pag-IBIG MDF', 'pagibig_mdf.pdf', 'application/pdf', 471040],
    ['tin', 'Government', 'TIN ID', 'tin.jpg', 'image/jpeg', 204800],
    ['nbi', 'Clearance', 'NBI Clearance', 'nbi_clearance.pdf', 'application/pdf', 573440],
    ['police', 'Clearance', 'Police Clearance', 'police_clearance.pdf', 'application/pdf', 552960],
    ['barangay', 'Clearance', 'Barangay Clearance', 'barangay.pdf', 'application/pdf', 389120],
    ['cedula', 'Clearance', 'Cedula', 'cedula.jpg', 'image/jpeg', 194560],
    ['medical', 'Identity', 'Medical Certificate', 'medical_cert.pdf', 'application/pdf', 491520],
    ['drug-test', 'Identity', 'Drug Test', 'drug_test.pdf', 'application/pdf', 440320],
    ['birth', 'Identity', 'Birth Certificate', 'birth_cert.pdf', 'application/pdf', 675840],
  ];
  const documents = documentSpecs.map(([id, category, documentName, filename, fileType, fileSize]) => ({
    id: `document-${id}`, applicant_id: 'application-1', requirement_id: null, file_asset_id: `asset-${id}`,
    category, document_name: documentName, original_filename: filename, file_type: fileType, file_size: fileSize,
    uploaded_at: '2026-06-03T08:00:00Z', preview_url: 'data:application/pdf;base64,JVBERi0xLjQKJcTl8uXrCg==',
  }));
  const detail = {
    ...applications[0], profile_id: applications[0].profile.id,
    profile: { ...applications[0].profile, email: 'michael.torres@example.test' },
    personal_information: {
      birth_date: '2000-01-01', birth_place: 'Meycauayan, Bulacan', gender: 'Male', civil_status: 'Single',
      citizenship: 'Filipino', religion: 'Roman Catholic', height: 170, weight: 65,
      address: '057 Bagbaguin, Meycauayan, Bulacan', contact_number: '0917 123 4567',
      father_name: 'Ramon Torres', father_occupation: 'Farmer', mother_name: 'Elena Torres', mother_occupation: 'Homemaker',
      spouse_name: null, number_of_children: 0, language: 'Filipino, English', emergency_contact: 'Elena Torres',
      emergency_contact_address: '057 Bagbaguin, Meycauayan', emergency_contact_number: '0918 765 4321', emergency_contact_relationship: 'Mother',
    },
    legal_information: { sss_number: '34-1234567-8', philhealth_number: '12-345678901-2', pagibig_number: '1234-5678-9012', tin_number: '123-456-789-000' },
    educational_background: [{ id: 'education-1', level: 'College', school: 'Bulacan State University', course: 'BS Information Technology', from_year: 2018, to_year: 2022, graduated: true }],
    employment_history: [], documents,
    stage_history: [{ stage: 'Applied', started_at: '2026-07-10T00:00:00Z', completed_at: null, remarks: 'Application submitted.' }],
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
    if (path === '/api/applicants/review/demo-michael-torres') {
      demoDetailRequests += 1;
      return route.fulfill({ status: 500, json: { success: false, error: 'Demo records must not call the API.' } });
    }
    if (path === '/api/applicants/review') return queueFails
      ? route.fulfill({ status: 503, json: { success: false, error: 'Applicant service unavailable.' } })
      : route.fulfill({ json: { success: true, data: { data: applications, count: applications.length } } });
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
  await page.getByRole('heading', { name: 'Documents Uploaded', exact: true }).waitFor();
  check(await page.getByRole('heading', { name: 'Michael Torres', exact: true }).count() === 1, 'Applicant review heading is missing');
  check(await page.getByRole('heading', { name: 'Profile Details', exact: true }).count() === 1, 'Profile Details card is missing');
  check(await page.getByText('michael.torres@example.test', { exact: true }).count() === 1, 'Synthetic demo applicant profile is not populated');
  check(await page.getByText('Bulacan State University', { exact: true }).count() === 1, 'Synthetic demo applicant education is not populated');
  check(Math.round((await page.locator('button[aria-label="Back to applications"]').boundingBox()).width) === 44, 'Review back button does not match the 44px Figma geometry');
  check(Math.round((await page.getByRole('heading', { name: 'Documents Uploaded', exact: true }).locator('xpath=ancestor::section').boundingBox()).width) === 1120, 'Documents card does not match the Figma content width');
  await page.screenshot({ path: '.playwright-cli/staff-applicant-review-desktop.png', fullPage: true });

  await page.getByRole('button', { name: 'View All Documents' }).click();
  const documentsDialog = page.getByRole('dialog', { name: 'Uploaded Documents' });
  await documentsDialog.waitFor();
  await page.waitForTimeout(350);
  const documentsBox = await documentsDialog.boundingBox();
  check(documentsBox && Math.round(documentsBox.width) === 640, 'Uploaded Documents dialog does not match the 640px Figma width');
  check(await documentsDialog.getByRole('heading', { name: 'Personal Information', exact: true }).count() === 1, 'Personal document group is missing');
  check(await documentsDialog.getByRole('heading', { name: 'Educational Requirements', exact: true }).count() === 1, 'Education document group is missing');
  check(await documentsDialog.getByRole('heading', { name: 'Government Requirements', exact: true }).count() === 1, 'Government document group is missing');
  check(await documentsDialog.getByRole('heading', { name: 'Legal Requirements', exact: true }).count() === 1, 'Legal document group is missing');
  check(await documentsDialog.getByRole('heading', { name: 'Other Requirements', exact: true }).count() === 1, 'Other document group is missing');
  check(await documentsDialog.getByRole('button', { name: 'View', exact: true }).count() === documents.length, 'Uploaded Documents does not list every demo file');
  check(Math.round((await documentsDialog.locator('img[src$="/document.svg"]').first().boundingBox()).width) === 18, 'Document row icon does not match the Figma slot');
  await page.screenshot({ path: '.playwright-cli/staff-applicant-documents.png', fullPage: true });

  await documentsDialog.getByRole('button', { name: 'View', exact: true }).first().click();
  const previewDialog = page.getByRole('dialog', { name: 'Personal Information Document' });
  await previewDialog.waitFor();
  await page.waitForTimeout(350);
  const previewBox = await previewDialog.boundingBox();
  check(previewBox && Math.round(previewBox.width) === 560, 'Document preview does not match the 560px Figma width');
  check(await previewDialog.getByText('Preview not available — use Download to view the full file', { exact: true }).count() === 1, 'PDF fallback preview is missing');
  check(await previewDialog.getByRole('link', { name: 'Download', exact: true }).count() === 1, 'Signed document URL is not exposed through Download');
  check(Math.round((await previewDialog.locator('img[src$="/preview-document.svg"]').boundingBox()).width) === 48, 'Preview document icon does not match the 48px Figma slot');
  await page.screenshot({ path: '.playwright-cli/staff-applicant-preview.png', fullPage: true });
  await previewDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await documentsDialog.waitFor();

  await documentsDialog.getByRole('button', { name: 'Reject', exact: true }).first().click();
  const rejectDocumentDialog = page.getByRole('dialog', { name: 'Reject Document' });
  const documentReason = rejectDocumentDialog.getByRole('textbox', { name: 'Reason for rejection' });
  await documentReason.waitFor();
  const rejectDocumentBox = await rejectDocumentDialog.boundingBox();
  check(rejectDocumentBox && Math.round(rejectDocumentBox.width) === 460, 'Reject Document dialog does not match the 460px Figma width');
  await rejectDocumentDialog.getByRole('button', { name: 'Reject Document', exact: true }).click();
  await rejectDocumentDialog.getByText('A reason is required when rejecting a document.', { exact: true }).waitFor();
  await documentReason.fill('The scan is blurry. Please upload a clearer copy.');
  await rejectDocumentDialog.getByRole('button', { name: 'Reject Document', exact: true }).click();
  await rejectDocumentDialog.getByText('Document-level rejection is not connected to an approved server workflow. No changes were saved.', { exact: true }).waitFor();
  check(decisions.length === 1, 'Document rejection incorrectly submitted a whole-application decision');
  await page.screenshot({ path: '.playwright-cli/staff-applicant-document-reject.png', fullPage: true });
  await rejectDocumentDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await documentsDialog.getByRole('button', { name: 'Close uploaded documents' }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Applicant review overflows the mobile viewport');
  await page.screenshot({ path: '.playwright-cli/staff-applicant-review-mobile.png', fullPage: true });
  await page.locator('button[aria-label="Back to applications"]').click();

  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.waitForTimeout(250);
  await page.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const images = await page.locator('img').evaluateAll(images => images.map(image => ({ src: image.getAttribute('src'), width: image.getBoundingClientRect().width, height: image.getBoundingClientRect().height, loaded: image.naturalWidth > 0 })));
  const invalidImages = images.filter(image => !image.loaded || image.width <= 0 || image.height <= 0 || image.src.includes('figma.com'));
  check(invalidImages.length === 0, `An Applicants asset is missing, empty, or remote: ${JSON.stringify(invalidImages)}`);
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

  queueFails = true;
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.reload();
  await page.getByRole('heading', { name: 'Welcome back, Maria' }).waitFor();
  await page.getByRole('button', { name: 'Applications', exact: true }).click();
  await page.getByText('Live applications are unavailable. Showing demo data for Michael Torres; approval and rejection are disabled.', { exact: true }).waitFor({ timeout: 20000 });
  check(await page.getByText('Demo data', { exact: true }).count() === 1, 'Synthetic applicant is not labeled as demo data');
  check(await page.getByLabel('1 demo pending application').count() === 1, 'Synthetic pending badge is missing');
  check(await page.getByRole('button', { name: 'Approve Michael Torres' }).isDisabled(), 'Synthetic applicant can be approved');
  check(await page.getByRole('button', { name: 'Reject Michael Torres' }).isDisabled(), 'Synthetic applicant can be rejected');
  await page.screenshot({ path: '.playwright-cli/staff-applicants-fallback-queue.png', fullPage: true });
  await page.getByRole('button', { name: 'Review Michael Torres' }).click();
  await page.getByText('Demo data: Michael Torres is shown because live applications are unavailable. Review actions are disabled.', { exact: true }).waitFor();
  check(await page.getByText('michael.torres@example.test', { exact: true }).count() === 1, 'Synthetic fallback review details are missing');
  check(await page.getByText('Demo applicant — decisions are disabled.', { exact: true }).count() === 1, 'Synthetic review decision boundary is missing');
  check(demoDetailRequests === 0, 'Synthetic fallback attempted to fetch a live applicant detail');
  check(decisions.length === 1, 'Synthetic fallback submitted an application decision');
  await page.screenshot({ path: '.playwright-cli/staff-applicants-fallback.png', fullPage: true });
  check(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
  console.log(JSON.stringify({ passed: ['server role gate', 'Figma applicant queue', 'synthetic demo applicant', 'Figma applicant review', 'uploaded documents dialog', 'document preview', 'document rejection boundary', 'live-queue failure fallback', 'synthetic mutation boundary', 'local assets', 'approve dialog geometry', 'reject reason validation', 'mobile containment', 'no runtime errors'], images: images.length, demoDocuments: documents.length }));
}
