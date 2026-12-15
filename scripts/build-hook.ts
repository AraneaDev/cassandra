/**
 * Compiles the hook entrypoint into a standalone binary.
 *
 * `bun run` on a TypeScript file pays transpilation on every invocation, which on
 * the PreToolUse path means every tool call for the life of a session. A compiled
 * binary skips that. The artefact is around 90MB, so it is gitignored and built on
 * first use rather than committed.
 */
import { chmodSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
mkdirSync(join(root, 'bin'), { recursive: true })

// Bun 1.1.0 silently ignores Bun.build's compile option and emits hook.js.
// The CLI supports standalone executables on that version too.
const outfile = join(root, 'bin', 'cassandra-hook')
const result = Bun.spawnSync({
  cmd: [process.execPath, 'build', '--compile', join(root, 'src', 'hook.ts'), '--outfile', outfile],
  stdout: 'inherit',
  stderr: 'inherit',
})
if (!result.success) process.exit(1)
chmodSync(outfile, 0o755)
console.error('built bin/cassandra-hook')
