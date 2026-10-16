// US-3.6: PDF renderer for the Certificate of Employment (COE) template.
//
// Renders an A4 formal certificate with the TMJ header, worker details,
// and employment verification text. Matches the professional aesthetic
// of the agency.

import { PDFDocument, StandardFonts, rgb, PDFFont } from 'pdf-lib'
import type { CoeData } from '../types'
import { formatIdCardDate as formatCoeDate } from './id-card.service'

const MM = 72 / 25.4
const PAGE_W = 595.28 // A4
const PAGE_H = 841.89 // A4
const MARGIN = 25 * MM

// Palette
const NAVY = rgb(0.09, 0.15, 0.35)
const INK = rgb(0.13, 0.16, 0.22)
const MUTED = rgb(0.42, 0.45, 0.5)

export async function renderCoePdf(data: CoeData): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle(`Certificate of Employment - ${data.full_name}`)
  doc.setProducer('TMJ Core')

  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique)

  const page = doc.addPage([PAGE_W, PAGE_H])

  // Header
  page.drawText('TMJ MANPOWER SERVICES', {
    x: MARGIN,
    y: PAGE_H - MARGIN,
    size: 16,
    font: bold,
    color: NAVY,
  })
  page.drawText('Deployment and Compliance Tracking System', {
    x: MARGIN,
    y: PAGE_H - MARGIN - 12,
    size: 9,
    font: italic,
    color: MUTED,
  })

  // Title
  const title = 'CERTIFICATE OF EMPLOYMENT'
  const titleSize = 22
  const titleW = bold.widthOfTextAtSize(title, titleSize)
  page.drawText(title, {
    x: (PAGE_W - titleW) / 2,
    y: PAGE_H - 120 * MM,
    size: titleSize,
    font: bold,
    color: INK,
  })

  // Date
  page.drawText(formatCoeDate(data.issued_date), {
    x: MARGIN,
    y: PAGE_H - 150 * MM,
    size: 11,
    font: regular,
    color: INK,
  })

  // Body
  const bodyY = PAGE_H - 170 * MM
  const bodySize = 12
  const lineH = 18

  const salutation = 'TO WHOM IT MAY CONCERN:'
  page.drawText(salutation, {
    x: MARGIN,
    y: bodyY,
    size: bodySize,
    font: bold,
    color: INK,
  })

  const intro = `This is to certify that ${data.full_name.toUpperCase()} is an employee of TMJ MANPOWER SERVICES with the following details:`

  // Simple wrapping logic for intro
  const introLines = wrapText(intro, regular, bodySize, PAGE_W - 2 * MARGIN)
  let currentY = bodyY - 30
  for (const line of introLines) {
    page.drawText(line, { x: MARGIN, y: currentY, size: bodySize, font: regular, color: INK })
    currentY -= lineH
  }

  // Details Table
  currentY -= 20
  const tableX = MARGIN + 20
  const labelW = 120

  const rows: Array<[string, string | null]> = [
    ['Employee ID', data.employee_no],
    ['Position', data.position],
    ['Department', data.department],
    ['Assigned To', data.company_name],
    ['Employment Status', data.status],
    ['Date Hired', data.date_hired ? formatCoeDate(data.date_hired) : '—'],
    ['Contract Period', data.contract_period],
  ]

  for (const [label, value] of rows) {
    page.drawText(`${label}:`, { x: tableX, y: currentY, size: 11, font: bold, color: INK })
    page.drawText(value || '—', { x: tableX + labelW, y: currentY, size: 11, font: regular, color: INK })
    currentY -= 25
  }

  // Closing
  currentY -= 20
  const closingText = data.verification_note || 'This certificate is issued for whatever legal purpose it may serve.'
  const closingLines = wrapText(closingText, regular, bodySize, PAGE_W - 2 * MARGIN)
  for (const line of closingLines) {
    page.drawText(line, { x: MARGIN, y: currentY, size: bodySize, font: regular, color: INK })
    currentY -= lineH
  }

  // Signature area
  currentY -= 60
  page.drawLine({
    start: { x: MARGIN, y: currentY },
    end: { x: MARGIN + 180, y: currentY },
    thickness: 1,
    color: INK,
  })
  page.drawText('HR MANAGER / ADMINISTRATOR', {
    x: MARGIN,
    y: currentY - 15,
    size: 10,
    font: bold,
    color: INK,
  })
  page.drawText('TMJ Manpower Services', {
    x: MARGIN,
    y: currentY - 28,
    size: 9,
    font: regular,
    color: MUTED,
  })

  // Footer
  page.drawText(`System Generated on ${formatCoeDate(data.issued_date)} · TMJ Core`, {
    x: (PAGE_W - regular.widthOfTextAtSize(`System Generated on ${formatCoeDate(data.issued_date)} · TMJ Core`, 8)) / 2,
    y: 20 * MM,
    size: 8,
    font: regular,
    color: MUTED,
  })

  return await doc.save()
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}
