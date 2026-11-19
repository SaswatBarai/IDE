import { create } from 'zustand'

import { INITIAL_CANDIDATES } from '@/data/mockAdminData'
import type { AdminNavTab, Candidate, QuestionAnswer } from '@/types/admin'

interface AdminState {
  currentTab: AdminNavTab
  candidates: Candidate[]
  isLoading: boolean
  error: string | null
  selectedCandidateId: string
  selectedQuestionId: string
  searchQuery: string
  statusFilter: string
  assessmentFilter: string

  // Quick modals
  codeViewerModal: {
    isOpen: boolean
    candidateId: string | null
    questionId: string | null
  }
  heatmapModal: {
    isOpen: boolean
    candidateId: string | null
    questionId: string | null
    isGenerating: boolean
  }

  // Actions
  fetchCandidates: () => Promise<void>
  createCandidate: (name: string, email: string) => Promise<boolean>
  setTab: (tab: AdminNavTab) => void
  selectCandidate: (candidateId: string) => void
  selectQuestion: (questionId: string) => void
  viewCandidate: (candidateId: string) => void
  viewCodingAnswer: (candidateId: string, questionId: string) => void
  openHeatmapForQuestion: (candidateId: string, questionId: string) => void
  generateHeatmapForQuestion: (candidateId: string, questionId: string) => Promise<void>
  setSearchQuery: (query: string) => void
  setStatusFilter: (filter: string) => void
  setAssessmentFilter: (filter: string) => void

  openCodeModal: (candidateId: string, questionId: string) => void
  closeCodeModal: () => void
  openHeatmapModal: (candidateId: string, questionId: string) => void
  closeHeatmapModal: () => void

  // Selectors / Helpers
  getSelectedCandidate: () => Candidate | undefined
  getSelectedQuestion: () => QuestionAnswer | undefined
}

export const useAdminStore = create<AdminState>()((set, get) => ({
  currentTab: 'dashboard',
  candidates: INITIAL_CANDIDATES,
  isLoading: false,
  error: null,
  selectedCandidateId: INITIAL_CANDIDATES[0].id,
  selectedQuestionId: INITIAL_CANDIDATES[0].questions[0].id,
  searchQuery: '',
  statusFilter: 'all',
  assessmentFilter: 'all',

  fetchCandidates: async () => {
    set({ isLoading: true, error: null })
    try {
      const res = await fetch('/api/v1/admin/candidates')
      if (!res.ok) {
        throw new Error(`Failed to load: ${res.statusText}`)
      }
      const data = await res.json()
      if (Array.isArray(data.candidates) && data.candidates.length > 0) {
        const firstCand = data.candidates[0]
        const firstQ = firstCand.questions?.[0]?.id ?? ''
        set({
          candidates: data.candidates,
          selectedCandidateId: firstCand.id,
          selectedQuestionId: firstQ,
          isLoading: false,
        })
      } else {
        // If database has 0 candidates, show empty array
        set({
          candidates: [],
          selectedCandidateId: '',
          selectedQuestionId: '',
          isLoading: false,
        })
      }
    } catch (err) {
      // If error or offline, fallback safely
      set({
        error: err instanceof Error ? err.message : 'Error fetching candidates',
        isLoading: false,
      })
    }
  },

  createCandidate: async (name: string, email: string) => {
    try {
      const res = await fetch('/api/v1/admin/candidates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email }),
      })
      if (!res.ok) return false
      await get().fetchCandidates()
      return true
    } catch {
      return false
    }
  },

  codeViewerModal: {
    isOpen: false,
    candidateId: null,
    questionId: null,
  },
  heatmapModal: {
    isOpen: false,
    candidateId: null,
    questionId: null,
    isGenerating: false,
  },

  setTab: (currentTab) => set({ currentTab }),

  selectCandidate: (selectedCandidateId) => {
    const candidate = get().candidates.find((c) => c.id === selectedCandidateId)
    const firstQ = candidate?.questions[0]?.id ?? get().selectedQuestionId
    set({ selectedCandidateId, selectedQuestionId: firstQ })
  },

  selectQuestion: (selectedQuestionId) => set({ selectedQuestionId }),

  viewCandidate: (selectedCandidateId) => {
    const candidate = get().candidates.find((c) => c.id === selectedCandidateId)
    const firstQ = candidate?.questions[0]?.id ?? get().selectedQuestionId
    set({
      selectedCandidateId,
      selectedQuestionId: firstQ,
      currentTab: 'candidate-details',
    })
  },

  viewCodingAnswer: (candidateId, questionId) => {
    set({
      selectedCandidateId: candidateId,
      selectedQuestionId: questionId,
      currentTab: 'coding-answers',
    })
  },

  openHeatmapForQuestion: (candidateId, questionId) => {
    set({
      selectedCandidateId: candidateId,
      selectedQuestionId: questionId,
      currentTab: 'generate-heatmap',
    })
  },

  generateHeatmapForQuestion: async (candidateId, questionId) => {
    // Set generating state
    set((s) => ({
      heatmapModal: { ...s.heatmapModal, isGenerating: true },
    }))

    // Simulate analysis processing (1.2 seconds)
    await new Promise((res) => setTimeout(res, 1200))

    set((state) => {
      const updated = state.candidates.map((c) => {
        if (c.id !== candidateId) return c
        return {
          ...c,
          questions: c.questions.map((q) => {
            if (q.id !== questionId) return q
            return {
              ...q,
              heatmapGenerated: true,
              heatmapRequestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          }),
        }
      })
      return {
        candidates: updated,
        heatmapModal: { ...state.heatmapModal, isGenerating: false },
      }
    })
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setAssessmentFilter: (assessmentFilter) => set({ assessmentFilter }),

  openCodeModal: (candidateId, questionId) =>
    set({
      codeViewerModal: {
        isOpen: true,
        candidateId,
        questionId,
      },
    }),

  closeCodeModal: () =>
    set({
      codeViewerModal: {
        isOpen: false,
        candidateId: null,
        questionId: null,
      },
    }),

  openHeatmapModal: (candidateId, questionId) =>
    set({
      heatmapModal: {
        isOpen: true,
        candidateId,
        questionId,
        isGenerating: false,
      },
    }),

  closeHeatmapModal: () =>
    set({
      heatmapModal: {
        isOpen: false,
        candidateId: null,
        questionId: null,
        isGenerating: false,
      },
    }),

  getSelectedCandidate: () => {
    const { candidates, selectedCandidateId } = get()
    return candidates.find((c) => c.id === selectedCandidateId) ?? candidates[0]
  },

  getSelectedQuestion: () => {
    const candidate = get().getSelectedCandidate()
    if (!candidate) return undefined
    return candidate.questions.find((q) => q.id === get().selectedQuestionId) ?? candidate.questions[0]
  },
}))
