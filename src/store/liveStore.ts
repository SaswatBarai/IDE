import { create } from 'zustand'

import { services } from '@/services'
import type { LiveStudent } from '@/services/live/liveService'

export type LiveConnection = 'connecting' | 'live' | 'reconnecting'

interface LiveState {
  connection: LiveConnection
  students: Record<string, LiveStudent>
  selectedUserId: string | null
  select: (userId: string) => void
}

export const useLiveStore = create<LiveState>()((set) => ({
  connection: 'connecting',
  students: {},
  selectedUserId: null,
  select: (selectedUserId) => set({ selectedUserId }),
}))

/**
 * Keeps the live stream open (reconnecting with backoff) until the returned
 * function is called. `onSubmission` lets the caller refresh stored data.
 */
export function connectLive(onSubmission: () => void): () => void {
  const abort = new AbortController()
  let delay = 1000
  let timer: ReturnType<typeof setTimeout> | undefined

  async function run() {
    try {
      await services.live.subscribe((event) => {
        delay = 1000
        if (event.type === 'snapshot') {
          useLiveStore.setState({
            connection: 'live',
            students: Object.fromEntries(event.students.map((s) => [s.userId, s])),
          })
          // Anything submitted while disconnected is picked up here.
          onSubmission()
        } else if (event.type === 'student') {
          useLiveStore.setState((s) => ({ students: { ...s.students, [event.student.userId]: event.student } }))
        } else {
          onSubmission()
        }
      }, abort.signal)
    } catch {
      // Any failure is retried below.
    }
    if (abort.signal.aborted) return
    useLiveStore.setState({ connection: 'reconnecting' })
    timer = setTimeout(() => void run(), delay)
    delay = Math.min(delay * 2, 15_000)
  }

  useLiveStore.setState({ connection: 'connecting' })
  void run()
  return () => {
    abort.abort()
    clearTimeout(timer)
  }
}
