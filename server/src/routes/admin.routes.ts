import { Router } from 'express'
import type { createAdminController } from '../controllers/admin.controller.js'
import type { createLiveController } from '../controllers/live.controller.js'

export function adminRoutes(
  controller: ReturnType<typeof createAdminController>,
  live: ReturnType<typeof createLiveController>,
): Router {
  const router = Router()
  router.get('/candidates', controller.getCandidates)
  router.post('/candidates', controller.createCandidate)
  router.get('/submissions/:id/activity', controller.getActivity)
  router.get('/live', live.stream)
  return router
}
