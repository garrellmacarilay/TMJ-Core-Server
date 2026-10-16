import { Request, Response, NextFunction } from 'express'
import { WorkerService } from '../services/worker.service'
import { AuthenticatedRequest, sendSuccess, sendError } from '../../../shared/utils/http'
import { supabase } from '../../../config/supabase'

export class WorkerController {
  private workerService = new WorkerService()

  /**
   * GET /api/worker/dashboard
   * Returns the authenticated worker's dashboard data.
   * Only users with the 'Employee' role should access this endpoint.
   */
  getDashboard = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId
      const accessToken = req.accessToken

      if (!userId || !accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }

      // Verify the user has the 'Employee' role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role_id, roles(name)')
        .eq('id', userId)
        .single()

      if (profileError || !profile) {
        sendError(res, 'Profile not found.', 404)
        return
      }

      const roleName = (profile as any).roles?.name
      if (roleName !== 'Employee') {
        sendError(res, 'Access denied. Employee role required.', 403)
        return
      }

      const dashboardData = await this.workerService.getWorkerDashboard(userId, accessToken)
      sendSuccess(res, dashboardData)
    } catch (err: any) {
      if (err?.message?.includes('not authorized')) {
        sendError(res, 'You are not authorized to perform this action.', 403)
        return
      }
      next(err)
    }
  }

  /**
   * PATCH /api/worker/notifications/:id/read
   * Mark a notification as read by the authenticated worker.
   */
  markNotificationRead = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.userId
      const accessToken = req.accessToken

      if (!userId || !accessToken) {
        sendError(res, 'Authentication required.', 401)
        return
      }

      // Verify Employee role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('roles(name)')
        .eq('id', userId)
        .single()

      if (profileError || (profile as any)?.roles?.name !== 'Employee') {
        sendError(res, 'Access denied. Employee role required.', 403)
        return
      }

      const notificationId = req.params.id as string
      await this.workerService.markNotificationRead(userId, notificationId, accessToken)
      sendSuccess(res, { message: 'Notification marked as read.' })
    } catch (err) {
      next(err)
    }
  }
}
