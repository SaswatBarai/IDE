import { useState } from 'react'
import { Activity, Sparkles } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { CursorHeatmapCell, CursorMovementData } from '@/types/admin'

interface Props {
  data: CursorMovementData
  questionTitle: string
  durationMinutes: number
}

export function CursorMovementGrid({ data, questionTitle, durationMinutes }: Props) {
  const [hoveredCell, setHoveredCell] = useState<{
    sectionLabel: string
    intervalLabel: string
    cell: CursorHeatmapCell
  } | null>(null)

  // Color mappings for square intensity
  const INTENSITY_STYLES: Record<number, { bg: string; border: string; glow: string }> = {
    0: {
      bg: 'bg-[#1e222a]/40 hover:bg-[#252b36]',
      border: 'border-[#2d3340]/50',
      glow: '',
    },
    1: {
      bg: 'bg-emerald-950/60 hover:bg-emerald-900/80',
      border: 'border-emerald-700/40',
      glow: 'text-emerald-400',
    },
    2: {
      bg: 'bg-emerald-700/60 hover:bg-emerald-600/80',
      border: 'border-emerald-600/60',
      glow: 'text-emerald-200',
    },
    3: {
      bg: 'bg-emerald-500 hover:bg-emerald-400',
      border: 'border-emerald-400',
      glow: 'text-white shadow-xs shadow-emerald-500/30',
    },
    4: {
      bg: 'bg-emerald-400 hover:bg-emerald-300',
      border: 'border-emerald-300',
      glow: 'text-black font-bold shadow-sm shadow-emerald-400/60',
    },
  }

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 border-b border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-500">
              <Activity className="size-3.5" />
            </span>
            <h4 className="text-sm font-bold text-foreground">B. Candidate Cursor Activity Heatmap</h4>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-500">
              Session Grid
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {questionTitle} · Session duration: {durationMinutes} minutes · Activity aggregated across 5-minute intervals.
          </p>
        </div>

        {/* Illustrative Notice Tag */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-500">
          <Sparkles className="size-3 text-amber-500" />
          <span>Illustrative · Mock data to demonstrate the layout</span>
        </div>
      </div>

      {/* Grid Canvas */}
      <div className="p-6 overflow-x-auto">
        <div className="min-w-[620px]">
          {/* Axis Header Info */}
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground mb-3 pb-2 border-b border-border/60">
            <span className="uppercase tracking-wider">Code sections ↓ / Time →</span>
            <span className="font-mono text-primary">5-minute intervals (minutes elapsed)</span>
          </div>

          {/* Table Matrix */}
          <table className="w-full border-separate border-spacing-2 text-xs">
            <thead>
              <tr>
                <th className="w-32 text-left font-mono text-[11.5px] font-semibold text-muted-foreground pb-2">
                  Section
                </th>
                {data.intervals.map((inter) => (
                  <th
                    key={inter.id}
                    className="text-center font-mono text-[11px] font-semibold text-muted-foreground pb-2"
                  >
                    {inter.intervalLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.sections.map((sec) => (
                <tr key={sec.id}>
                  {/* Vertical Axis (Section Label) */}
                  <td className="font-mono text-[11px] font-semibold text-foreground/90 whitespace-nowrap pr-3">
                    {sec.rangeLabel}
                  </td>

                  {/* Horizontal Matrix Squares */}
                  {data.intervals.map((inter) => {
                    const cell = data.matrix[sec.id]?.[inter.id] || {
                      sectionId: sec.id,
                      intervalId: inter.id,
                      cursorVisits: 0,
                      edits: 0,
                      intensity: 0,
                    }

                    const style = INTENSITY_STYLES[cell.intensity]

                    return (
                      <td key={inter.id} className="p-0 text-center">
                        <button
                          type="button"
                          onMouseEnter={() =>
                            setHoveredCell({
                              sectionLabel: sec.rangeLabel,
                              intervalLabel: `${inter.intervalLabel} mins`,
                              cell,
                            })
                          }
                          onMouseLeave={() => setHoveredCell(null)}
                          className={cn(
                            'relative mx-auto flex size-12 items-center justify-center rounded-lg border transition-all duration-150 cursor-pointer select-none',
                            style.bg,
                            style.border,
                            style.glow,
                            cell.intensity > 0 ? 'scale-100 hover:scale-105' : 'opacity-40 hover:opacity-75',
                          )}
                          title={`${sec.rangeLabel} (${inter.intervalLabel}m): ${cell.cursorVisits} cursor visits, ${cell.edits} edits`}
                        >
                          {cell.cursorVisits > 0 ? (
                            <span className="font-mono text-[11px] font-semibold">
                              {cell.cursorVisits}
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground/30">·</span>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Legend and Hover Inspector Bar */}
          <div className="mt-6 flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between text-xs">
            {/* Interactive Cell Inspector */}
            <div className="flex items-center gap-2">
              <span className="font-semibold text-muted-foreground">Inspector:</span>
              {hoveredCell ? (
                <div className="flex items-center gap-2 font-mono text-[11.5px] text-foreground">
                  <span className="font-semibold text-primary">{hoveredCell.sectionLabel}</span>
                  <span className="text-muted-foreground/60">@</span>
                  <span className="text-amber-500 font-semibold">{hoveredCell.intervalLabel}</span>
                  <span className="text-muted-foreground/40">→</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-500">
                    {hoveredCell.cell.cursorVisits} cursor visits
                  </span>
                  <span className="text-muted-foreground text-[10.5px]">
                    ({hoveredCell.cell.edits} edit passes)
                  </span>
                </div>
              ) : (
                <span className="text-muted-foreground text-[11px] italic">
                  Hover over any square to inspect recorded cursor visits and edits.
                </span>
              )}
            </div>

            {/* Intensity Scale Legend */}
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>Less</span>
              <div className="flex items-center gap-1">
                <span className="size-3.5 rounded bg-[#1e222a] border border-[#2d3340]/60" title="0 visits (empty)" />
                <span className="size-3.5 rounded bg-emerald-950 border border-emerald-700/50" title="1–10 visits" />
                <span className="size-3.5 rounded bg-emerald-700 border border-emerald-600" title="11–20 visits" />
                <span className="size-3.5 rounded bg-emerald-500 border border-emerald-400" title="21–30 visits" />
                <span className="size-3.5 rounded bg-emerald-400 border border-emerald-300 shadow-2xs" title="31+ visits (peak)" />
              </div>
              <span>More</span>
            </div>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards Requested by User */}
      <div className="grid grid-cols-1 border-t border-border bg-card sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
        {/* Total cursor visits */}
        <div className="p-4 text-center">
          <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground block">
            Total Cursor Visits
          </span>
          <div className="mt-1 flex items-baseline justify-center gap-1.5">
            <span className="text-2xl font-black font-mono text-emerald-500">
              {data.totalCursorVisits}
            </span>
            <span className="text-[11px] text-muted-foreground">recorded</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Aggregate cursor movements across entire session
          </p>
        </div>

        {/* Most active section */}
        <div className="p-4 text-center">
          <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground block">
            Most Active Section
          </span>
          <div className="mt-1 flex items-baseline justify-center gap-1.5">
            <span className="text-2xl font-black font-mono text-primary">
              {data.mostActiveSection}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Highest concentration of code revisions & logic editing
          </p>
        </div>

        {/* Peak Interval Window */}
        <div className="p-4 text-center">
          <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground block">
            Peak Activity Window
          </span>
          <div className="mt-1 flex items-baseline justify-center gap-1.5">
            <span className="text-2xl font-black font-mono text-amber-500">
              {data.peakInterval} min
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Window with greatest keystroke burst and cursor dwell
          </p>
        </div>
      </div>
    </div>
  )
}
