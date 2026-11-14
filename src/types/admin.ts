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
