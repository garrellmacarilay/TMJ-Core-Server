// US-3.5: PDF renderer for the Trainee / Regular ID templates.
//
// Renders a CR80 card (54 x 86 mm) front + back on a single A4 page per card
// type, matching the TMJ navy/blue professional aesthetic. The distinct
// templates are enforced here: Trainee IDs use the teal trainee palette with
// contract-period validity, Regular IDs use the agency navy palette with a
// one-year validity — the same distinction the live preview shows in the UI.

import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib'
import type { IdCardData } from '../types'
import { formatIdCardDate } from './id-card.service'

const MM = 72 / 25.4
const CARD_W = 86 * MM
const CARD_H = 54 * MM
const CARD_RADIUS = 3 * MM

// Shared palette (TMJ navy/blue professional aesthetic).
const NAVY = rgb(0.09, 0.15, 0.35)
const BLUE = rgb(0.06, 0.4, 0.78)
const WHITE = rgb(1, 1, 1)
const INK = rgb(0.13, 0.16, 0.22)
const MUTED = rgb(0.42, 0.45, 0.5)
const LINE = rgb(0.85, 0.87, 0.9)

// Per-variant palette + labels — this is what makes the two templates distinct.
const TRAINEE_THEME = {
  accent: rgb(0.03, 0.5, 0.47), // teal (matches the Trainee status pill)
  band: rgb(0.03, 0.5, 0.47),
  typeLabel: 'TRAINEE',
  footer: 'Trainee ID — property of TMJ Manpower Services',
}
const REGULAR_THEME = {
  accent: rgb(0.06, 0.4, 0.78), // navy blue (matches the Regular status pill)
  band: NAVY,
  typeLabel: 'REGULAR',
  footer: 'Regular ID — property of TMJ Manpower Services',
}

type Theme = typeof TRAINEE_THEME

function themeFor(cardType: IdCardData['card_type']): Theme {
  return cardType === 'Trainee' ? TRAINEE_THEME : REGULAR_THEME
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

function truncateToWidth(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text
  let out = text
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > maxWidth) {
    out = out.slice(0, -1)
  }
  return `${out}…`
}

function drawCardBase(page: PDFPage, x: number, y: number): void {
  page.drawRectangle({
    x,
    y,
    width: CARD_W,
    height: CARD_H,
    color: WHITE,
    borderColor: LINE,
    borderWidth: 0.75,
  })
}

function roundRect(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  color: ReturnType<typeof rgb>
): void {
  // pdf-lib has no native rounded rect; a plain rect reads the same at CR80
  // scale once clipped by the card border, so keep it simple and reliable.
  page.drawRectangle({ x, y, width: w, height: h, color })
}

/** Render the front face: agency header, card-type band, worker identity. */
function drawFront(page: PDFPage, x: number, y: number, data: IdCardData, theme: Theme, bold: PDFFont, regular: PDFFont): void {
  drawCardBase(page, x, y)

  // Header band with the agency name and the card-type label.
  roundRect(page, x, y + CARD_H - 11 * MM, CARD_W, 11 * MM, theme.band)
  page.drawText('TMJ MANPOWER SERVICES', { x: x + 4 * MM, y: y + CARD_H - 6.5 * MM, size: 8.5, font: bold, color: WHITE })
  page.drawText(theme.typeLabel, {
    x: x + CARD_W - 4 * MM - bold.widthOfTextAtSize(theme.typeLabel, 8.5),
    y: y + CARD_H - 6.5 * MM,
    size: 8.5,
    font: bold,
    color: WHITE,
  })

  // Worker name — the card's focal element.
  const nameSize = 12
  const nameMax = CARD_W - 8 * MM
  const nameLine = truncateToWidth(data.full_name, bold, nameSize, nameMax)
  page.drawText(nameLine, { x: x + 4 * MM, y: y + CARD_H - 20 * MM, size: nameSize, font: bold, color: INK })

  // Employee number under the name.
  page.drawText(`Employee No. ${data.employee_no}`, {
    x: x + 4 * MM,
    y: y + CARD_H - 25 * MM,
    size: 7.5,
    font: regular,
    color: MUTED,
  })

  // Divider.
  page.drawLine({
    start: { x: x + 4 * MM, y: y + CARD_H - 28 * MM },
    end: { x: x + CARD_W - 4 * MM, y: y + CARD_H - 28 * MM },
    thickness: 0.6,
    color: LINE,
  })

  // Identity fields, auto-populated from the validated record.
  const rows: Array<[string, string]> = [
    ['Position', data.position || '—'],
    ['Department', data.department || '—'],
    ['Client Factory', data.company_name || '—'],
  ]
  let rowY = y + CARD_H - 33.5 * MM
  for (const [label, value] of rows) {
    page.drawText(label.toUpperCase(), { x: x + 4 * MM, y: rowY, size: 5.8, font: bold, color: MUTED })
    page.drawText(truncateToWidth(value, regular, 7.5, CARD_W - 34 * MM), {
      x: x + 30 * MM,
      y: rowY,
      size: 7.5,
      font: regular,
      color: INK,
    })
    rowY -= 5.2 * MM
  }

  // Validity strip along the bottom — the Trainee/Regular distinction again.
  roundRect(page, x + 3 * MM, y + 2.5 * MM, CARD_W - 6 * MM, 7 * MM, theme.accent)
  page.drawText(`ISSUED: ${formatIdCardDate(data.issued_date)}`, {
    x: x + 5 * MM,
    y: y + 5 * MM,
    size: 6,
    font: bold,
    color: WHITE,
  })
  const validText = `VALID UNTIL: ${formatIdCardDate(data.valid_until)}`
  page.drawText(validText, {
    x: x + CARD_W - 5 * MM - bold.widthOfTextAtSize(validText, 6),
    y: y + 5 * MM,
    size: 6,
    font: bold,
    color: WHITE,
  })
}

/** Render the back face: emergency contact, contract, verification note. */
function drawBack(page: PDFPage, x: number, y: number, data: IdCardData, theme: Theme, bold: PDFFont, regular: PDFFont): void {
  drawCardBase(page, x, y)

  page.drawText('IN CASE OF EMERGENCY', { x: x + 4 * MM, y: y + CARD_H - 8 * MM, size: 6.5, font: bold, color: theme.accent })
  const contact = data.emergency_contact
    ? `${data.emergency_contact}${data.emergency_contact_number ? ` · ${data.emergency_contact_number}` : ''}`
    : '—'
  const contactLines = wrapText(contact, regular, 7.5, CARD_W - 8 * MM).slice(0, 2)
  let lineY = y + CARD_H - 12.5 * MM
  for (const line of contactLines) {
    page.drawText(line, { x: x + 4 * MM, y: lineY, size: 7.5, font: regular, color: INK })
    lineY -= 4 * MM
  }

  page.drawLine({
    start: { x: x + 4 * MM, y: y + CARD_H - 20 * MM },
    end: { x: x + CARD_W - 4 * MM, y: y + CARD_H - 20 * MM },
    thickness: 0.6,
    color: LINE,
  })

  const rows: Array<[string, string]> = [
    ['Contract Period', data.contract_period || '—'],
    ['Date Hired', data.date_hired ? formatIdCardDate(data.date_hired) : '—'],
    ['Address', data.address || '—'],
  ]
  let rowY = y + CARD_H - 25 * MM
  for (const [label, value] of rows) {
    page.drawText(label.toUpperCase(), { x: x + 4 * MM, y: rowY, size: 5.8, font: bold, color: MUTED })
    const valueMax = CARD_W - 32 * MM
    const lines = wrapText(value, regular, 7, valueMax).slice(0, 2)
    let vy = rowY
    for (const line of lines) {
      page.drawText(line, { x: x + 26 * MM, y: vy, size: 7, font: regular, color: INK })
      vy -= 3.6 * MM
    }
    rowY -= 6.5 * MM
  }

  // Verification note + footer — mirrors the dispatch documents' note.
  page.drawText(data.verification_note, {
    x: x + 4 * MM,
    y: y + 9 * MM,
    size: 6.5,
    font: bold,
    color: theme.accent,
  })
  page.drawText(theme.footer, { x: x + 4 * MM, y: y + 5.5 * MM, size: 5.5, font: regular, color: MUTED })
}

/**
 * Render the ID card PDF: one A4 page containing the card's front and back
 * faces side by side, ready for printing or export.
 */
export async function renderIdCardPdf(data: IdCardData): Promise<Uint8Array> {
  const theme = themeFor(data.card_type)

  const doc = await PDFDocument.create()
  doc.setTitle(`TMJ ${data.card_type} ID — ${data.full_name}`)
  doc.setSubject('TMJ Manpower Services employee identification')
  doc.setProducer('TMJ Core')

  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const regular = await doc.embedFont(StandardFonts.Helvetica)

  const page = doc.addPage([595.28, 841.89]) // A4 portrait
  const pairWidth = CARD_W * 2 + 10 * MM
  const startX = (595.28 - pairWidth) / 2
  const cardY = 841.89 - 100 * MM

  page.drawText(`TMJ ${data.card_type} ID — ${data.full_name} (${data.employee_no})`, {
    x: 57,
    y: 841.89 - 60,
    size: 11,
    font: bold,
    color: INK,
  })
  page.drawText(`Generated ${formatIdCardDate(data.issued_date)} · TMJ Manpower Services`, {
    x: 57,
    y: 841.89 - 72,
    size: 8,
    font: regular,
    color: MUTED,
  })

  drawFront(page, startX, cardY, data, theme, bold, regular)
  drawBack(page, startX + CARD_W + 10 * MM, cardY, data, theme, bold, regular)

  page.drawText('Front', { x: startX + CARD_W / 2 - bold.widthOfTextAtSize('Front', 7) / 2, y: cardY - 8, size: 7, font: bold, color: MUTED })
  const backX = startX + CARD_W + 10 * MM
  page.drawText('Back', { x: backX + CARD_W / 2 - bold.widthOfTextAtSize('Back', 7) / 2, y: cardY - 8, size: 7, font: bold, color: MUTED })

  const bytes = await doc.save()
  return bytes
}