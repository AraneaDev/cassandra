import type { Io } from './io.ts'
import { pendingPath } from './paths.ts'
import { join } from './path.ts'

/** How long a marker can sit unresolved before it is assumed to belong to a dead session. */
const PENDING_TTL_MS = 24 * 60 * 60 * 1000

/**
 * Drop markers whose outcome never arrived.
 *
 * A marker is written for every Bash call and every warned call, and removed when the
 * call resolves. A session killed in between, a rejected permission prompt or a hook
 * that timed out leaves one behind forever, and nothing else ever enumerates this
 * directory, so it only grows. It is shared by every project and session, so this runs
 * on each marker write over whatever orphans the last day left. Everything about it is
 * best effort: it cannot throw, and a marker it fails to remove is retried next
 * time rather than reported.
 */
async function prunePending(io: Io, dir: string): Promise<void> {
  try {
    const listing = await io.list(dir)
    if (!listing.ok) return
    const cutoff = Date.parse(io.now()) - PENDING_TTL_MS
    for (const entry of listing.entries) {
      if (entry.kind !== 'file' || entry.mtimeMs >= cutoff) continue
      try {
        await io.remove(join(dir, entry.name))
      } catch {
        // A marker that vanished under us needs no cleaning.
      }
    }
  } catch {
    // Cleanup is opportunistic and must never cost a call.
  }
}

/** What a marker remembers about a call: the record it was warned about, and where it started. */
export interface Pending {
  hash: string | null
  signature?: string
  cwd: string | null
}

/**
 * Write the marker that lets the outcome hook attribute a call without re-hashing.
 *
 * The first line holds the warned hash and optional diagnostic digest, the second the
 * directory the call started in. The outcome payload reports the shell's directory after
 * the command ran, so a `cd` inside the command would otherwise move the call to another
 * package. The directory is shared by every project, for the same reason. A marker
 * from before this format holds only the hash, and still reads.
 */
export async function markPending(io: Io, dir: string, toolUseId: string, pending: Pending): Promise<void> {
  try {
    await prunePending(io, dir)
    const marker = pending.signature ? `${pending.hash}:${pending.signature}` : pending.hash
    await io.writeText(pendingPath(dir, toolUseId), `${marker ?? ''}\n${pending.cwd ?? ''}`)
  } catch {
    // A missing marker only costs a metric, or the package of one call.
  }
}

/** Read and remove the marker for a tool call. Both fields are null when there is none. */
export async function takePending(io: Io, dir: string, toolUseId: string): Promise<Pending> {
  try {
    const p = pendingPath(dir, toolUseId)
    const text = await io.readText(p)
    if (text === null) return { hash: null, cwd: null }
    await io.remove(p)
    const cut = text.indexOf('\n')
    const [hash, signature] = (cut === -1 ? text : text.slice(0, cut)).trim().split(':')
    const cwd = cut === -1 ? '' : text.slice(cut + 1).replace(/\n$/, '')
    return { hash: hash || null, cwd: cwd || null, ...(signature ? { signature } : {}) }
  } catch {
    return { hash: null, cwd: null }
  }
}
