async page => {
  const check = (condition, message) => {
    if (!condition) throw new Error(message)
  }
  const errors = []
  let submittedPayload = null
  let uploadCount = 0
  let portalApplicantId = null
  let portalApplication = null
  const replaceCalls = []
  const portalDocument = (document_name, review_status = 'Submitted', rejection_reason = null) => ({
    id: `portal-${document_name}`, document_name, original_filename: `${document_name}.pdf`,
    uploaded_at: '2026-11-30T08:00:00Z', review_status, rejection_reason, reviewed_at: null,
  })
  let myDocuments = ['Resume', 'Diploma', 'SSS E-1 Form', 'NBI Clearance', 'Medical Certificate'].map(name => portalDocument(name))
  const user = {
    id: 'applicant-fixture',
    email: 'appli@tmj-demo.com',
    app_metadata: { role: 'Applicant' },
    user_metadata: {},
    aud: 'authenticated',
    role: 'authenticated',
  }

  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.route('https://*.supabase.co/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.includes('/profiles')) {
      return route.fulfill({ json: { role_id: 'applicant-role', roles: { name: 'Applicant' } } })
    }
    if (path.includes('/rest/')) return route.fulfill({ json: [] })
    return route.fulfill({ json: { user } })
  })

  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (!path.startsWith('/api/')) return route.continue()
    if (path.endsWith('/password-change-required')) {
      return route.fulfill({ json: { needsPasswordChange: false } })
    }
    if (path === '/api/applicants/me/documents') {
      return route.fulfill({ json: { success: true, data: myDocuments } })
    }
    if (path === '/api/applicants/me') {
      return route.fulfill({
        json: {
          success: true,
          data: {
            id: user.id,
            first_name: 'Demo',
            middle_name: null,
            last_name: 'Applicant',
            email: user.email,
            applicant_id: portalApplicantId,
            application: portalApplication,
          },
        },
      })
    }
    const replaceMatch = path.match(/^\/api\/applicants\/me\/documents\/([^/]+)\/replace$/)
    if (replaceMatch && route.request().method() === 'POST') {
      replaceCalls.push({ id: decodeURIComponent(replaceMatch[1]), ...route.request().postDataJSON() })
      myDocuments = myDocuments.map(document => document.id === decodeURIComponent(replaceMatch[1])
        ? { ...portalDocument(document.document_name), id: 'portal-replacement' }
        : document)
      return route.fulfill({ status: 201, json: { success: true, data: { id: 'portal-replacement', version_number: 2, review_status: 'Submitted' } } })
    }
    if (path === '/api/applicants/upload') {
      uploadCount += 1
      return route.fulfill({
        status: 201,
        json: { success: true, data: { fileAssetId: `asset-fixture-${uploadCount}`, signedUrl: 'https://example.test/document' } },
      })
    }
    if (path === '/api/applicants/submit-application') {
      submittedPayload = route.request().postDataJSON()
      return route.fulfill({
        json: {
          success: true,
          data: {
            success: true,
            message: 'Application submitted successfully.',
            applicant_id: 'application-fixture',
            application_no: 'APP-20261117-DEMO01',
            status: 'Pending',
            submitted_at: '2026-11-17T03:00:00.000Z',
          },
        },
      })
    }
    return route.fulfill({ status: 404, json: { success: false, error: `Unhandled fixture route: ${path}` } })
  })

  await page.addInitScript(({ user }) => {
    if (!location.protocol.startsWith('http')) return
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.fixture`
    localStorage.setItem('sb-uglqkrgqtjmkrmqvzfez-auth-token', JSON.stringify({
      access_token: token,
      refresh_token: 'fixture-only',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user,
    }))
  }, { user })

  await page.setViewportSize({ width: 1440, height: 1026 })
  await page.goto('http://127.0.0.1:5181/')
  await page.getByRole('heading', { name: 'Step 1: Your Information' }).waitFor()

  check(await page.getByLabel('Full Name').inputValue() === 'Demo Applicant', 'Applicant profile name did not load')
  check(await page.getByLabel('Email Address').inputValue() === user.email, 'Applicant email did not load')
  check(Math.round((await page.locator('.applicant-portal__content').boundingBox()).width) === 1152, 'Desktop content does not match the 1152px Figma width')
  check(Math.round((await page.locator('.applicant-stepper__circle').first().boundingBox()).width) === 32, 'Stepper circle does not match the 32px Figma size')
  check(Math.round((await page.getByRole('button', { name: 'Next' }).boundingBox()).height) === 62, 'Next button does not match the 62px Figma height')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-1.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileStepper = page.locator('.applicant-mobile-stepper')
  const mobileCard = page.locator('.applicant-form-card').first()
  const mobileInput = page.getByLabel('Full Name')
  check(await mobileStepper.isVisible(), 'Figma mobile progress stepper is missing')
  check(await mobileStepper.getByText('Step 1 of 3', { exact: true }).isVisible(), 'Mobile step count is missing')
  check(await mobileStepper.getByText('Your Information', { exact: true }).isVisible(), 'Mobile step label is missing')
  check(Math.round((await page.locator('.applicant-portal__content').boundingBox()).width) === 350, 'Mobile content does not match the 20px Figma gutters')
  check(Math.round((await mobileStepper.boundingBox()).height) === 40, 'Mobile stepper does not match the 40px Figma height')
  check(Math.round((await page.locator('.applicant-mobile-stepper__track').boundingBox()).height) === 6, 'Mobile progress track does not match the 6px Figma height')
  check(await page.getByRole('heading', { name: 'Step 1: Your Information' }).evaluate(element => getComputedStyle(element).fontSize) === '20px', 'Mobile Step 1 heading does not match the 20px Figma type')
  check(await page.getByRole('heading', { name: 'Complete Your Profile' }).evaluate(element => getComputedStyle(element).fontSize) === '24px', 'Mobile profile heading does not match the 24px Figma type')
  check(Math.round((await mobileCard.boundingBox()).width) === 350, 'Mobile form card does not match the 350px Figma width')
  check(Math.round((await mobileInput.boundingBox()).width) === 308, 'Mobile input does not match the bordered card inner width')
  check(Math.round((await mobileInput.boundingBox()).height) === 48, 'Mobile input does not match the 48px Figma height')
  check(Math.round((await page.getByRole('button', { name: 'Next' }).boundingBox()).width) === 350, 'Mobile Next action does not match the Figma content width')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Step 1 overflows the mobile viewport')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-1-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1026 })

  await page.getByLabel('Date of Birth', { exact: true }).fill('1999-01-02')
  await page.getByLabel('Contact Number', { exact: true }).first().fill('09171234567')
  await page.getByLabel('Civil Status').selectOption('Single')
  await page.getByLabel('Place of Birth', { exact: true }).fill('Meycauayan, Bulacan')
  await page.getByLabel('Gender').selectOption('Male')
  await page.getByLabel('Blood Type').fill('O+')
  await page.getByLabel('Home Address', { exact: true }).first().fill('57 Bagbaguin, Meycauayan, Bulacan')
  await page.getByLabel("Father's Name").fill('Ramon Applicant')
  await page.getByLabel("Mother's Name").fill('Elena Applicant')
  await page.getByLabel('College', { exact: true }).fill('Bulacan State University')
  await page.getByLabel('Course / Degree').fill('BS Information Technology')
  await page.getByLabel('High School', { exact: true }).fill('Meycauayan National High School')
  await page.getByLabel('High School Year Graduated').fill('2017')
  await page.getByLabel('Other Trainings / Certifications').fill('TESDA Housekeeping NC II')
  await page.getByLabel('Contact Person').fill('Elena Applicant')
  await page.getByLabel('Contact Number', { exact: true }).last().fill('09181234567')
  await page.getByLabel('Relationship').fill('Mother')
  await page.getByLabel('Home Address', { exact: true }).last().fill('57 Bagbaguin, Meycauayan, Bulacan')
  await page.getByLabel('SSS Number').fill('3412345678')
  await page.getByRole('button', { name: 'Add employment' }).click()
  await page.getByLabel('Company Name').fill('Example Manufacturing')
  await page.getByLabel('Start Date').fill('2024-01-01')
  await page.getByLabel('End Date').fill('2025-12-31')
  await page.getByLabel('Reason for Leaving').fill('Contract completed')
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('heading', { name: 'Step 2: Upload Documents' }).waitFor()
  check(await page.getByRole('heading', { name: 'Upload Required Documents' }).isVisible(), 'Required documents heading is missing')
  check(await page.getByRole('heading', { name: 'Personal Information' }).isVisible(), 'Personal Information group is missing')
  check(await page.getByRole('heading', { name: 'Other Requirements' }).isVisible(), 'Other Requirements group is missing')
  check(Math.round((await page.locator('.applicant-requirement-card').first().boundingBox()).width) === 1152, 'Requirement card does not match the 1152px Figma width')
  check(Math.round((await page.getByRole('button', { name: 'Upload Resume' }).boundingBox()).width) === 120, 'Upload button does not match the 120px Figma width')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-2.png', fullPage: true })

  await page.getByRole('button', { name: 'Upload Resume' }).click()
  const uploadDialog = page.getByRole('dialog', { name: 'Upload Required Document' })
  await uploadDialog.waitFor()
  await page.waitForTimeout(850)
  check(Math.round((await uploadDialog.boundingBox()).width) === 560, 'Upload modal does not match the 560px Figma width')
  await page.screenshot({ path: '.playwright-cli/applicant-upload-modal-empty.png' })
  await uploadDialog.locator('#applicant-upload-file').setInputFiles({
    name: 'birth-certificate.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 fixture'),
  })
  await page.screenshot({ path: '.playwright-cli/applicant-upload-modal-selected.png' })
  await uploadDialog.getByRole('button', { name: 'Upload', exact: true }).click()
  await page.getByText('Uploaded', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Upload Resume' }).click()
  await uploadDialog.getByText('One document already uploaded').waitFor()
  await page.waitForTimeout(850)
  check(await uploadDialog.getByRole('button', { name: 'Upload', exact: true }).isDisabled(), 'Single-upload modal must disable Upload')
  check(await uploadDialog.locator('#applicant-upload-file').count() === 0, 'Single-upload modal must disable file browsing')
  check(await uploadDialog.getByRole('button', { name: /^Remove / }).count() === 0, 'Uploaded files must not expose state-only removal')
  await page.screenshot({ path: '.playwright-cli/applicant-upload-modal-single.png' })
  await uploadDialog.getByRole('button', { name: 'Close upload dialog' }).click()
  check(await page.getByRole('button', { name: 'Next' }).isDisabled(), 'Next must remain disabled until every required document is uploaded')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileUploadStepper = page.locator('.applicant-mobile-stepper')
  const mobileRequirementCard = page.locator('.applicant-requirement-card').first()
  const mobileResumeRow = mobileRequirementCard.locator('li').first()
  check(await mobileUploadStepper.getByText('Step 2 of 3', { exact: true }).isVisible(), 'Mobile Step 2 count is missing')
  check(await mobileUploadStepper.getByText('Upload Documents', { exact: true }).isVisible(), 'Mobile Step 2 label is missing')
  check(Math.round((await page.locator('.applicant-portal__content').boundingBox()).width) === 350, 'Mobile Step 2 content does not match the 20px Figma gutters')
  check(Math.round((await page.locator('.applicant-mobile-stepper__fill').boundingBox()).width) === 233, 'Mobile Step 2 progress does not fill two thirds of the track')
  check(await page.getByRole('heading', { name: 'Step 2: Upload Documents' }).evaluate(element => getComputedStyle(element).fontSize) === '20px', 'Mobile Step 2 heading does not match the 20px Figma type')
  check(await page.getByRole('heading', { name: 'Upload Required Documents' }).evaluate(element => getComputedStyle(element).fontSize) === '24px', 'Mobile requirement heading does not match the 24px Figma type')
  check(Math.round((await mobileRequirementCard.boundingBox()).width) === 350, 'Mobile requirement card does not match the 350px Figma width')
  check(await mobileRequirementCard.evaluate(element => getComputedStyle(element).padding) === '20px 18px 8px', 'Mobile requirement card does not match the Figma insets')
  check(await mobileResumeRow.getByText('Uploaded', { exact: true }).isVisible(), 'Uploaded status is missing from the mobile Resume row')
  check(Math.round((await mobileResumeRow.getByRole('button', { name: 'Upload Resume' }).boundingBox()).width) === 120, 'Mobile upload action does not match the 120px Figma width')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Step 2 overflows the mobile viewport')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-2-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1026 })

  for (const requirementName of [
    '2x2 ID Picture',
    'Valid Government IDs',
    'Diploma',
    'SSS E-1 Form',
    'PhilHealth MDR',
    'Pag-IBIG MDF',
    'NBI Clearance',
    'Police Clearance',
    'Barangay Clearance',
    'Cedula',
    'Medical Certificate',
    'Drug Test Result',
    'Birth Certificate (PSA)',
  ]) {
    await page.getByRole('button', { name: `Upload ${requirementName}` }).click()
    await uploadDialog.locator('#applicant-upload-file').setInputFiles({
      name: `${requirementName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 fixture'),
    })
    await uploadDialog.getByRole('button', { name: 'Upload', exact: true }).click()
    await uploadDialog.waitFor({ state: 'hidden' })
  }

  check(await page.getByRole('button', { name: 'Next' }).isEnabled(), 'Next must enable after every required document is uploaded')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileUploadActions = page.locator('.applicant-upload-step__actions')
  check(Math.round((await mobileUploadActions.boundingBox()).width) === 350, 'Mobile Step 2 actions do not match the Figma content width')
  check(Math.round((await mobileUploadActions.getByRole('button', { name: 'Back' }).boundingBox()).height) === 62, 'Mobile Back action does not match the 62px Figma height')
  check(Math.round((await mobileUploadActions.getByRole('button', { name: 'Next' }).boundingBox()).height) === 62, 'Mobile Next action does not match the 62px Figma height')
  await page.setViewportSize({ width: 1440, height: 1026 })
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('heading', { name: 'Review Your Application' }).waitFor()
  check(await page.getByRole('heading', { name: 'Documents Uploaded' }).isVisible(), 'Documents Uploaded card is missing')
  check(await page.getByRole('heading', { name: 'Profile Details' }).isVisible(), 'Profile Details card is missing')
  check(await page.getByRole('button', { name: 'Edit uploaded documents' }).isVisible(), 'Document Edit action is missing')
  check(await page.getByRole('button', { name: 'Edit profile details' }).isVisible(), 'Profile Edit action is missing')
  check(await page.locator('.applicant-review-detail-grid--desktop').getByText('Bulacan State University', { exact: true }).isVisible(), 'College review value is missing')
  check(await page.locator('.applicant-review-detail-grid--desktop').getByText('BS Information Technology', { exact: true }).isVisible(), 'Course review value is missing')

  const reviewCard = page.locator('.applicant-review-card').first()
  const documentEditButton = page.getByRole('button', { name: 'Edit uploaded documents' })
  const submitApplicationButton = page.getByRole('button', { name: 'Submit Application' })
  const certificationCheckbox = page.getByRole('checkbox', { name: /I certify that all the information/ })
  check(Math.round((await reviewCard.boundingBox()).width) === 1152, 'Review card does not match the 1152px Figma width')
  check(Math.round((await documentEditButton.boundingBox()).width) === 90, 'Review Edit action does not match the 90px Figma width')
  check(Math.round((await documentEditButton.boundingBox()).height) === 36, 'Review Edit action does not match the 36px Figma height')
  check(await documentEditButton.evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(245, 74, 0)', 'Review Edit action does not use the Figma orange fill')
  check(await documentEditButton.evaluate(element => getComputedStyle(element).color) === 'rgb(255, 255, 255)', 'Review Edit action does not use the Figma white text')
  check(await page.getByRole('button', { name: 'Back' }).evaluate(element => getComputedStyle(element).fontSize) === '16px', 'Review Back action does not match the 16px Figma type')
  check(Math.round((await submitApplicationButton.boundingBox()).height) === 62, 'Submit action does not match the 62px Figma height')
  check(await submitApplicationButton.isDisabled(), 'Submit must remain disabled until the applicant certifies the application')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-3.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileReviewStepper = page.locator('.applicant-mobile-stepper')
  const mobileDocumentsCard = page.locator('.applicant-review-card').first()
  const mobileProfileCard = page.locator('.applicant-review-profile')
  const mobileCertification = page.locator('.applicant-review-certification')
  const mobileReviewActions = page.locator('.applicant-review-actions')
  const mobileSubmitButton = page.getByRole('button', { name: 'Submit', exact: true })
  check(await mobileReviewStepper.getByText('Step 3 of 3', { exact: true }).isVisible(), 'Mobile Step 3 count is missing')
  check(await mobileReviewStepper.getByText('Review & Submit', { exact: true }).isVisible(), 'Mobile Step 3 label is missing')
  check(Math.round((await page.locator('.applicant-mobile-stepper__fill').boundingBox()).width) === 350, 'Mobile Step 3 progress does not fill the track')
  check(Math.round((await page.locator('.applicant-portal__content').boundingBox()).width) === 350, 'Mobile Step 3 content does not match the 20px Figma gutters')
  check(await page.getByRole('heading', { name: 'Review Your Application' }).evaluate(element => getComputedStyle(element).fontSize) === '20px', 'Mobile Step 3 heading does not match the 20px Figma type')
  check(Math.round((await mobileDocumentsCard.boundingBox()).width) === 350, 'Mobile documents card does not match the 350px Figma width')
  check(await mobileDocumentsCard.evaluate(element => getComputedStyle(element).padding) === '24px 18px', 'Mobile review card does not match the Figma insets')
  check(Math.round((await page.getByRole('heading', { name: 'Documents Uploaded' }).boundingBox()).height) === 28, 'Mobile Documents Uploaded heading must remain on one line')
  check(await mobileDocumentsCard.locator('.applicant-review-document').first().evaluate(element => getComputedStyle(element).flexDirection) === 'column', 'Mobile document status row must stack vertically')
  check(await mobileProfileCard.locator('.applicant-review-detail-list').first().getByText('Email Address:', { exact: true }).isVisible(), 'Expanded mobile profile details are missing')
  check(await mobileCertification.evaluate(element => getComputedStyle(element).fontSize) === '13px', 'Mobile certification does not match the 13px Figma type')
  check(await mobileCertification.evaluate(element => getComputedStyle(element).padding) === '16px', 'Mobile certification does not match the Figma padding')
  check(Math.round((await mobileReviewActions.boundingBox()).width) === 350, 'Mobile Step 3 actions do not match the Figma content width')
  check(Math.round((await mobileReviewActions.getByRole('button', { name: 'Back' }).boundingBox()).height) === 62, 'Mobile review Back action does not match the 62px Figma height')
  check(Math.round((await mobileSubmitButton.boundingBox()).height) === 62, 'Mobile Submit action does not match the 62px Figma height')
  check(Math.round((await mobileReviewActions.getByRole('button', { name: 'Back' }).boundingBox()).width) === 170, 'Mobile review Back action must occupy half of the action row')
  check(Math.round((await mobileSubmitButton.boundingBox()).width) === 170, 'Mobile Submit action must occupy half of the action row')
  check(await mobileSubmitButton.isDisabled(), 'Mobile Submit must remain disabled until certification')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Step 3 overflows the mobile viewport')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-3-mobile.png', fullPage: true })

  await certificationCheckbox.check()
  check(await mobileSubmitButton.isEnabled(), 'Figma mobile Submit must enable after certification')
  check(Math.round((await certificationCheckbox.boundingBox()).width) === 18, 'Certified checkbox does not match the 18px Figma width')
  check(Math.round((await certificationCheckbox.boundingBox()).height) === 18, 'Certified checkbox does not match the 18px Figma height')
  check(await certificationCheckbox.evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(245, 74, 0)', 'Certified checkbox does not use the Figma orange fill')
  check(await certificationCheckbox.evaluate(element => getComputedStyle(element).backgroundImage.includes('certification-check.svg')), 'Certified checkbox does not use the Figma checkmark asset')
  check(await certificationCheckbox.evaluate(element => getComputedStyle(element).backgroundSize) === '12px 12px', 'Certified checkbox checkmark does not match the 12px Figma asset slot')
  check(await certificationCheckbox.evaluate(element => getComputedStyle(element).borderRadius) === '4px', 'Certified checkbox does not match the Figma radius')
  check(await mobileSubmitButton.evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(245, 74, 0)', 'Enabled mobile Submit does not use the Figma orange fill')
  check(await mobileSubmitButton.evaluate(element => getComputedStyle(element).color) === 'rgb(250, 250, 250)', 'Enabled mobile Submit does not use the Figma neutral-50 text')
  await page.screenshot({ path: '.playwright-cli/applicant-form-step-3-mobile-submit-enabled.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1026 })

  check(await submitApplicationButton.isEnabled(), 'Submit must enable after the applicant certifies the application')
  await submitApplicationButton.click()
  const successDialog = page.getByRole('dialog', { name: 'Application Submitted!' })
  await successDialog.waitFor()
  await page.waitForTimeout(850)
  const successIcon = successDialog.locator('img[src="/images/applicant-form-1986/submitted.svg"]')
  const doneButton = successDialog.getByRole('button', { name: 'Done' })
  check(await successDialog.getByText(/Thank you for applying\. Our HR team will review your documents/).isVisible(), 'Submission confirmation message is missing')
  check(Math.round((await successDialog.boundingBox()).width) === 560, 'Submission dialog does not match the 560px Figma width')
  check(Math.round((await successIcon.boundingBox()).width) === 80, 'Submission icon does not match the 80px Figma size')
  check(Math.round((await successIcon.boundingBox()).height) === 80, 'Submission icon does not match the 80px Figma size')
  check(Math.round((await doneButton.boundingBox()).height) === 56, 'Done action does not match the 56px Figma height')
  check(await doneButton.evaluate(element => document.activeElement === element), 'Done action must receive initial dialog focus')
  check(await successDialog.getByText('APP-20261117-DEMO01', { exact: true }).count() === 0, 'Figma confirmation must not expose the application number')
  check(submittedPayload?.profile?.first_name === 'Demo', 'Submission did not include the loaded profile')
  check(submittedPayload?.personal_information?.blood_type === 'O+', 'Submission omitted blood type')
  check(submittedPayload?.personal_information?.other_trainings_certifications === 'TESDA Housekeeping NC II', 'Submission omitted trainings')
  check(submittedPayload?.legal_information?.sss_number === '3412345678', 'Submission omitted legal information')
  check(submittedPayload?.educational_background?.some(entry => entry.level === 'Senior High School'), 'Submission omitted High School')
  check(submittedPayload?.employment_history?.[0]?.company_name === 'Example Manufacturing', 'Submission omitted Employment History')
  check(submittedPayload?.documents?.[0]?.document_name === 'Resume', 'Submission omitted the selected document requirement')
  check(submittedPayload?.documents?.[0]?.file_asset_id === 'asset-fixture-1', 'Submission omitted uploaded document metadata')
  check(submittedPayload?.documents?.length === 14, 'Submission omitted required documents')
  await page.screenshot({ path: '.playwright-cli/applicant-form-success.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  check(Math.round((await successDialog.boundingBox()).width) === 358, 'Submission dialog does not fit the mobile viewport')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Submission dialog overflows the mobile viewport')
  await page.screenshot({ path: '.playwright-cli/applicant-form-success-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1026 })

  await doneButton.click()
  const portalHeading = page.getByRole('heading', { name: 'Hi, appli' })
  await portalHeading.waitFor()
  const portalLogo = page.locator('.applicant-status-portal__brand img')
  const portalLogOut = page.getByRole('button', { name: 'Log Out' })
  const statusCard = page.locator('.applicant-status-card[aria-labelledby="document-status-title"]')
  check(await page.locator('.applicant-status-portal__brand span').getByText('TMJ Manpower Services', { exact: true }).isVisible(), 'Applicant portal brand is missing')
  check(await page.getByText('Track the status of your application here', { exact: true }).isVisible(), 'Applicant portal guidance is missing')
  check(await page.getByRole('heading', { name: 'Document Status' }).isVisible(), 'Document Status card is missing')
  check(await page.getByText('Uploaded', { exact: true }).count() === 5, 'Submitted document groups must start in the truthful Uploaded state')
  check(await page.getByText(/Action needed:/).count() === 0, 'New submissions must not fabricate a rejected-document alert')
  check(Math.round((await page.locator('.applicant-status-portal__topbar').boundingBox()).height) === 85, 'Applicant portal top bar does not match the 85px Figma height')
  check(Math.round((await portalLogo.boundingBox()).width) === 60, 'Applicant portal logo does not match the 60px Figma size')
  check(Math.round((await portalLogOut.boundingBox()).width) === 110, 'Applicant portal Log Out action does not match the 110px Figma width')
  check(Math.round((await portalLogOut.boundingBox()).height) === 44, 'Applicant portal Log Out action does not match the 44px Figma height')
  check(Math.round((await statusCard.boundingBox()).width) === 1200, 'Document Status card does not match the Figma content width')
  check(await portalLogOut.evaluate(element => document.activeElement === element), 'Applicant portal Log Out action must receive focus after the modal closes')
  await page.screenshot({ path: '.playwright-cli/applicant-status-portal.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobilePortalTopbar = page.locator('.applicant-status-portal__topbar')
  const mobilePortalContent = page.locator('.applicant-status-portal__content')
  const mobileStatusRow = statusCard.locator('li').first()
  const mobileStatusRowContent = statusCard.locator('.applicant-status-card__row').first()
  check(Math.round((await mobilePortalTopbar.boundingBox()).height) === 85, 'Mobile Applicant Portal top bar does not match the 85px Figma height')
  check(await mobilePortalTopbar.evaluate(element => getComputedStyle(element).padding) === '20px', 'Mobile Applicant Portal top bar does not match the Figma padding')
  check(Math.round((await portalLogo.boundingBox()).width) === 60, 'Mobile Applicant Portal logo does not match the 60px Figma size')
  check(await page.locator('.applicant-status-portal__brand > span').evaluate(element => element.innerText) === 'TMJ Manpower', 'Mobile Applicant Portal brand does not match Figma')
  check(await page.locator('.applicant-status-portal__brand').evaluate(element => getComputedStyle(element).gap) === '20px', 'Mobile Applicant Portal brand gap does not match Figma')
  check(Math.round((await portalLogOut.boundingBox()).width) === 110, 'Mobile Applicant Portal Log Out action does not match the 110px Figma width')
  check(Math.round((await portalLogOut.boundingBox()).height) === 44, 'Mobile Applicant Portal Log Out action does not match the 44px Figma height')
  check(await mobilePortalContent.evaluate(element => getComputedStyle(element).padding) === '24px 20px', 'Mobile Applicant Portal content does not match the Figma padding')
  check(await portalHeading.evaluate(element => getComputedStyle(element).fontSize) === '26px', 'Mobile Applicant Portal greeting does not match the 26px Figma type')
  check(Math.round((await statusCard.boundingBox()).width) === 350, 'Mobile Document Status card does not match the 350px Figma width')
  check(await statusCard.evaluate(element => getComputedStyle(element).padding) === '22px 28px 8px', 'Mobile Document Status card does not match the Figma insets')
  check(await mobileStatusRowContent.evaluate(element => getComputedStyle(element).flexDirection) === 'row', 'Mobile document statuses must remain on one row')
  check(Math.round((await mobileStatusRow.boundingBox()).height) === 68, 'Mobile document status row does not match the 68px Figma height')
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Applicant portal overflows the mobile viewport')
  await page.screenshot({ path: '.playwright-cli/applicant-status-portal-mobile.png', fullPage: true })

  myDocuments = myDocuments.map(document => document.document_name === 'NBI Clearance'
    ? portalDocument('NBI Clearance', 'Rejected', 'The scan is blurry. Please provide a clearer copy.')
    : document)
  portalApplicantId = 'application-fixture'

  // Pending application: the applicant can replace the rejected document (draft flow).
  portalApplication = { application_no: 'APP-2026-0001', status: 'Pending', date_applied: '2026-11-30', remarks: null }
  await page.setViewportSize({ width: 1440, height: 1026 })
  await page.reload()
  await page.getByText('Action needed', { exact: true }).waitFor()
  const uploadsBeforeReplace = uploadCount
  await page.getByLabel('Upload replacement for NBI Clearance').setInputFiles({ name: 'nbi-clearance.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 replacement') })
  await page.getByText('NBI Clearance was re-uploaded and is waiting for review.', { exact: true }).waitFor()
  check(uploadCount === uploadsBeforeReplace + 1, 'Replacement file was not uploaded first')
  check(replaceCalls.length === 1 && replaceCalls[0].id === 'portal-NBI Clearance' && replaceCalls[0].file_asset_id === `asset-fixture-${uploadCount}`, 'Replacement did not POST the uploaded file for the rejected document')
  check(await page.getByText('Action needed', { exact: true }).count() === 0, 'Legal Requirements should no longer need action after re-upload')

  // Rejected application: no re-upload control, reason and decision shown.
  myDocuments = myDocuments.map(document => document.document_name === 'NBI Clearance'
    ? portalDocument('NBI Clearance', 'Rejected', 'The scan is blurry. Please provide a clearer copy.')
    : document)
  portalApplication = { application_no: 'APP-2026-0001', status: 'Rejected', date_applied: '2026-11-30', remarks: 'Required clearances are incomplete.' }
  await page.reload()
  await page.getByText('Action needed', { exact: true }).waitFor()
  check(await page.getByLabel('Upload replacement for NBI Clearance').count() === 0, 'Re-upload must not be offered once the application is decided')
  const legalGroup = page.locator('.applicant-status-card__group--rejected')
  check(await legalGroup.count() === 1 && (await legalGroup.locator('.applicant-status-card__name').innerText()) === 'Legal Requirements', 'Rejected NBI Clearance must flag only the Legal Requirements group')
  check(await legalGroup.getByText('The scan is blurry. Please provide a clearer copy.', { exact: true }).isVisible(), 'Rejection reason is not shown to the applicant')
  check(await page.getByText('Uploaded', { exact: true }).count() === 4, 'Groups without rejections must keep their Uploaded status')
  const applicationStatus = page.locator('.applicant-application-status')
  await applicationStatus.waitFor()
  check(await applicationStatus.getByText('Not approved', { exact: true }).isVisible(), 'Rejected application status badge is missing')
  check(await applicationStatus.getByText('Application No. APP-2026-0001', { exact: true }).isVisible(), 'Application number is missing from the portal')
  check((await applicationStatus.locator('.applicant-application-status__remarks').innerText()).includes('Required clearances are incomplete.'), 'Application rejection reason is not shown')
  await page.screenshot({ path: '.playwright-cli/applicant-status-portal-rejected.png', fullPage: true })
  check(errors.length === 0, `Browser errors: ${errors.join('; ')}`)

  console.log(JSON.stringify({
    passed: [
      'Applicant role destination',
      'Figma desktop geometry',
      'Figma Step 1 mobile layout',
      'profile prefill',
      'Step 1 validation',
      'Figma Step 2 document groups',
      'Figma Step 2 mobile layout',
      'upload modal states',
      'document upload',
      'Figma Step 3 review layout',
      'Figma Step 3 mobile layout',
      'Figma Step 3 mobile submit-enabled state',
      'certification-gated submission',
      'Figma submission confirmation modal',
      'Figma applicant status portal',
      'Figma Applicant Portal mobile layout',
      'rejected document reason in portal',
      'rejected document re-upload while pending (draft)',
      'application decision and reason in portal',
      'approved profile fields',
      'mobile containment',
      'no runtime errors',
    ],
  }))
}
