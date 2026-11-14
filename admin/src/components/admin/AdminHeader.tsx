import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useAdminStore } from '@/store/adminStore'

export function AdminHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const selectedCandidate = useAdminStore((s) => s.getSelectedCandidate())

  let currentTabLabel = 'Dashboard'
  if (location.pathname.includes('/candidates/') || location.pathname.includes('/candidate-details')) {
    currentTabLabel = 'Candidate Details'
  } else if (location.pathname.includes('/candidates')) {
    currentTabLabel = 'All Candidates'
  } else if (location.pathname.includes('/coding-answers')) {
    currentTabLabel = 'Coding Answers'
  } else if (location.pathname.includes('/generate-heatmap')) {
    currentTabLabel = 'Generate Heatmap'
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-chrome px-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs">
        <span
          onClick={() => navigate('/dashboard')}
          className="cursor-pointer font-medium text-muted-foreground hover:text-foreground"
        >
          Admin Portal
        </span>
        <span className="text-muted-foreground/60">/</span>
        <span className="font-medium text-foreground">{currentTabLabel}</span>
        {currentTabLabel === 'Candidate Details' && selectedCandidate && (
          <>
            <span className="text-muted-foreground/60">/</span>
            <span className="font-semibold text-primary">{selectedCandidate.name}</span>
          </>
        )}
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-500" />
          <span>Role: System Evaluator</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => window.open('http://localhost:5173', '_blank')}
          className="h-8 gap-1.5 px-3 text-xs border-border bg-background hover:bg-accent font-medium shadow-2xs"
          title="Open Student IDE in a new tab"
        >
          <ArrowLeft className="size-3.5 text-primary" />
          <span>Student IDE (5173)</span>
        </Button>
      </div>
    </header>
  )
}
