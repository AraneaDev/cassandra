# How warnings work

Cassandra checks each eligible call against failures in the current project. A match
triggers a [workspace check](#the-freshness-probe). If the workspace appears unchanged,
the warning includes the number of failures, time and origin of the last attempt,
a labelled error excerpt and any [fix note](#fix-notes). Across a context boundary
it also includes workspace evidence. A denial indicates that permission was refused.
The advisory reports the previous outcome without predicting the next one.

Warnings can occur within the same conversation. They are most useful after compaction,
in a new session or when a subagent cannot see the earlier error. Any successful run of
the same call clears the failure, even if Cassandra stayed silent.

The classic hook supplies `additionalContext` before execution. The mod attaches context
to the tool result when the result accepts context. An explicit denial carries none. Neither blocks the call. See [implementation differences](development.md#two-front-ends).

## Matching calls

Cassandra fingerprints `tool_name` and `tool_input` for `Bash` and `mcp__*` calls.
It skips `Edit` and `Write`. For Bash, it trims the command and collapses runs of
whitespace. Paths, flag order, pipes and redirects stay intact. The same command
keeps one record. A change to the explicit timeout, background flag or
`dangerouslyDisableSandbox` skips the per-call warning. External sandbox policy,
network access and service state are outside this check. For MCP, it uses the
input as delivered.

In a git repository, a `Bash` call made inside a package is remembered for that package
only, and shown as `` `bun test` (in packages/a) ``. The package is the nearest folder
between the call's directory and the repository root that holds one of `package.json`,
`Cargo.toml`, `go.mod`, `pyproject.toml`, `composer.json`, `Gemfile`, `pom.xml`,
`build.gradle`, `build.gradle.kts`, `mix.exs`, `deno.json` or `deno.jsonc`. Calls at the
repository root, outside git and to MCP tools are unchanged. The workspace check still covers the whole repository.

## Briefings

After compaction or when a subagent starts, Cassandra summarises up to five failures
whose workspace still appears unchanged. A fork inherits the transcript and skips
the summary. Ordinary session starts and `/clear` also skip it.

## The freshness probe

In a git repository, the workspace stamp is a hash of `HEAD` plus
`git status --porcelain`. Outside git it falls back to a bounded mtime walk of the working
directory. If the probe cannot tell either way, it stays silent rather than guess: a wrong
warning is worse than a missed one.

A false-positive harness applies nine mutation shapes across both the git and mtime paths
and currently detects 18 of 18, at a 0.0% false-positive rate. A separate check against a
headless repository, one with no commits at all, passes 9 of 9.

One gap is inherent to a metadata-only probe rather than a bug in it: a file rewritten to
different content of the same length, with its mtime restored afterward, is not detected
on the mtime path. The harness reports it.

A second gap is inherent to stamping a directory at all: the probe only ever sees the
project. A fix that lands somewhere else, a package installed globally, an environment
variable, a service started, a credential refreshed, leaves the stamp identical, so
Cassandra reads the state as unchanged and warns about a call that would now succeed. Across a
context boundary the warning names the scope it checked. `Repository unchanged since: HEAD a1b2c3d,
working tree clean.` (or the uncommitted files it saw), `Nothing in this repository has
changed since.` for a repository with no commits, and `No file under this directory tree
has changed since.` on the mtime path.

The mtime walk is bounded at depth 6 and 5000 entries, so a tree exceeding either could
yield a stamp covering only part of it. Measured across 71 real repositories on the
development machine, zero project directories actually truncated. The only tree that did
was a `node_modules` directory. The full numbers are in
[`freshness-baseline.md`](https://github.com/AraneaDev/cassandra/blob/main/docs/freshness-baseline.md).

## Fix notes

In a git repository, when a remembered failure later succeeds, Cassandra keeps which
files changed in between: committed changes since the failure's `HEAD`, plus files whose
uncommitted state flipped. It then forgets the failure. If git saw no change in the
repository, the note says the fix was elsewhere (ignored directories such as
`node_modules` are invisible to it). If the failure's commit no longer exists in the
repository, for example after garbage collection, the note says history was rewritten, and
it may still list files. After a rebase the old commit usually still exists, so the note
lists the changed files. There is one note per call (the latest),
at most 10 names, sanitised. Outside git there are no fix notes.

If the call fails again, the warning, the briefing line, `query` and the pane add one
sentence, for example: "Last time this started working after `package.json` and `bun.lock`
changed (2026-10-09)." At most 3 names are shown, then "and N more".

## Agent tools

On the mod path, Cassandra registers two tools, which the engine lists as
`mcp__cassandra__query` and `mcp__cassandra__resolve`. Subagents can call them too. Both
answer only when asked, and Cassandra never records calls to its own tools.

- **`query`** writes nothing. With a `command`, it answers whether that `Bash` command
  already failed in this project, how often and when, the fenced last reason, and whether
  anything in this repository or directory tree changed since. Without a command, it lists
  the live dead ends, at most five plus "…and N more live failures.", each with an 8-character id.
- **`resolve`** is for a fix that happened outside the repository, which the freshness
  probe cannot see. It takes exactly one of `command` or `id`, plus a `reason`. Cassandra
  forgets the record (any fix note stays) and logs a `resolved` stats line with
  the sanitised reason, capped at 240 characters. If the call fails again it is remembered
  again, so a wrong claim costs one failure.

In a monorepo, a lookup by `command` uses the package the agent is in, because a `Bash`
record belongs to the package it ran in: `bun test` in `packages/a` is not `bun test` at
the root. A lookup by `id` works from anywhere in the repository.
