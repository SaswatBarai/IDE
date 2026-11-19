export type CandidateStatus = 'Completed' | 'In Progress' | 'Needs Review' | 'Reviewed'

export type QuestionSubmissionStatus = 'Submitted' | 'In Progress' | 'Not attempted'

export interface QuestionAnswer {
  id: string
  title: string
  language: string
  status: QuestionSubmissionStatus
  score?: string | number
  code?: string
  submittedAt?: string
  timeSpent?: string
  durationMinutes?: number
  testCasesPassed?: number
  totalTestCases?: number
  keystrokesCount?: number
  heatmapGenerated?: boolean
  hasKeystrokeTelemetry?: boolean
  telemetrySummary?: {
    totalKeystrokes: number
    editPasses: number
    idleTimeSeconds: number
    runsCount: number
    pasteEvents: number
  }
}

export interface Candidate {
  id: string
  name: string
  email: string
  avatarUrl?: string | null
  assessmentId?: string
  assessmentName: string
  assignedAt?: string
  duration?: string
  assessmentDuration?: string
  submissionTime?: string
  submittedAt?: string
  status: CandidateStatus
  score: number // percentage e.g. 88
  questionsAttempted: number
  totalQuestions: number
  questions: QuestionAnswer[]
  notes?: string
}

export type AdminNavTab =
  | 'dashboard'
  | 'candidates'
  | 'candidate-details'
  | 'coding-answers'
  | 'generate-heatmap'

// --- Heatmap Telemetry Types ---
export type LineActivityLevel = 'low' | 'medium' | 'high'

export interface LineActivityTelemetry {
  lineNumber: number
  code: string
  activityLevel: LineActivityLevel
  timeSpentSeconds: number
  timeSpentFormatted: string
  editsCount: number
  visitsCount: number
}

export interface CursorHeatmapSection {
  id: string
  rangeLabel: string // e.g. "Lines 1–5"
  startLine: number
  endLine: number
}

export interface CursorHeatmapInterval {
  id: string
  intervalLabel: string // e.g. "0–5", "5–10"
  startMinute: number
  endMinute: number
}

export interface CursorHeatmapCell {
  sectionId: string
  intervalId: string
  cursorVisits: number
  edits: number
  intensity: 0 | 1 | 2 | 3 | 4 // 0: empty, 1: low, 2: mid-low, 3: medium, 4: high
}

export interface CursorMovementData {
  sections: CursorHeatmapSection[]
  intervals: CursorHeatmapInterval[]
  matrix: Record<string, Record<string, CursorHeatmapCell>> // [sectionId][intervalId]
  totalCursorVisits: number
  mostActiveSection: string
  peakInterval: string
}

export interface SessionTimelineInterval {
  timeRange: string // e.g. "10:00–10:05"
  minuteRange: string // e.g. "0–5m"
  activityLevel: 'High' | 'Medium' | 'Low' | 'Idle'
  activityPercentage: number // 0-100
  description: string
  keystrokes: number
  edits: number
  cursorMoves: number
  keyAction?: string
}

export interface QuestionHeatmapData {
  questionId: string
  questionTitle: string
  candidateId: string
  candidateName: string
  sessionDurationMinutes: number
  startTimeFormatted: string
  lineActivity: LineActivityTelemetry[]
  cursorMovement: CursorMovementData
  timeline: SessionTimelineInterval[]
  summary: {
    totalCursorVisits: number
    mostActiveSection: string
    highActivityLinesCount: number
    totalKeystrokes: number
    activeCodingMinutes: number
  }
}

