import { useState } from 'react'
import {
  CheckCircle2,
  Flame,
  Info,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { LANGUAGES } from '@/config/languages'
import { cn } from '@/lib/utils'
import { useAdminStore } from '@/store/adminStore'

export function HeatmapModal() {
  const modal = useAdminStore((s) => s.heatmapModal)
  const closeModal = useAdminStore((s) => s.closeHeatmapModal)
  const candidates = useAdminStore((s) => s.candidates)
  const generateHeatmapForQuestion = useAdminStore((s) => s.generateHeatmapForQuestion)

  const [isGenerating, setIsGenerating] = useState(false)

  if (!modal.isOpen || !modal.candidateId || !modal.questionId) return null

  const candidate = candidates.find((c) => c.id === modal.candidateId)
  const question = candidate?.questions.find((q) => q.id === modal.questionId)

  if (!candidate || !question) return null

  const langDef = Object.values(LANGUAGES).find((l) => l.id === question.language)
  const langLabel = langDef?.label ?? question.language.toUpperCase()
  const isGenerated = !!question.heatmapGenerated

  async function handleGenerate() {
    if (!candidate || !question) return
    setIsGenerating(true)
    await generateHeatmapForQuestion(candidate.id, question.id)
    setIsGenerating(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border bg-chrome px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-md bg-amber-500/10 text-amber-500">
              <Flame className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">Heatmap Generator</h3>
                <span className="rounded-full bg-amber-500/10 border border-amber-500/20 px-2 py-0.2 text-[10px] font-semibold text-amber-500">
                  Individual Question
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Target Question Card */}
          <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-foreground">{question.title}</span>
                <span className="rounded bg-secondary px-1.5 py-0.2 font-mono text-[10.5px] font-semibold text-secondary-foreground">
                  {langLabel}
                </span>
              </div>
              <span className="text-xs font-semibold text-muted-foreground">{candidate.name} ({candidate.id})</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Assessment: {candidate.assessmentName} · Status: <strong>{question.status}</strong>
            </p>
          </div>

          {/* Telemetry Stats Grid */}
          <div className="grid grid-cols-3 gap-2.5 text-xs text-center">
            <div className="rounded-lg border border-border/80 bg-card p-2.5">
              <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                Keystrokes
              </span>
              <span className="text-sm font-bold text-foreground font-mono">
                {question.keystrokesCount?.toLocaleString() ?? 0}
              </span>
            </div>
            <div className="rounded-lg border border-border/80 bg-card p-2.5">
              <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                Time Spent
              </span>
              <span className="text-sm font-bold text-foreground font-mono">
                {question.timeSpent ?? '0 mins'}
              </span>
            </div>
            <div className="rounded-lg border border-border/80 bg-card p-2.5">
              <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                Status
              </span>
              <span className={cn('text-xs font-semibold block', isGenerated ? 'text-emerald-500' : 'text-amber-500')}>
                {isGenerated ? 'Ready' : 'Pending Request'}
              </span>
            </div>
          </div>

          {/* Generator Action Box */}
          <div className="rounded-lg border border-dashed border-border bg-muted/20 p-5 text-center">
            {!isGenerated && !isGenerating && (
              <div className="max-w-md mx-auto space-y-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-amber-500/10 text-amber-500 mx-auto">
                  <Flame className="size-5" />
                </div>
                <h4 className="text-xs font-bold text-foreground">
                  Generate Heatmap for "{question.title}"
                </h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Generate the keystroke density and pause timeline for this specific answer. Heatmaps are generated only on admin request to conserve processing resources.
                </p>
                <Button
                  variant="default"
                  onClick={handleGenerate}
                  className="gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-4 h-8"
                >
                  <Flame className="size-3.5" />
                  <span>Generate Heatmap</span>
                </Button>
              </div>
            )}

            {isGenerating && (
              <div className="max-w-md mx-auto space-y-2.5 py-3">
                <Loader2 className="size-7 animate-spin text-amber-500 mx-auto" />
                <h4 className="text-xs font-semibold text-foreground">
                  Generating Keystroke Heatmap for {question.title}…
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  Processing candidate editor telemetry and pause intervals.
                </p>
              </div>
            )}

            {isGenerated && !isGenerating && (
              <div className="space-y-3 text-left">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                    <CheckCircle2 className="size-3.5" />
                    <span>Heatmap Generated for "{question.title}"</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleGenerate}
                    className="h-6 gap-1 text-[10.5px] text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-2.5" />
                    <span>Regenerate</span>
                  </Button>
                </div>

                {/* Simulated Heatmap Density Bar */}
                <div>
                  <span className="text-[10px] font-semibold text-muted-foreground block mb-1.5">
                    Activity & Pause Spectrum:
                  </span>
                  <div className="h-14 w-full rounded border border-border bg-[#181818] p-2 flex flex-col justify-between">
                    <div className="flex items-center gap-0.5 h-6 w-full">
                      <div className="h-full w-[15%] rounded-xs bg-emerald-500/80" title="Setup" />
                      <div className="h-full w-[10%] rounded-xs bg-amber-500/80" title="Edit" />
                      <div className="h-full w-[25%] rounded-xs bg-emerald-500/90" title="Core logic" />
                      <div className="h-full w-[8%] rounded-xs bg-blue-500/70" title="Thinking pause" />
                      <div className="h-full w-[22%] rounded-xs bg-emerald-500/85" title="Debugging" />
                      <div className="h-full w-[20%] rounded-xs bg-emerald-500/95" title="Final tests" />
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-[#858585] font-mono">
                      <span>0:00</span>
                      <span>{question.timeSpent ?? 'Submission'}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded border border-border bg-card p-2 text-[11px] text-muted-foreground flex items-center gap-2">
                  <Info className="size-3.5 shrink-0 text-primary" />
                  <span>
                    Heatmap generated for this individual question. Full interactive telemetry canvas will render keystroke-level diffs once the visualizer plugin is linked.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border bg-muted/20 p-3 px-4 flex justify-end">
          <Button variant="secondary" size="sm" onClick={closeModal} className="h-7 text-xs">
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}
