import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Clock,
  Code2,
  Eye,
  Flame,
  Mail,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { LANGUAGES } from '@/config/languages'
import { cn } from '@/lib/utils'
import { useAdminStore } from '@/store/adminStore'
import type { CandidateStatus, QuestionSubmissionStatus } from '@/types/admin'

const STATUS_BADGES: Record<CandidateStatus, { bg: string; text: string; dot: string }> = {
  Completed: { bg: 'bg-emerald-500/10 border-emerald-500/20', text: 'text-emerald-500', dot: 'bg-emerald-500' },
  'Needs Review': { bg: 'bg-amber-500/10 border-amber-500/20', text: 'text-amber-500', dot: 'bg-amber-500' },
  'In Progress': { bg: 'bg-blue-500/10 border-blue-500/20', text: 'text-blue-500', dot: 'bg-blue-500' },
  Reviewed: { bg: 'bg-purple-500/10 border-purple-500/20', text: 'text-purple-500', dot: 'bg-purple-500' },
}

const QUESTION_STATUS_STYLES: Record<QuestionSubmissionStatus, { bg: string; text: string }> = {
  Submitted: { bg: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20', text: 'text-emerald-500' },
  'In Progress': { bg: 'bg-blue-500/10 text-blue-500 border-blue-500/20', text: 'text-blue-500' },
  'Not attempted': { bg: 'bg-muted text-muted-foreground border-border', text: 'text-muted-foreground' },
}

export function CandidateDetailsView() {
  const { id } = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const candidate = useAdminStore((s) => s.getSelectedCandidate())
  const selectCandidate = useAdminStore((s) => s.selectCandidate)
  const viewCodingAnswer = useAdminStore((s) => s.viewCodingAnswer)
  const openCodeModal = useAdminStore((s) => s.openCodeModal)
  const openHeatmapModal = useAdminStore((s) => s.openHeatmapModal)

  useEffect(() => {
    if (id) {
      selectCandidate(id)
    }
  }, [id, selectCandidate])

  if (!candidate) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center text-xs text-muted-foreground">
        <p>No candidate selected.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/admin/candidates')} className="mt-3">
          Back to All Candidates
        </Button>
      </div>
    )
  }

  const badge = STATUS_BADGES[candidate.status]
  const initials = candidate.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <div className="space-y-6 p-6">
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/admin/candidates')}
          className="gap-1.5 text-xs text-muted-foreground hover:text-foreground -ml-2"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to All Candidates</span>
        </Button>

        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
            badge.bg,
            badge.text,
          )}
        >
          <span className={cn('size-1.5 rounded-full', badge.dot)} />
          {candidate.status}
        </span>
      </div>

      {/* Candidate Information Card */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary shadow-inner">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">{candidate.name}</h2>
                <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">
                  {candidate.id}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground flex items-center gap-1.5">
                <Mail className="size-3" />
                <span>{candidate.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-muted/30 p-2.5 px-4 text-xs">
            <div>
              <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider block">
                Overall Score
              </span>
              <span className="text-lg font-bold text-foreground">{candidate.score}%</span>
            </div>
            <div className="h-7 w-px bg-border" />
            <div>
              <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider block">
                Completion
              </span>
              <span className="text-sm font-semibold text-foreground">
                {candidate.questionsAttempted} of {candidate.totalQuestions} Questions
              </span>
            </div>
          </div>
        </div>

        {/* Candidate Information Details Grid */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-3">
          <div>
            <span className="text-[11px] text-muted-foreground font-medium block">Assessment Assigned</span>
            <span className="mt-0.5 font-semibold text-foreground block">{candidate.assessmentName}</span>
          </div>

          <div>
            <span className="text-[11px] text-muted-foreground font-medium block flex items-center gap-1">
              <Clock className="size-3 text-muted-foreground" />
              <span>Assessment Duration</span>
            </span>
            <span className="mt-0.5 font-semibold text-foreground font-mono block">
              {candidate.assessmentDuration}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-muted-foreground font-medium block flex items-center gap-1">
              <Calendar className="size-3 text-muted-foreground" />
              <span>Submission Time</span>
            </span>
            <span className="mt-0.5 font-semibold text-foreground block">{candidate.submissionTime}</span>
          </div>
        </div>
      </div>

      {/* Question-wise Answers Section */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="border-b border-border p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-foreground">Question-wise Answers</h3>
              <p className="text-[11px] text-muted-foreground">
                Inspect code submissions and generate keystroke heatmaps for each individual question.
              </p>
            </div>
            <div className="text-[11px] text-muted-foreground">
              {candidate.questionsAttempted} / {candidate.totalQuestions} Questions Attempted
            </div>
          </div>
        </div>

        {/* Question-wise Answers Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Question</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Test Cases / Score</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {candidate.questions.map((q) => {
                const statusStyle = QUESTION_STATUS_STYLES[q.status]
                const langDef = Object.values(LANGUAGES).find((l) => l.id === q.language)
                const langLabel = langDef?.label ?? q.language.toUpperCase()
                const isSubmitted = q.status === 'Submitted'

                return (
                  <tr key={q.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3 font-semibold text-foreground">
                      <div className="flex items-center gap-2">
                        <Code2 className="size-3.5 text-primary" />
                        <span>{q.title}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3 font-mono text-[11px]">
                      <span className="rounded bg-secondary/80 px-2 py-0.5 font-medium text-secondary-foreground">
                        {langLabel}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          statusStyle.bg,
                        )}
                      >
                        {q.status}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-muted-foreground font-mono text-[11px]">
                      {q.score ?? '—'}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Heatmap Option per individual question (Design Decision) */}
                        {isSubmitted && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openHeatmapModal(candidate.id, q.id)}
                            className={cn(
                              'h-7 gap-1 text-[11px] border-border',
                              q.heatmapGenerated
                                ? 'bg-amber-500/10 text-amber-500 border-amber-500/30 hover:bg-amber-500/20'
                                : 'hover:bg-accent text-muted-foreground hover:text-foreground',
                            )}
                            title="Generate/View Heatmap for this question"
                          >
                            <Flame className={cn('size-3', q.heatmapGenerated ? 'text-amber-500' : 'text-amber-500')} />
                            <span>{q.heatmapGenerated ? 'Heatmap Ready' : 'Heatmap'}</span>
                          </Button>
                        )}

                        {/* View Code Action */}
                        <Button
                          variant={isSubmitted ? 'default' : 'secondary'}
                          size="sm"
                          onClick={() => {
                            if (isSubmitted) {
                              openCodeModal(candidate.id, q.id)
                            } else {
                              viewCodingAnswer(candidate.id, q.id)
                            }
                          }}
                          className="h-7 gap-1 px-2.5 text-xs"
                        >
                          <Eye className="size-3" />
                          <span>{isSubmitted ? 'View Code' : 'View'}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
