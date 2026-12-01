import type { HttpClient } from '@/services/api/httpClient'
import type { CodingActivity } from '@/services/contracts'
import type { Candidate } from '@/types/admin'

/** Admin API. */
export interface AdminService {
  listCandidates(): Promise<Candidate[]>
  createCandidate(name: string, email: string): Promise<void>
  /** The activity recorded for a submission; fails when none was. */
  getActivity(submissionId: string): Promise<CodingActivity>
}

export function createHttpAdminService(http: HttpClient): AdminService {
  return {
    async listCandidates() {
      const data = await http.get<{ candidates?: Candidate[] }>('/admin/candidates')
      return Array.isArray(data.candidates) ? data.candidates : []
    },
    async createCandidate(name, email) {
      await http.post('/admin/candidates', { name, email })
    },
    async getActivity(submissionId) {
      const path = `/admin/submissions/${encodeURIComponent(submissionId)}/activity`
      return (await http.get<{ activity: CodingActivity }>(path)).activity
    },
  }
}
