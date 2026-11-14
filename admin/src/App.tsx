import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AdminPanel } from '@/components/admin/AdminPanel'
import { CandidateDetailsView } from '@/components/admin/CandidateDetailsView'
import { CandidatesView } from '@/components/admin/CandidatesView'
import { CodingAnswersView } from '@/components/admin/CodingAnswersView'
import { DashboardView } from '@/components/admin/DashboardView'
import { GenerateHeatmapView } from '@/components/admin/GenerateHeatmapView'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AdminPanel />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/candidates" element={<CandidatesView />} />
          <Route path="/candidates/:id" element={<CandidateDetailsView />} />
          <Route path="/candidate-details" element={<CandidateDetailsView />} />
          <Route path="/coding-answers" element={<CodingAnswersView />} />
          <Route path="/generate-heatmap" element={<GenerateHeatmapView />} />

          {/* Also accept /admin/* if prefixed */}
          <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<DashboardView />} />
          <Route path="/admin/candidates" element={<CandidatesView />} />
          <Route path="/admin/candidates/:id" element={<CandidateDetailsView />} />
          <Route path="/admin/candidate-details" element={<CandidateDetailsView />} />
          <Route path="/admin/coding-answers" element={<CodingAnswersView />} />
          <Route path="/admin/generate-heatmap" element={<GenerateHeatmapView />} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
