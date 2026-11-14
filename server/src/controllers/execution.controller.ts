import type { NextFunction, Request, Response } from 'express'

import { AppError } from '../lib/errors.js'
import type { ExecutionService } from '../services/execution/executionService.js'
import { createExecutionRequestSchema } from '../types/execution.js'

export function createExecutionController(service: ExecutionService, limits: { maxCodeBytes: number; maxStdinBytes: number }) {
  const schema = createExecutionRequestSchema(limits)

  return {
    async run(req: Request, res: Response, next: NextFunction) {
      try {
        const parsed = schema.safeParse(req.body)
        if (!parsed.success) {
          // Messages come from our schema (never echo submitted values).
          const issue = parsed.error.issues[0]
          const tooLarge = issue?.code === 'custom' && (issue as { params?: { tooLarge?: boolean } }).params?.tooLarge
          const field = issue?.path.join('.')
          const message =
            issue?.code === 'unrecognized_keys'
              ? 'Request contains unsupported fields.'
              : issue?.code === 'invalid_type' && field
                ? `${field} is required.`
                : (issue?.message ?? 'Invalid request.')
          throw tooLarge
            ? new AppError(413, 'PAYLOAD_TOO_LARGE', message)
            : new AppError(400, 'INVALID_REQUEST', message)
        }

        const result = await service.run(parsed.data, { requestId: req.requestId, clientKey: req.clientKey })
        res.status(200).json(result)
      } catch (error) {
        next(error)
      }
    },

    async runtimes(req: Request, res: Response, next: NextFunction) {
      try {
        res.json(await service.runtimes(req.requestId))
      } catch (error) {
        next(error)
      }
    },
  }
}
