import type { Io } from './io.ts'
import type { Paths } from './paths.ts'

/** Which boundary a warning crossed. `same_context` means the model could already see the failure. */
export type Boundary = 'compaction' | 'session' | 'subagent' | 'same_context'

/** Which boundary a briefing was handed over at. */
export type BriefBoundary = 'subagent' | 'compaction'

/**
 * What a stats line records. `false_positive` means the warned call then succeeded,
 * while legacy `confirmed` events had no error comparison.
 * `briefed` means a note listing live failures was handed over at a boundary.
 * `resolved` means an agent said a remembered failure was fixed outside the repository,
 * and it was forgotten. `fixed` means a recorded failure succeeded and what changed in
 * between was kept. `retest_cleared` and `retest_failed` record the outcome of a retest
 * the user asked for from the pane; they never count towards the warning rates.
 */
export type StatKind =
  | 'warned' | 'succeeded' | 'false_positive' | 'confirmed' | 'same_error' | 'same_denial' | 'different_error' | 'unverified' | 'briefed' | 'resolved' | 'fixed'
  | 'retest_cleared' | 'retest_failed'

/** One line of the efficacy log. A briefing carries `hashes`; every other kind one `hash`. */
export interface StatEvent {
  t: string
  kind: StatKind
  hash?: string
  hashes?: string[]
  boundary?: Boundary
  reason?: string
  files?: number
  fixNote?: boolean
  /** The session a `warned` event was raised in. */
  sessionId?: string
}

/** Append one event. Never throws: losing a metric must not cost a session. */
export async function appendStat(io: Io, paths: Paths, event: Omit<StatEvent, 't'>): Promise<void> {
  try {
    await io.appendText(paths.stats, `${JSON.stringify({ ...event, t: io.now() })}\n`)
  } catch {
    // Best effort by design.
  }
}

/** Read the log, skipping any line that does not parse. */
export async function readStats(io: Io, paths: Paths): Promise<StatEvent[]> {
  try {
    const text = await io.readText(paths.stats)
    if (text === null) return []
    return text
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => {
        try {
          const parsed = JSON.parse(line)
          // Validate shape: must be object, not array, with required fields
          if (parsed === null || Array.isArray(parsed) || typeof parsed !== 'object') return null
          const { kind, hash, hashes } = parsed
          if (kind === 'briefed') {
            if (!Array.isArray(hashes) || !hashes.every((h: unknown) => typeof h === 'string')) return null
            return parsed as StatEvent
          }
          if (kind === 'resolved') {
            if (typeof hash !== 'string' || typeof parsed.reason !== 'string') return null
            return parsed as StatEvent
          }
          if (kind === 'fixed') {
            if (typeof hash !== 'string' || typeof parsed.files !== 'number') return null
            return parsed as StatEvent
          }
          if (typeof hash !== 'string') return null
          if (typeof kind !== 'string' || !['warned', 'succeeded', 'false_positive', 'confirmed', 'same_error', 'same_denial', 'different_error', 'unverified', 'retest_cleared', 'retest_failed'].includes(kind)) return null
          return parsed as StatEvent
        } catch {
          return null
        }
      })
      .filter((e): e is StatEvent => e !== null)
  } catch {
    return []
  }
}

/**
 * Which boundary this warning crossed.
 *
 * Ordered most to least specific. A `same_context` warning is one the model could
 * have answered from its own transcript, so a high share of those is the signal
 * that Cassandra is not earning its place.
 */
export function attributeBoundary(
  recorded: { sessionId: string; compactions: number; agentId?: string },
  current: { sessionId: string; compactions: number; agentId?: string },
): Boundary {
  if ((current.agentId ?? '') !== (recorded.agentId ?? '')) return 'subagent'
  if (current.sessionId !== recorded.sessionId) return 'session'
  if (current.compactions > recorded.compactions) return 'compaction'
  return 'same_context'
}

/** Recorded outcomes and context boundaries. */
export interface WarningRates {
  warned: number
  confirmed: number
  denied: number
  different: number
  unverified: number
  succeeded: number
  /** Share of recorded outcomes that succeeded; 0 when none resolved. */
  successRate: number
  /** Share of warnings the model could already see in its own transcript; 0 when none. */
  sameContextRate: number
}

/** Count the warning outcomes in the log. Shared by `cassandra stats` and the pane. */
export function warningRates(events: StatEvent[]): WarningRates {
  const warned = events.filter((e) => e.kind === 'warned')
  const succeeded = events.filter((e) => e.kind === 'succeeded' || e.kind === 'false_positive').length
  const confirmed = events.filter((e) => e.kind === 'same_error').length
  const denied = events.filter((e) => e.kind === 'same_denial').length
  const different = events.filter((e) => e.kind === 'different_error').length
  const unverified = events.filter((e) => e.kind === 'confirmed' || e.kind === 'unverified').length
  const resolved = succeeded + confirmed + denied + different + unverified
  const sameContext = warned.filter((e) => e.boundary === 'same_context').length
  return {
    warned: warned.length,
    confirmed,
    denied,
    different,
    unverified,
    succeeded,
    successRate: resolved === 0 ? 0 : (succeeded / resolved) * 100,
    sameContextRate: warned.length === 0 ? 0 : (sameContext / warned.length) * 100,
  }
}

/** The counters the pane header shows. */
export interface PaneCounters {
  warnNow: number
  remembered: number
  warningsToday: number
  clearedByRetest: number
}

/** How many events of `kind` happened on the local calendar day of `nowIso`, by each event's `t`. */
export function countToday(events: StatEvent[], kind: StatKind, nowIso: string): number {
  const day = (iso: string): string => {
    const d = new Date(iso)
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
  }
  const today = day(nowIso)
  return events.filter((e) => e.kind === kind && day(e.t) === today).length
}
