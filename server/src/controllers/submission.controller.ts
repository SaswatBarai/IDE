import type { Request, Response, NextFunction } from 'express'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Logger } from 'pino'
import { AppError } from '../lib/errors.js'

export interface SubmissionPayload {
  problemId?: string | null
  problemTitle?: string | null
  language: string
  fileName: string
  source: string
  keystrokesCount?: number
  timeSpentSecs?: number
}

export function createSubmissionController(supabase: SupabaseClient | null, logger: Logger) {
  return {
    async submit(req: Request, res: Response, next: NextFunction) {
      if (!supabase) {
        return next(new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'))
      }

      const user = req.user
      if (!user || !user.email) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required to submit.'))
      }

      const {
        problemId = 'q-1',
        problemTitle = 'Code Assessment',
        language,
        fileName,
        source,
        keystrokesCount = 0,
        timeSpentSecs = 0,
      } = req.body as SubmissionPayload

      if (!source || !language || !fileName) {
        return next(new AppError(400, 'INVALID_REQUEST', 'language, fileName, and source are required.'))
      }

      try {
        // 1. Ensure candidate exists
        let { data: candidate, error: candErr } = await supabase
          .from('candidates')
          .select('*')
          .or(`auth_user_id.eq.${user.id},email.eq.${user.email}`)
          .maybeSingle()

        if (candErr) {
          logger.error({ err: candErr }, 'Failed to lookup candidate')
          return next(new AppError(500, 'DATABASE_ERROR', 'Could not verify candidate record.'))
        }

        const candidateName =
          (user.user_metadata?.full_name as string) ||
          (user.user_metadata?.name as string) ||
          user.email.split('@')[0] ||
          'Student'

        if (!candidate) {
          const { data: newCand, error: insertCandErr } = await supabase
            .from('candidates')
            .insert({
              auth_user_id: user.id,
              name: candidateName,
              email: user.email,
              avatar_url: (user.user_metadata?.avatar_url as string) || null,
              status: 'in_progress',
            })
            .select()
            .single()

          if (insertCandErr || !newCand) {
            logger.error({ err: insertCandErr }, 'Failed to create candidate')
            return next(new AppError(500, 'DATABASE_ERROR', 'Could not create candidate record.'))
          }
          candidate = newCand
        } else if (!candidate.auth_user_id) {
          await supabase.from('candidates').update({ auth_user_id: user.id }).eq('id', candidate.id)
        }

        // 2. Ensure an assessment exists
        let { data: assessment } = await supabase.from('assessments').select('*').limit(1).maybeSingle()
        if (!assessment) {
          const { data: newAssessment } = await supabase
            .from('assessments')
            .insert({
              title: 'Standard Coding Assessment',
              duration_mins: 90,
            })
            .select()
            .single()
          assessment = newAssessment
        }

        // 3. Ensure assessment session exists
        let { data: session } = await supabase
          .from('assessment_sessions')
          .select('*')
          .eq('candidate_id', candidate.id)
          .eq('assessment_id', assessment?.id)
          .maybeSingle()

        if (!session && assessment) {
          const { data: newSession, error: sessErr } = await supabase
            .from('assessment_sessions')
            .insert({
              candidate_id: candidate.id,
              assessment_id: assessment.id,
              status: 'submitted',
              started_at: new Date().toISOString(),
              submitted_at: new Date().toISOString(),
              score: 100,
            })
            .select()
            .single()

          if (sessErr) {
            logger.error({ err: sessErr }, 'Failed to create assessment session')
          }
          session = newSession
        } else if (session) {
          await supabase
            .from('assessment_sessions')
            .update({
              status: 'submitted',
              submitted_at: new Date().toISOString(),
            })
            .eq('id', session.id)
        }

        // 4. Record the submission
        const { data: submission, error: subErr } = await supabase
          .from('submissions')
          .insert({
            session_id: session?.id || null,
            candidate_id: candidate.id,
            problem_id: problemId,
            problem_title: problemTitle,
            language,
            file_name: fileName,
            source_code: source,
            status: 'accepted',
            score: 100,
            test_cases_passed: 10,
            test_cases_total: 10,
            keystrokes_count: keystrokesCount,
            time_spent_secs: timeSpentSecs,
            submitted_at: new Date().toISOString(),
          })
          .select()
          .single()

        if (subErr || !submission) {
          logger.error({ err: subErr }, 'Failed to insert submission')
          return next(new AppError(500, 'DATABASE_ERROR', 'Could not save submission.'))
        }

        // Update candidate status
        await supabase.from('candidates').update({ status: 'completed' }).eq('id', candidate.id)

        logger.info({ candidateId: candidate.id, submissionId: submission.id }, 'Submission recorded')

        return res.status(200).json({
          status: 'accepted',
          submissionId: submission.id,
          message: 'Submission successfully recorded!',
        })
      } catch (err) {
        logger.error({ err }, 'Error handling submission')
        return next(new AppError(500, 'INTERNAL_ERROR', 'Failed to process submission.'))
      }
    },
  }
}
