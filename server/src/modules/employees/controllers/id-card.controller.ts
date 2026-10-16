import { Response, NextFunction } from 'express'
import { IdCardService } from '../services/id-card.service'
import { AuthenticatedRequest } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'
import type { IdCardType } from '../types'

const ID_CARD_TYPES: IdCardType[] = ['Trainee', 'Regular']

function parseCardType(value: unknown): IdCardType | undefined {
  if (typeof value !== 'string' || value === '') return undefined
  return ID_CARD_TYPES.includes(value as IdCardType) ? (value as IdCardType) : undefined
}

const PDF_MIME = 'application/pdf'

function pdfFilename(data: { employee_no: string; card_type: string; issued_date: string }): string {
  return `TMJ-${data.card_type}-ID-${data.employee_no}-${data.issued_date}.pdf`
}

export class IdCardController {
  private idCardService = new IdCardService()

  /**
   * GET /api/employees/:id/id-card
   * Returns the auto-populated ID payload for the live preview. The card type
   * resolves from the worker's validated employment status.
   */
  preview = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const cardType = parseCardType(req.query.type)
      const data = await this.idCardService.getIdCardData(employeeId, req.accessToken!, cardType)
      // Send as a plain JSON envelope consistent with the other HR endpoints.
      res.status(200).json({ success: true, data })
    } catch (err) {
      next(err)
    }
  }

  /**
   * POST /api/employees/:id/id-card
   * Generate the ID PDF, record it in `generated_documents`, and log the
   * generation event. Responds with the PDF bytes for download/printing.
   */
  generate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const body = (req.body || {}) as { type?: unknown }
      const cardType = parseCardType(body.type)

      const { pdf, data } = await this.idCardService.generateIdCardPdf({
        employeeId,
        accessToken: req.accessToken!,
        actingProfileId: req.hrProfileId!,
        cardType,
        ipAddress: getRequestIp(req),
      })

      res.status(200)
      res.setHeader('Content-Type', PDF_MIME)
      res.setHeader('Content-Disposition', `inline; filename="${pdfFilename(data)}"`)
      res.setHeader('Content-Length', String(pdf.byteLength))
      res.end(Buffer.from(pdf))
    } catch (err) {
      next(err)
    }
  }
}