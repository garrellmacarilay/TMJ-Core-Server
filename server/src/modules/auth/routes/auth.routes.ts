import { Router, Request, Response } from 'express'
import { supabase } from '../../../config/supabase'

export const authRouter = Router()

// Supabase Status check
authRouter.get('/supabase-status', async (_req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('test_connection')
      .select('*')
      .limit(1)

    if (error) {
      return res.status(500).json({ connected: false, error: error.message })
    }

    return res.json({ connected: true, data })
  } catch (err: any) {
    return res.status(500).json({ connected: false, error: err.message })
  }
})
