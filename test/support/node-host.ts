import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { ModHost } from '../../src/io/mod.ts'

/** Options for the node-backed stand-in of the engine's `$`. Read live, so a test may change them mid-run. */
export interface NodeHostOptions {
  sessionId?: string
  cwd?: string
  env?: Record<string, string | undefined>
  /** Rows the mod appended with `$.session.append`, recorded in order. */
  appended?: Array<{ agentId?: string; text: string }>
  /** Make `$.session.append` reject, as the engine does for a loop that is not running. */
  appendRejects?: boolean
  /** Make `$.session.append` resolve `{ deny }` with this reason, as when a plugin above refuses the row. */
  appendDenies?: string
  /** Tools the mod registered with `$.tool.register`, recorded in order. */
  registered?: Array<{ name: string; description: string }>
  /** Make `$.tool.register` reject, as an engine without tools or with a clashing name would. */
  registerRejects?: boolean
  /** Commands the mod registered with `$.command.register`, by name, in order. */
  commands?: string[]
  /** The spec each of those commands was registered with, in the same order. */
  commandSpecs?: unknown[]
  /** Every value the mod pinned with `$.ui.status`, in order; undefined clears the line. */
  statuses?: Array<string | undefined>
  /** What `$.session.surfaces()` answers; terminal when absent, none for a headless run. */
  surfaces?: readonly string[]
  /** Every pane the mod opened with `$.ui.open`, in order. */
  opened?: unknown[]
  /** Every element the mod moved the focus ring onto with `$.ui.focus`, by key, in order. */
  focused?: string[]
  /** The plugin's `$.state`, in memory, by key. */
  state?: Map<string, unknown>
  /** Make `$.state.set` reject. */
  stateSetRejects?: boolean
  /** What `$.tool.check` answers; allow when absent. */
  verdict?: 'allow' | 'ask' | 'deny'
  /** Every call the mod raised with `$.tool.call`, in order. */
  toolCalls?: Array<Record<string, unknown>>
  /** What a `$.tool.call` resolves to; when absent the call is answered `{ result: 'ok' }`. */
  toolCall?: (args: Record<string, unknown>) => Promise<unknown>
  /** Every text the mod toasted with `$.ui.toast`, in order. */
  toasts?: string[]
}

/** The element table `$.ui.resolve` hands out here: each element is its own name. */
export const FAKE_ELEMENTS = { Box: 'Box', Text: 'Text', Button: 'Button' } as const

/** The slice of `$` the mod uses beyond `ModHost`. */
export type NodeHost = ModHost & {
  config: { list(): Promise<readonly { key: string; value?: unknown }[]> }
  session: {
    id(): Promise<string>
    version(): Promise<{ version: string }>
    cwd(): Promise<string>
    append(args: { message: { content: Array<{ text: string }> }; agentId?: string }): Promise<{ deny?: string }>
    surfaces(): Promise<readonly string[]>
  }
  state: {
    get(ref: { plugin: string; key: string }): Promise<{ value: never; version: number }>
    set(ref: { plugin: string; key: string }, value: unknown): Promise<{ isSet: boolean; version: number }>
  }
  tool: {
    register(spec: { name: string; description: string }): Promise<unknown>
    check(args: { tool: string; input: unknown }): Promise<{ decision: 'allow' | 'ask' | 'deny' }>
    call(args: { tool: string; [key: string]: unknown }): Promise<unknown>
  }
  command: { register(spec: { name: string; description?: string; argumentHint?: string }): Promise<unknown> }
  ui: {
    status(text: string | undefined): void
    open(args: unknown): Promise<{ isPlaced: boolean }>
    resolve(e: unknown): typeof FAKE_ELEMENTS
    focus(args: { requestId: string; key: string }): Promise<{ deny?: string }>
    toast(text: string): void
  }
}

/**
 * A stand-in for the engine's `$`, backed by the real filesystem, so the mod's I/O and
 * hooks run under `bun test` and in CI. It follows the engine's documented behaviour:
 * read and stat reject when missing, write creates parent directories, list rejects on
 * any error and reports whole-millisecond times, and run takes stdin and a cwd.
 */
export function nodeHost(opts: NodeHostOptions = {}): NodeHost {
  return {
    fs: {
      async read(path) {
        return readFileSync(path, 'utf8')
      },
      async write(path, text) {
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, text)
      },
      async list(path) {
        return readdirSync(path, { withFileTypes: true }).map((d) => {
          if (d.isDirectory()) return { name: d.name, kind: 'dir' as const, size: 0, mtimeMs: 0 }
          if (!d.isFile()) return { name: d.name, kind: 'other' as const, size: 0, mtimeMs: 0 }
          const st = statSync(join(path, d.name))
          return { name: d.name, kind: 'file' as const, size: st.size, mtimeMs: Math.floor(st.mtimeMs) }
        })
      },
      async exists(path) {
        return existsSync(path)
      },
      async stat(path) {
        const st = statSync(path)
        return { kind: st.isDirectory() ? 'dir' as const : st.isFile() ? 'file' as const : 'other' as const }
      },
    },
    process: {
      async run(argv, init = {}) {
        const r = Bun.spawnSync([...argv], {
          cwd: init.cwd,
          stdin: init.stdin === undefined ? 'ignore' : Buffer.from(init.stdin),
          stdout: 'pipe',
          stderr: 'ignore',
        })
        if (r.exitCode === null) throw new Error('did not finish')
        return { exitCode: r.exitCode, stdout: r.stdout.toString() }
      },
    },
    env: {
      async get(name) {
        return opts.env ? opts.env[name] : process.env[name]
      },
    },
    config: {
      async list() {
        return [{ key: 'theme', value: 'dark' }]
      },
    },
    session: {
      async version() {
        return { version: '2.1.358' }
      },
      async id() {
        return opts.sessionId ?? 's1'
      },
      async cwd() {
        return opts.cwd ?? process.cwd()
      },
      async append(args) {
        if (opts.appendRejects) throw new Error('no running loop')
        if (opts.appendDenies !== undefined) return { deny: opts.appendDenies }
        ;(opts.appended ??= []).push({ agentId: args.agentId, text: args.message.content.map((c) => c.text).join('') })
        return {}
      },
      async surfaces() {
        return opts.surfaces ?? ['terminal']
      },
    },
    state: {
      async get(ref) {
        const state = (opts.state ??= new Map())
        return { value: state.get(ref.key) as never, version: state.has(ref.key) ? 1 : 0 }
      },
      async set(ref, value) {
        if (opts.stateSetRejects) throw new Error('cannot set')
        ;(opts.state ??= new Map()).set(ref.key, value)
        return { isSet: true, version: 1 }
      },
    },
    tool: {
      async register(spec: { name: string; description: string }) {
        if (opts.registerRejects) throw new Error('cannot register')
        ;(opts.registered ??= []).push({ name: spec.name, description: spec.description })
        return {}
      },
      async check() {
        return { decision: opts.verdict ?? 'allow' }
      },
      async call(args) {
        ;(opts.toolCalls ??= []).push(args)
        return opts.toolCall ? opts.toolCall(args) : { result: 'ok' }
      },
    },
    command: {
      async register(spec: { name: string }) {
        ;(opts.commands ??= []).push(spec.name)
        ;(opts.commandSpecs ??= []).push(spec)
        return {}
      },
    },
    ui: {
      status(text: string | undefined) {
        ;(opts.statuses ??= []).push(text)
      },
      async open(args) {
        ;(opts.opened ??= []).push(args)
        return { isPlaced: true }
      },
      resolve() {
        return FAKE_ELEMENTS
      },
      async focus(args) {
        ;(opts.focused ??= []).push(args.key)
        return {}
      },
      toast(text) {
        ;(opts.toasts ??= []).push(text)
      },
    },
  }
}
