import type { SubmissionRequest, SubmissionResult } from '@/services/contracts'

/**
 * Submits a solution for grading. Phase 2/3 implementation:
 * `POST /api/submissions` on Express (persisted in PostgreSQL, graded via FastAPI).
 */
export interface SubmissionService {
  submit(request: SubmissionRequest): Promise<SubmissionResult>
}

/** Phase 1 placeholder: no submission backend exists yet. */
export const placeholderSubmissionService: SubmissionService = {
  async submit(request) {
    return {
      status: 'unavailable',
      submissionId: null,
      message: `Submission is not available yet. ${request.fileName} was not sent.`,
    }
  },
}
