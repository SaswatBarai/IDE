import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock,
  Code2,
  Flame,
  Loader2,
} from 'lucide-react'

import { QuestionHeatmapViewer } from '@/components/admin/heatmap/QuestionHeatmapViewer'
import { Button } from '@/components/ui/button'
import { LANGUAGES } from '@/config/languages'
import { generateQuestionHeatmapData } from '@/data/heatmapTelemetry'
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

  const heatmapData = useMemo(() => {
    if (!candidate || !question) return null
    return generateQuestionHeatmapData(candidate, question)
  }, [candidate, question])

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
          <h2 className="text-xl font-bold tracking-tight text-foreground">Candidate Coding Heatmap</h2>
          <span className="rounded-full bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-500">
            On-Demand Per Question
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Inspect line-wise coding activity, 2D cursor movement grid across 5-minute intervals, and chronological session pacing.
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

        <div className="flex items-center gap-2">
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

          {!isGenerated && (
            <Button
              variant="default"
              size="sm"
              onClick={handleGenerate}
              disabled={question.status === 'Not attempted' || isGenerating}
              className="h-8 gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-3.5"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Generating…</span>
                </>
              ) : (
                <>
                  <Flame className="size-3.5" />
                  <span>Generate Heatmap</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* When generating, show animated status card */}
      {isGenerating && (
        <div className="rounded-xl border border-border bg-card p-10 text-center shadow-sm">
          <div className="max-w-md mx-auto space-y-3">
            <Loader2 className="size-8 animate-spin text-amber-500 mx-auto" />
            <h4 className="text-sm font-bold text-foreground">
              Extracting Keystroke & Cursor Telemetry for {question.title}…
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Synthesizing edit passes, AST mutations, cursor dwell intervals, and pause duration timelines.
            </p>
          </div>
        </div>
      )}

      {/* If NOT generated yet and not generating, show preview card prompting admin to generate */}
      {!isGenerated && !isGenerating && (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                <Clock className="size-3.5 text-muted-foreground" />
                <span>Heatmap Not Generated Yet</span>
              </span>
            </div>
          </div>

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
                Tab Switches
              </span>
              <span className="mt-1 text-base font-bold text-foreground block font-mono">
                0 detected
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-dashed border-border bg-muted/20 p-8 text-center">
            <div className="max-w-md mx-auto space-y-3">
              <div className="flex size-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mx-auto">
                <Flame className="size-6" />
              </div>
              <h4 className="text-sm font-bold text-foreground">
                Generate Heatmap for "{question.title}"
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Heatmaps are generated strictly on admin request to conserve processing resources.
                Clicking generate will construct:
              </p>
              <ul className="text-xs text-muted-foreground space-y-1 text-left list-disc list-inside max-w-xs mx-auto">
                <li><strong className="text-foreground">A. Line-Wise Coding Activity:</strong> Green/Yellow/Red lines</li>
                <li><strong className="text-foreground">B. Cursor Movement Heatmap:</strong> 2D session grid</li>
                <li><strong className="text-foreground">C. Session Activity Timeline:</strong> Active vs pause intervals</li>
              </ul>
              <Button
                variant="default"
                onClick={handleGenerate}
                disabled={question.status === 'Not attempted'}
                className="mt-2 gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-5 h-9"
              >
                <Flame className="size-4" />
                <span>Generate Heatmap for this Question</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Once generated, render the complete interactive Heatmap Visualizer */}
      {isGenerated && !isGenerating && heatmapData && (
        <QuestionHeatmapViewer
          heatmapData={heatmapData}
          candidate={candidate}
          question={question}
          onRegenerate={handleGenerate}
        />
      )}
    </div>
  )
}
