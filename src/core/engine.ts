import { digestText, liveRecords } from './digest.ts'
import { warningText } from './describe.ts'
import { computeFix, dirtyHashes, fixSentence, readFix, writeFix } from './fixes.ts'
import { displayFor, executionOptions, fingerprint } from './fingerprint.ts'
import { stateStamp, unchanged } from './freshness.ts'
import type { Io } from './io.ts'
import { findRepoRoot, pathsFor } from './paths.ts'
import { deleteRecord, readRecord, upsertRecord } from './record.ts'
import { inputLooksSecret, redactSecrets } from './redact.ts'
import { packageScope } from './scope.ts'
import { compactionCount } from './session.ts'
import { appendStat, attributeBoundary, type BriefBoundary } from './stats.ts'
import type { RecordKind } from './types.ts'

const EXCERPT_MAX = 240
/** Most JSON characters of a call's input a record keeps, for retest. */
export const INPUT_MAX = 16384
/** Most characters of the sanitised full output a record keeps. */
export const FULL_MAX = 16384
/** Most dirty paths a record keeps, so a huge working tree cannot bloat it. */
const DIRTY_MAX = 200

/**
 * The one piece of free text Cassandra stores and replays.
 *
 * `error_message` and `denial_reason` are the output of whatever command failed, and a
 * failing `npm`, `pip` or `curl` prints text an attacker can influence. That text is
 * written to disk and later handed back to the model as `additionalContext`, so it is
 * treated as untrusted throughout: ASCII control characters, which carry terminal escape
 * sequences and can hide or rewrite what is displayed, become spaces before anything else
 * happens, and the result is collapsed and capped. Likely secrets were redacted before
 * either (see `record`). The warning template then quotes it,
 * and labels it as tool output rather than instruction.
 * Also used for an agent's stated reason when it resolves a failure.
 */
export function sanitiseExcerpt(text: string | undefined): string {
  const t = (text ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > EXCERPT_MAX ? `${t.slice(0, EXCERPT_MAX - 3)}...` : t
}

/**
 * The longer, multi-line form of the failure output, kept for the pane and never shown to
 * the agent. Same untrusted-text rule as the excerpt: control characters other than
 * newline and tab become spaces, each line's trailing whitespace is trimmed, and the
 * result is capped.
 */
export function sanitiseFull(text: string | undefined): string {
  const t = (text ?? '')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()
  return t.length > FULL_MAX ? `${t.slice(0, FULL_MAX - 3)}...` : t
}

/** One tracked tool call, as either front end sees it. Empty strings mean unknown. */
export interface Call {
  tool: string
  input: unknown
  cwd: string
  sessionId: string
  agentId?: string
  /** True when the front end has a Cassandra pane the user can open; the binary leaves it unset. */
  paneAvailable?: boolean
}

/**
 * What a call came to. An interrupt is not a failure of the command, and `not_run` means
 * the tool never ran (a permission rule refused it, or approval was not granted); neither
 * records anything.
 */
export type Outcome =
  | { kind: 'failure'; reason?: string }
  | { kind: 'denial'; reason?: string }
  | { kind: 'success' }
  | { kind: 'interrupt' }
  | { kind: 'not_run' }

/** The sentence to hand the model, and the record it is about. */
export interface Warning {
  hash: string
  text: string
  signature?: string
}

/**
 * The read path: hash, look up, and only on a hit pay for the freshness probe. Returns
 * the warning when the workspace is provably unchanged since the recorded failure, and
 * logs the boundary it crossed; null, the overwhelming majority, otherwise.
 */
export async function check(io: Io, call: Call): Promise<Warning | null> {
  if (!call.tool || !call.cwd) return null
  const hash = await fingerprint(io, call.tool, call.input, await callScope(io, call))
  if (!hash) return null

  const paths = await pathsFor(io, call.cwd)
  const found = await readRecord(io, paths, hash)
  if (!found) return null
  // Older records may only have the original input. Never infer options from the command text.
  const previous = found.executionOptions ?? executionOptions(call.tool, found.input)
  if (previous !== executionOptions(call.tool, call.input)) return null

  // Only now, on a hit, does the expensive probe run.
  if (!unchanged(found.stateStamp, found.stateKind, await stateStamp(io, call.cwd), found.stateCoarse)) return null

  const boundary = attributeBoundary(
    { sessionId: found.sessionId, compactions: found.compactions, agentId: found.agentId },
    { sessionId: call.sessionId, compactions: await compactionCount(io, paths, call.sessionId), agentId: call.agentId },
  )
  // What made this call work last time, when a past success left a note.
  const note = await readFix(io, paths, hash)
  const text = warningText(found, { id: hash.slice(0, 8), boundary, now: io.now(), fix: note ? fixSentence(note) : null, paneAvailable: call.paneAvailable === true })
  await appendStat(io, paths, note ? { kind: 'warned', hash, boundary, sessionId: call.sessionId, fixNote: true } : { kind: 'warned', hash, boundary, sessionId: call.sessionId })
  return { hash, text, signature: await errorSignature(io, found.kind, found.errorFull) }
}

/** Snapshot the redacted diagnostic at warning time, before another attempt can replace it. */
async function errorSignature(io: Io, kind: RecordKind, full?: string): Promise<string | undefined> {
  if (!full || full.length >= FULL_MAX) return undefined
  return io.sha256(JSON.stringify([kind, full]))
}

/** A classifier refusal can also arrive as a generic Bash tool error. */
export function isBashRefusal(tool: string | undefined, text?: string): boolean {
  return tool === 'Bash' && typeof text === 'string' && text.startsWith('The server-side auto mode classifier gave no verdict for Bash:')
}

/** Resolve a warning against its original diagnostic. A success forgets the record. */
export async function settle(io: Io, call: Call, outcome: Outcome, warnedHash: string | null, signature?: string): Promise<boolean> {
  // An interrupt is not a failure of the command, and a call that never ran did not fail
  // either. Remembering either would warn about something that never actually failed, so
  // both are ignored outright.
  if (outcome.kind === 'interrupt' || outcome.kind === 'not_run' || !call.cwd) return false
  const paths = await pathsFor(io, call.cwd)
  if (outcome.kind === 'success') {
    if (warnedHash) await appendStat(io, paths, { kind: 'succeeded', hash: warnedHash })
    const hash = warnedHash ?? await callHash(io, call)
    if (!hash) return false
    const found = await readRecord(io, paths, hash)
    if (!found) return false
    // The call works now. Keep what changed since it failed, then forget it as a dead end.
    const note = await computeFix(io, call.cwd, found)
    if (note) {
      await writeFix(io, paths, hash, note)
      await appendStat(io, paths, { kind: 'fixed', hash, files: note.files.length + note.more })
    }
    await deleteRecord(io, paths, hash)
    return true
  }
  const kind = isBashRefusal(call.tool, outcome.reason) ? 'denial' : outcome.kind
  const output = outcome.reason === undefined ? undefined : redactSecrets(outcome.reason)
  const full = sanitiseFull(output)
  if (warnedHash) {
    const current = await errorSignature(io, kind, full)
    const result = !signature || !current ? 'unverified'
      : signature !== current ? 'different_error'
      : kind === 'denial' ? 'same_denial' : 'same_error'
    await appendStat(io, paths, { kind: result, hash: warnedHash })
  }
  return record(io, call, kind, output, full)
}

/** The fingerprint a call's record is stored under; null for a call that is never recorded. */
export async function callHash(io: Io, call: Call): Promise<string | null> {
  return call.tool ? fingerprint(io, call.tool, call.input, await callScope(io, call)) : null
}

/** The package a Bash call ran in; '' at the repo root and for every other tool. */
async function callScope(io: Io, call: Call): Promise<string> {
  return call.tool === 'Bash' && call.cwd ? packageScope(io, call.cwd) : ''
}

async function record(io: Io, call: Call, kind: RecordKind, output: string | undefined, full: string): Promise<boolean> {
  if (!call.tool) return false
  const scope = await callScope(io, call)
  const hash = await fingerprint(io, call.tool, call.input, scope)
  if (!hash) return false
  const paths = await pathsFor(io, call.cwd)
  const stamp = await stateStamp(io, call.cwd)
  // A state we cannot read is a record we could never safely act on, so do not store it.
  if (stamp.kind === 'none') return false
  const earlier = await readRecord(io, paths, hash)
  const { hashes, stats } = stamp.git ? await dirtyHashes(io, await findRepoRoot(io, call.cwd), stamp.git.dirty, earlier) : { hashes: {}, stats: {} }
  const inputJson = JSON.stringify(call.input)
  // A call that looks like it holds a secret is matched by its hash and never kept for a retest.
  const keep = inputLooksSecret(call.input, call.tool)
    ? { inputSecret: true as const }
    : { ...(inputJson !== undefined && inputJson.length <= INPUT_MAX ? { input: call.input } : { inputTooLarge: true as const }), cwd: call.cwd }
  const options = executionOptions(call.tool, call.input)
  await upsertRecord(io, paths, hash, {
    ...(options ? { executionOptions: options } : {}),
    tool: call.tool,
    display: displayFor(call.tool, call.input),
    ...(scope ? { scope } : {}),
    kind,
    stateStamp: stamp.value,
    stateKind: stamp.kind,
    ...(stamp.coarse ? { stateCoarse: stamp.coarse } : {}),
    sessionId: call.sessionId,
    compactions: await compactionCount(io, paths, call.sessionId),
    errorExcerpt: sanitiseExcerpt(output),
    ...(full ? { errorFull: full } : {}),
    ...keep,
    agentId: call.agentId,
    ...(stamp.git
      ? {
          gitHead: stamp.git.head,
          dirty: stamp.git.dirty.slice(0, DIRTY_MAX),
          ...(stamp.git.dirty.length > DIRTY_MAX ? { dirtyTruncated: true } : {}),
          ...(Object.keys(hashes).length > 0 ? { dirtyHashes: hashes, ...(Object.keys(stats).length > 0 ? { dirtyStats: stats } : {}) } : {}),
        }
      : {}),
  }, earlier)
  return true
}

/** A note listing the project's live failures, and the records it named. */
export interface Briefing {
  text: string
  hashes: string[]
}

/**
 * The note for a boundary where the transcript is gone: a subagent starting, or a
 * conversation compacted. Null when nothing is live. A pure read: it writes nothing, so a
 * front end that cannot hand the note over leaves no trace.
 */
export async function buildBriefing(io: Io, cwd: string): Promise<Briefing | null> {
  if (!cwd) return null
  const live = await liveRecords(io, cwd)
  if (!live) return null
  return { text: digestText(live.records, live.kind), hashes: live.records.map((r) => r.hash) }
}

/** Log that a note was handed over, so `cassandra stats` can say whether briefings are heeded. */
export async function recordBriefing(io: Io, cwd: string, boundary: BriefBoundary, briefing: Briefing): Promise<void> {
  await appendStat(io, await pathsFor(io, cwd), { kind: 'briefed', boundary, hashes: briefing.hashes })
}
