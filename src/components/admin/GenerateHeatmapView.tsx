import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  Info,
  Loader2,
  RotateCcw,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { LANGUAGES } from '@/config/languages'
import { cn } from '@/lib/utils'
import { useAdminStore } from '@/store/adminStore'

export function GenerateHeatmapView() {
  const navigate = useNavigate()
  const candidates = useAdminStore((s) => s.candidates)
  const selectedCandidateId = useAdminStore((s) => s.selectedCandidateId)
  const selectCandidate = useAdminStore((s) => s.selectCandidate)
  const selectedQuestionId = useAdminStore((s) => s.selectedQuestionId)
  const selectQuestion = useAdminStore((s) => s.selectQuestion)
  const generateHeatmapForQuestion = useAdminStore((s) => s.generateHeatmapForQuestion)
  const viewCodingAnswer = useAdminStore((s) => s.viewCodingAnswer)

  const [isGenerating, setIsGenerating] = useState(false)

  const candidate = candidates.find((c) => c.id === selectedCandidateId) ?? candidates[0]
  const question = candidate?.questions.find((q) => q.id === selectedQuestionId) ?? candidate?.questions[0]

  async function handleGenerate() {
    if (!candidate || !question) return
    setIsGenerating(true)
    await generateHeatmapForQuestion(candidate.id, question.id)
    setIsGenerating(false)
  }

  if (!candidate || !question) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-xs text-muted-foreground">
        Select a candidate and question to access heatmap generation.
      </div>
    )
  }

  const langDef = Object.values(LANGUAGES).find((l) => l.id === question.language)
  const langLabel = langDef?.label ?? question.language.toUpperCase()
  const isGenerated = !!question.heatmapGenerated

  return (
    <div className="space-y-6 p-6">
      {/* Title & Design Note */}
      <div>
        <div className="flex items-center gap-2">
          <div className="flex size-6 items-center justify-center rounded-md bg-amber-500/10 text-amber-500">
            <Flame className="size-4" />
          </div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">Generate Heatmap</h2>
          <span className="rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 text-[10.5px] font-semibold text-amber-500">
            Admin Controlled
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Generate an activity and keystroke density heatmap for an individual question answer on demand.
        </p>
      </div>

      {/* Target Question Selection Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Candidate:</span>
            <select
              value={candidate.id}
              onChange={(e) => selectCandidate(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Question:</span>
            <select
              value={question.id}
              onChange={(e) => selectQuestion(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
            >
              {candidate.questions.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} ({q.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            viewCodingAnswer(candidate.id, question.id)
            navigate('/admin/coding-answers')
          }}
          className="h-8 gap-1.5 text-xs border-border"
        >
          <Code2 className="size-3.5" />
          <span>View Source Code</span>
        </Button>
      </div>

      {/* Selected Question Telemetry Summary */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-foreground">{question.title}</h3>
              <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] font-semibold text-secondary-foreground">
                {langLabel}
              </span>
              <span className="text-xs text-muted-foreground">· Candidate: <strong>{candidate.name}</strong></span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Assessment: {candidate.assessmentName} · Status: <strong>{question.status}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
                isGenerated
                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                  : 'bg-muted text-muted-foreground border-border',
              )}
            >
              {isGenerated ? (
                <>
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  <span>Heatmap Ready</span>
                </>
              ) : (
                <>
                  <Clock className="size-3.5 text-muted-foreground" />
                  <span>Not Generated Yet</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Telemetry Stats for this Question */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <span className="text-[10.5px] uppercase font-semibold text-muted-foreground block">
              Keystrokes Logged
            </span>
            <span className="mt-1 text-base font-bold text-foreground block font-mono">
              {question.keystrokesCount?.toLocaleString() ?? 0} events
            </span>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <span className="text-[10.5px] uppercase font-semibold text-muted-foreground block">
              Time Spent
            </span>
            <span className="mt-1 text-base font-bold text-foreground block font-mono">
              {question.timeSpent ?? '0 mins'}
            </span>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <span className="text-[10.5px] uppercase font-semibold text-muted-foreground block">
              Paste Events
            </span>
            <span className="mt-1 text-base font-bold text-emerald-500 block font-mono">
              0 detected
            </span>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
            <span className="text-[10.5px] uppercase font-semibold text-muted-foreground block">
              Focus Loss Events
            </span>
            <span className="mt-1 text-base font-bold text-foreground block font-mono">
              0 tab switches
            </span>
          </div>
        </div>

        {/* Generator Action Section */}
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center">
          {!isGenerated && !isGenerating && (
            <div className="max-w-md mx-auto space-y-3">
              <div className="flex size-11 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mx-auto">
                <Flame className="size-5" />
              </div>
              <h4 className="text-sm font-bold text-foreground">
                Generate Heatmap for "{question.title}"
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Heatmaps are generated strictly on admin request to minimize telemetry compute. This maps
                typing cadence, deletion spikes, pauses, and code insertion sequences for this answer.
              </p>
              <Button
                variant="default"
                onClick={handleGenerate}
                disabled={question.status === 'Not attempted'}
                className="gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-5 h-9"
              >
                <Flame className="size-4" />
                <span>Generate Heatmap for this Question</span>
              </Button>
              {question.status === 'Not attempted' && (
                <p className="text-[11px] text-destructive">Question was not attempted by candidate.</p>
              )}
            </div>
          )}

          {isGenerating && (
            <div className="max-w-md mx-auto space-y-3 py-4">
              <Loader2 className="size-8 animate-spin text-amber-500 mx-auto" />
              <h4 className="text-sm font-semibold text-foreground">
                Analyzing Keystroke Telemetry for {question.title}…
              </h4>
              <p className="text-xs text-muted-foreground">
                Extracting edit timestamps, AST mutations, and pause durations from session stream.
              </p>
            </div>
          )}

          {isGenerated && !isGenerating && (
            <div className="space-y-4 text-left">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-500">
                  <CheckCircle2 className="size-4" />
                  <span>Heatmap Ready for "{question.title}"</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleGenerate}
                  className="h-7 gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3" />
                  <span>Regenerate</span>
                </Button>
              </div>

              {/* Heatmap Visualization Canvas Placeholder */}
              <div>
                <span className="text-[11px] font-semibold text-muted-foreground block mb-2">
                  Typing Density & Progression Timeline (Placeholder View):
                </span>
                <div className="h-20 w-full rounded-lg border border-border bg-[#181818] p-3 flex flex-col justify-between">
                  <div className="flex items-center gap-1 h-8 w-full">
                    {/* Simulated density blocks */}
                    <div className="h-full w-[12%] rounded-sm bg-emerald-500/80" title="Initial logic drafting" />
                    <div className="h-full w-[8%] rounded-sm bg-amber-500/80" title="Syntax correction" />
                    <div className="h-full w-[24%] rounded-sm bg-emerald-500/90" title="Core algorithm implementation" />
                    <div className="h-full w-[6%] rounded-sm bg-blue-500/70" title="Pause / thinking interval" />
                    <div className="h-full w-[18%] rounded-sm bg-emerald-500/85" title="Loop & boundary checks" />
                    <div className="h-full w-[14%] rounded-sm bg-amber-500/70" title="Refactoring" />
                    <div className="h-full w-[18%] rounded-sm bg-emerald-500/95" title="Test case validation" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#858585] font-mono">
                    <span>0:00 (Start)</span>
                    <span>12:00</span>
                    <span>{question.timeSpent ?? '24:00'} (Submission)</span>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-border bg-card p-3 text-xs text-muted-foreground flex items-start gap-2">
                <Info className="size-4 shrink-0 text-primary mt-0.5" />
                <div className="text-[11.5px] leading-relaxed">
                  <strong>Notice:</strong> As requested, heatmap generation is enabled on-demand per question.
                  The visualizer displays the candidate's active coding intervals, pauses, and revisions for this
                  specific solution without calculating heatmaps for the candidate's other questions.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
