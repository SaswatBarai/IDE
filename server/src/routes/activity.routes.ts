import { Router, type RequestHandler } from 'express'
import type { createLiveController } from '../controllers/live.controller.js'
import { requireAuth } from '../middleware/auth.js'

export function activityRoutes(live: ReturnType<typeof createLiveController>, throttle: RequestHandler): Router {
  const router = Router()
  router.use(requireAuth())
  router.post('/', throttle, live.activity)
  return router
}
