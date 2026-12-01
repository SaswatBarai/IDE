import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { codingActivitySchema, type CodingActivity } from '../../types/activity.js'

/** Recorded activity, one entry per submission. */
export interface ActivityStore {
  save(submissionId: string, activity: CodingActivity): Promise<void>
  load(submissionId: string): Promise<CodingActivity | null>
  has(submissionId: string): boolean
}

/** `server/data/activity`, whether running from `src` or `dist`. */
export const DEFAULT_ACTIVITY_DIR = fileURLToPath(new URL('../../../data/activity', import.meta.url))

const SAFE_ID = /^[A-Za-z0-9-]{1,64}$/

/**
 * Keeps each submission's activity as a JSON file on this computer, so no
 * database change is needed. Replace with a database table before running more
 * than one server.
 */
export class FileActivityStore implements ActivityStore {
  constructor(private readonly directory: string = DEFAULT_ACTIVITY_DIR) {}

  async save(submissionId: string, activity: CodingActivity): Promise<void> {
    const file = this.fileFor(submissionId)
    if (!file) throw new Error('Unsupported submission id')
    await mkdir(this.directory, { recursive: true })
    await writeFile(file, JSON.stringify(activity), 'utf8')
  }

  async load(submissionId: string): Promise<CodingActivity | null> {
    const file = this.fileFor(submissionId)
    if (!file || !existsSync(file)) return null
    const parsed = codingActivitySchema.safeParse(JSON.parse(await readFile(file, 'utf8')))
    return parsed.success ? parsed.data : null
  }

  has(submissionId: string): boolean {
    const file = this.fileFor(submissionId)
    return file !== null && existsSync(file)
  }

  /** Null for anything that is not a plain id, so a request can never name another path. */
  private fileFor(submissionId: string): string | null {
    return SAFE_ID.test(submissionId) ? path.join(this.directory, `${submissionId}.json`) : null
  }
}
