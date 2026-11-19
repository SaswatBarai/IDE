import express from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { Env } from './config/env.js'
import { createAdminController } from './controllers/admin.controller.js'
import { createExecutionController } from './controllers/execution.controller.js'
import { createSubmissionController } from './controllers/submission.controller.js'
import { authenticate } from './middleware/auth.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { executionRateLimit, InMemoryRateLimitStore, type RateLimitStore } from './middleware/rateLimit.js'
import { requestContext } from './middleware/requestContext.js'
import { adminRoutes } from './routes/admin.routes.js'
import { executionRoutes } from './routes/execution.routes.js'
import { submissionRoutes } from './routes/submission.routes.js'
import type { ExecutionClient } from './services/execution/executionClient.js'
import { ExecutionService } from './services/execution/executionService.js'

export interface AppDependencies {
  env: Env
  logger: Logger
  executionClient: ExecutionClient
  rateLimitStore?: RateLimitStore
  supabase?: SupabaseClient | null
}

/** Builds the Express app from injected dependencies (tests swap the execution client). */
export function createApp({ env, logger, executionClient, rateLimitStore, supabase }: AppDependencies) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', env.TRUST_PROXY)

  app.use(helmet())
  app.use(requestContext(logger))
  app.use(authenticate(supabase ?? null, logger, env.AUTH_ALLOWED_PROVIDERS))
  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  // Body cap sized for the largest valid request; anything bigger is a 413 before parsing.
  app.use(express.json({ limit: env.MAX_CODE_BYTES + env.MAX_STDIN_BYTES + 16 * 1024 }))

  const executionService = new ExecutionService(executionClient, logger)
  const controller = createExecutionController(executionService, {
    maxCodeBytes: env.MAX_CODE_BYTES,
    maxStdinBytes: env.MAX_STDIN_BYTES,
  })
  const runThrottle = executionRateLimit({
    store: rateLimitStore ?? new InMemoryRateLimitStore(),
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    maxRuns: env.RATE_LIMIT_MAX_RUNS,
    maxConcurrent: env.RATE_LIMIT_MAX_CONCURRENT,
  })

  const submissionController = createSubmissionController(supabase ?? null, logger)
  const adminController = createAdminController(supabase ?? null, logger)

  const api = express.Router()
  api.get('/health', async (_req, res) => {
    const executionUp = await executionService.isServiceUp()
    res.status(200).json({ status: 'ok', executionService: executionUp ? 'up' : 'down' })
  })
  api.use('/execution', executionRoutes(controller, runThrottle))
  api.use('/submissions', submissionRoutes(submissionController))
  api.use('/admin', adminRoutes(adminController))

  app.use('/api/v1', api)
  app.use(notFound)
  app.use(errorHandler(logger))
  return app
}
