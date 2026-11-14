import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { refreshExecutionStatus } from '@/actions/ideActions'
import { bootstrapWorkspace } from '@/actions/workspaceActions'
import { AdminPanel } from '@/components/admin/AdminPanel'
import { CandidateDetailsView } from '@/components/admin/CandidateDetailsView'
import { CandidatesView } from '@/components/admin/CandidatesView'
import { CodingAnswersView } from '@/components/admin/CodingAnswersView'
import { DashboardView } from '@/components/admin/DashboardView'
import { GenerateHeatmapView } from '@/components/admin/GenerateHeatmapView'
import { LoginPage } from '@/components/auth/LoginPage'
import { IdeShell } from '@/components/layout/IdeShell'
import { TooltipProvider } from '@/components/ui/tooltip'
import { initMonaco } from '@/editor/monacoSetup'
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { initAuth, useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'

let bootPromise: Promise<unknown> | null = null
/** Idempotent (StrictMode runs effects twice in development). */
const boot = () => (bootPromise ??= Promise.all([initMonaco(), bootstrapWorkspace()]))

type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string }

export default function App() {
  const [state, setState] = useState<BootState>({ status: 'loading' })
  const theme = useUiStore((s) => s.theme)
  const session = useAuthStore((s) => s.session)
  const authLoading = useAuthStore((s) => s.loading)

  useGlobalShortcuts()
  useUnsavedChangesGuard()

  // Keep the application theme (CSS tokens) in sync; the Monaco theme follows via props.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    let cancelled = false
    initAuth()
    boot().then(
      () => !cancelled && setState({ status: 'ready' }),
      (error: unknown) =>
        !cancelled && setState({ status: 'error', message: error instanceof Error ? error.message : String(error) }),
    )
    return () => {
      cancelled = true
    }
  }, [])

  // The execution API requires a signed-in user, so ask for its status once we have one.
  const userId = session?.user.id
  useEffect(() => {
    if (userId) void refreshExecutionStatus()
  }, [userId])

  // Entry gate: there is no guest access. Until someone signs in, only the
  // full-window login page is shown. The editor keeps booting behind it.
  if (!authLoading && !session) {
    return <LoginPage />
  }

  if (authLoading || state.status === 'loading') {
    return <div className="h-full bg-background" aria-busy="true" />
  }

  if (state.status === 'error') {
    return (
      <div className="flex h-full items-center justify-center bg-background p-6 text-sm">
        <div className="max-w-md">
          <p className="font-medium text-destructive">The editor failed to start.</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">{state.message}</p>
        </div>
      </div>
    )
  }

  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          {/* Student IDE Route (http://localhost:5173/student) */}
          <Route path="/student/*" element={<IdeShell />} />
          <Route path="/student" element={<IdeShell />} />

          {/* Admin Evaluation Portal Routes (http://localhost:5173/admin) */}
          <Route path="/admin" element={<AdminPanel />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardView />} />
            <Route path="candidates" element={<CandidatesView />} />
            <Route path="candidates/:id" element={<CandidateDetailsView />} />
            <Route path="candidate-details" element={<CandidateDetailsView />} />
            <Route path="coding-answers" element={<CodingAnswersView />} />
            <Route path="generate-heatmap" element={<GenerateHeatmapView />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>

          {/* Default entry redirects to /student */}
          <Route path="/" element={<Navigate to="/student" replace />} />
          <Route path="*" element={<Navigate to="/student" replace />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  )
}
