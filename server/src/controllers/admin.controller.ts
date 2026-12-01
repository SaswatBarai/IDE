import type { Request, Response, NextFunction } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Logger } from 'pino'
import { AppError } from '../lib/errors.js'
import type { ActivityStore } from '../services/activity/activityStore.js'

export function createAdminController(supabase: SupabaseClient | null, logger: Logger, activityStore: ActivityStore) {
  return {
    /** The activity recorded for one submission, from which the portal draws its heatmap. */
    async getActivity(req: Request, res: Response, next: NextFunction) {
      try {
        const activity = await activityStore.load(String(req.params.id))
        if (!activity) return next(new AppError(404, 'NOT_FOUND', 'No activity was recorded for this submission.'))
        return res.status(200).json({ activity })
      } catch (err) {
        logger.error({ err }, 'Error in getActivity')
        return next(new AppError(500, 'INTERNAL_ERROR', 'Failed to read the recorded activity.'))
      }
    },

    async getCandidates(_req: Request, res: Response, next: NextFunction) {
      if (!supabase) {
        return next(new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'))
      }

      try {
        // Query candidates
        const { data: candidates, error: candErr } = await supabase
          .from('candidates')
          .select(`
            *,
            assessment_sessions (
              id,
              assessment_id,
              status,
              started_at,
              submitted_at,
              assessments (
                id,
                title,
                duration_mins
              )
            ),
            submissions (
              id,
              problem_id,
              problem_title,
              language,
              file_name,
              source_code,
              submitted_at
            )
          `)
          .order('created_at', { ascending: false })

        if (candErr) {
          logger.error({ err: candErr }, 'Failed to fetch candidates for admin')
          return next(new AppError(500, 'DATABASE_ERROR', 'Could not fetch candidates.'))
        }

        // Only recorded facts are returned. Nothing is graded or measured yet, so
        // there are no scores, test results, timings or keystroke counts.
        const mapped = (candidates || []).map((cand: any) => {
          const session = cand.assessment_sessions?.[0]
          const assessment = session?.assessments
          const submissions = [...(cand.submissions || [])].sort((a: any, b: any) =>
            String(b.submitted_at ?? '').localeCompare(String(a.submitted_at ?? '')),
          )

          return {
            id: cand.id,
            name: cand.name || 'Unnamed candidate',
            email: cand.email,
            avatarUrl: cand.avatar_url,
            assessmentName: assessment?.title ?? null,
            assessmentDuration: assessment?.duration_mins ? `${assessment.duration_mins} mins` : null,
            submissionTime: session?.submitted_at ?? submissions[0]?.submitted_at ?? null,
            status: cand.status === 'completed' || session?.status === 'submitted' ? 'Completed' : 'In Progress',
            questions: submissions.map((sub: any) => ({
              id: String(sub.id),
              title: sub.problem_title || sub.file_name || 'Untitled',
              language: sub.language,
              submittedAt: sub.submitted_at ?? null,
              code: sub.source_code || '',
              hasActivity: activityStore.has(String(sub.id)),
            })),
          }
        })

        return res.status(200).json({ candidates: mapped })
      } catch (err) {
        logger.error({ err }, 'Error in getCandidates')
        return next(new AppError(500, 'INTERNAL_ERROR', 'Failed to retrieve candidates.'))
      }
    },

    async createCandidate(req: Request, res: Response, next: NextFunction) {
      if (!supabase) {
        return next(new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'))
      }

      const { name, email } = req.body
      if (!name || !email) {
        return next(new AppError(400, 'INVALID_REQUEST', 'name and email are required.'))
      }

      try {
        const { data, error } = await supabase
          .from('candidates')
          .insert({
            name,
            email,
            status: 'invited',
          })
          .select()
          .single()

        if (error) {
          logger.error({ err: error }, 'Failed to create candidate')
          return next(new AppError(500, 'DATABASE_ERROR', 'Could not create candidate.'))
        }

        return res.status(201).json({ candidate: data })
      } catch (err) {
        logger.error({ err }, 'Error in createCandidate')
        return next(new AppError(500, 'INTERNAL_ERROR', 'Failed to create candidate.'))
      }
    },
  }
}
