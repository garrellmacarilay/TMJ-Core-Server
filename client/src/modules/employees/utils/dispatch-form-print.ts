// US-3.7: the Dispatch Form (made for legal paper, fits letter too), laid out like TMJ's paper
// personal data sheet: agency header, then Personal Information (with a 2x2
// photo box), Education and Employment History bands, and a signature line.
// Empty values print as blank underlines so they can be filled in by hand.

import type { DispatchFormData } from '../api/hr.api'
import { escapeHtml, printHtml } from './thermal-print.ts'

// Header copied from TMJ's paper form; address matches the website (Gar, 2026-12-11), phone is the one on TMJ's Dispatch Slip.
export const FORM_HEADER = ['T.M.J MANPOWER SERVICES', '60 Bagbaguin Rd, Meycauayan, 3020 Bulacan', 'Tel. (02) 407-8486']

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function formatFormDate(iso: string | null | undefined): string {
  const [y, m, d] = (iso || '').slice(0, 10).split('-').map(Number)
  return y && m && d ? `${MONTHS[m - 1]} ${d}, ${y}` : ''
}

const text = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value))
const field = (label: string, value: string, grow = 1) =>
  `<span class="f" style="flex:${grow}"><b>${escapeHtml(label)}</b><i>${escapeHtml(value)}</i></span>`
const row = (...fields: string[]) => `<div class="r">${fields.join('')}</div>`
const radio = (label: string, on: boolean) => `<span class="o">${on ? '&#9679;' : '&#9675;'} ${label}</span>`
const band = (title: string) => `<h2>${title}</h2>`

export function buildDispatchFormHtml(form: DispatchFormData, issuedOn = new Date()): string {
  const p = form.personal_information
  const ids = form.government_identifiers
  const edu = (...levels: string[]) => levels.map(l => form.educational_background.find(e => e.level === l)).find(Boolean)
  const highSchool = edu('Senior High School', 'Junior High School')
  const college = edu('College')
  const others = edu('Masters', 'Doctorate')
  const sex = (p?.gender || '').trim().toUpperCase()
  const years = (e?: { from_year: number | null; to_year: number | null }) =>
    [field('From:', text(e?.from_year), 0.35), field('To:', text(e?.to_year), 0.35)].join('')
  const unit = (value: number | null | undefined, suffix: string) => (value ? `${value} ${suffix}` : '')

  const jobs = form.employment_history.map(job =>
    `<tr><td>${escapeHtml(job.company_name)}</td><td>${escapeHtml(formatFormDate(job.start_date))}</td><td>${escapeHtml(formatFormDate(job.end_date))}</td><td>${escapeHtml(text(job.reason_for_leaving))}</td></tr>`)
  while (jobs.length < 5) jobs.push('<tr><td></td><td></td><td></td><td></td></tr>')

  return `<!doctype html><html><head><meta charset="utf-8"><title>Dispatch Form - ${escapeHtml(form.employee_no)}</title><style>
/* No fixed size: the page is whatever paper the print dialog uses, so the form fills its width instead of
   being shrunk to fit. Zero page margin also drops the browser's date/URL header and footer. */
@page { margin: 0 }
* { box-sizing: border-box }
body { margin: 0; padding: 0.45in 0.5in; font: 12.5px/1.2 Arial, Helvetica, sans-serif; color: #000 }
header { text-align: right; margin-bottom: 10px }
header h1 { margin: 0; text-align: center; font: 900 30px/1.1 'Arial Black', Arial, sans-serif; letter-spacing: 1px }
header p { margin: 2px 0 0; font-size: 11.5px; font-style: italic }
h2 { margin: 14px 0 8px; padding: 4px; background: #4a4a4a; color: #fff; text-align: center; font-size: 14px; letter-spacing: .5px;
  -webkit-print-color-adjust: exact; print-color-adjust: exact }
.top { display: flex; gap: 14px }
.top > div:first-child { flex: 1; min-width: 0 }
.photo { width: 2in; height: 2in; border: 1px solid #000; flex: none; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #777 }
.r { display: flex; gap: 12px; align-items: flex-end; margin: 0 0 11px }
.f { display: flex; align-items: flex-end; gap: 4px; min-width: 0 }
.f b { font-weight: normal; white-space: nowrap }
.f i { flex: 1; min-width: 0; min-height: 15px; padding: 0 3px; border-bottom: 1px solid #000; font-style: normal; font-weight: bold; overflow-wrap: anywhere }
.o { white-space: nowrap }
table { width: 100%; border-collapse: collapse }
th, td { border: 1px solid #000; height: 24px; padding: 2px 5px; text-align: left; font-size: 11.5px; width: 25% }
th { font-weight: bold; background: #eee; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.sig { display: flex; justify-content: space-between; margin-top: 40px }
.sig div { width: 42%; text-align: center }
.sig p { margin: 0; min-height: 16px; font-weight: bold }
.sig span { display: block; border-top: 1px solid #000; padding-top: 3px }
</style></head><body>
<header><h1>${escapeHtml(FORM_HEADER[0])}</h1><p>${escapeHtml(FORM_HEADER[1])}</p><p>Contact No: ${escapeHtml(FORM_HEADER[2])}</p></header>
${band('PERSONAL INFORMATION')}
<div class="top"><div>
${row(field('Full Name:', form.full_name))}
${row(field('Address:', text(p?.address)))}
${row(field('Date of Birth:', formatFormDate(p?.birth_date)), field('Place of Birth:', text(p?.birth_place)))}
${row(field('Civil Status:', text(p?.civil_status)), field('Citizenship:', text(p?.citizenship)))}
${row(field('Religion:', text(p?.religion)), `<span class="f">Sex: ${radio('M', sex.startsWith('M'))} ${radio('F', sex.startsWith('F'))}</span>`, field('Height:', unit(p?.height, 'cm')))}
${row(field('Contact Number:', text(p?.contact_number)), field('Weight:', unit(p?.weight, 'kg')))}
</div><div class="photo">2x2 photo</div></div>
${row(field("Father's Name:", text(p?.father_name), 1.6), field('Occupation:', text(p?.father_occupation)))}
${row(field("Mother's Name:", text(p?.mother_name), 1.6), field('Occupation:', text(p?.mother_occupation)))}
${row(field('Spouse:', text(p?.spouse_name), 1.6), field('Number of Children:', text(p?.number_of_children)))}
${row(field('Date of Birth:', formatFormDate(p?.spouse_birthdate)), field('Place of Birth:', text(p?.spouse_birthplace)), field('Occupation:', text(p?.spouse_occupation)))}
${row(field('SSS No:', text(ids?.sss_number)), field('PAG-IBIG No:', text(ids?.pagibig_number)))}
${row(field('PhilHealth No:', text(ids?.philhealth_number)), field('TIN No:', text(ids?.tin_number)))}
${row(field('Languages or Dialects you can speak or write:', text(p?.language)))}
${row(field('Person to be contacted in case of emergency:', [p?.emergency_contact, p?.emergency_contact_relationship && `(${p.emergency_contact_relationship})`].filter(Boolean).join(' ')))}
${row(field('Address:', text(p?.emergency_contact_address), 1.6), field('Contact Number:', text(p?.emergency_contact_number)))}
${band('EDUCATION')}
${row(field('High School:', text(highSchool?.school)), years(highSchool))}
${row(field('College:', text(college?.school)), years(college))}
${row(field('Degree:', text(college?.course)), `<span class="f">Did you Graduate? ${radio('Yes', !!college?.graduated)} ${radio('No', !!college && !college.graduated)}</span>`)}
${row(field('Others:', [others?.level, others?.school].filter(Boolean).join(' - ')), years(others))}
${band('EMPLOYMENT HISTORY')}
<table><thead><tr><th>Company</th><th>From</th><th>To</th><th>Reason for Leaving</th></tr></thead><tbody>${jobs.join('')}</tbody></table>
<div class="sig"><div><p>${escapeHtml(form.full_name)}</p><span>Signature over Printed Name</span></div><div><p>${MONTHS[issuedOn.getMonth()]} ${issuedOn.getDate()}, ${issuedOn.getFullYear()}</p><span>Date</span></div></div>
</body></html>`
}

export const printDispatchForm = (form: DispatchFormData) => printHtml(buildDispatchFormHtml(form))
