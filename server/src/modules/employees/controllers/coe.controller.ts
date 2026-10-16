import { Response, NextFunction } from 'express'
import { CoeService } from '../services/coe.service'
import { AuthenticatedRequest } from '../../../shared/utils/http'
import { getRequestIp } from '../../../shared/utils/audit'

const PDF_MIME = 'application/pdf'

function pdfFilename(data: { employee_no: string; full_name: string; issued_date: string }): string {
  const sanitizedName = data.full_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()
  return `TMJ-COE-${data.employee_no}-${sanitizedName}-${data.issued_date}.pdf`
}

export class CoeController {
  private coeService = new CoeService()

  /**
   * GET /api/employees/:id/coe
   * Returns the auto-populated COE payload for the live preview.
   */
  preview = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string
      const data = await this.coeService.getCoeData(employeeId, req.accessToken!)
      res.status(200).json({ success: true, data })
    } catch (err) {
      next(err)
    }
  }

  /**
   * POST /api/employees/:id/coe
   * Generate the COE PDF, record it in `generated_documents`, and log the
   * generation event. Responds with the PDF bytes for download/printing.
   */
  generate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employeeId = req.params.id as string

      const { pdf, data } = await this.coeService.generateCoePdf({
        employeeId,
        accessToken: req.accessToken!,
        actingProfileId: req.hrProfileId!,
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
