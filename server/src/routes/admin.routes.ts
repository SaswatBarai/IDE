import { Router } from 'express'
import type { createAdminController } from '../controllers/admin.controller.js'

export function adminRoutes(controller: ReturnType<typeof createAdminController>): Router {
  const router = Router()
  router.get('/candidates', controller.getCandidates)
  router.post('/candidates', controller.createCandidate)
  return router
}
