# Development

```bash
bun install
bun run check      # lint, lint:docs, typecheck, knip, then the full suite with coverage
bun run fp         # synthetic freshness-probe harness
bun run fp:real    # freshness probe against real repositories on this machine
bun run fp:mod     # the same harness through the mod's I/O
bun run validate:mod  # claude plugin validate (needs the claude CLI)
bun run test:mod   # claude plugin test, the engine smoke test (needs the claude CLI)
bun run docs:images   # redraw the documentation images in docs/images/
```

The images are drawn by the pane's own code, not captured from a session.
`scripts/readme-images.ts` stages a demo project, `acme-api`, in memory with a fixed clock,
then renders it through `paneModel`, `layoutOf` and `drawPane` (`scripts/pane-svg.ts`) and
runs `cassandra stats` against it (`scripts/terminal-svg.ts`). Each pane row is one line of
SVG text, in the colours of the dark theme.

The pane is drawn with the AraneaDev UI kit in `mod/kit/`, a copy from
[aranea-marketplace](https://github.com/AraneaDev/aranea-marketplace). Change it there and
copy it again; `bun run check:kit` fails when it was changed here.

## Two front ends

- The mod (`mod/`) runs inside Claude Code and hooks `tool.call`, `agent.spawn`,
  `session.compact` and `session.append`. Its `tool.call` hook sees the call and its
  outcome together and attaches the warning as the tool result's `context`. A spawn or a
  compaction owes the loop a note, which the `session.append` hook hands over at that
  loop's next qualifying row.
- The mod also keeps a status line under the prompt, `cassandra: N live failures`. It is
  cleared when none are live, and it is shown to you, not the model. It refreshes only when
  a failure is recorded or forgotten (a recorded failure, a success that forgets one,
  `resolve`, a forget in the pane), never on an ordinary call. The count is taken at the
  last change to the store, so after you edit files it can overstate what is still live,
  until the next recorded or forgotten failure.
- The binary (`src/hook.ts`) is the classic `PreToolUse`, `PostToolUse*`,
  `PermissionDenied` and `PostCompact` path, plus `SubagentStart` and
  `SessionStart` (`source: compact`) for the briefings.
- Both share `src/core/` and one data directory. Where the mod loads, it writes
  `sessions/<id>.mod` under the data directory and the binary stands down for that
  session. The session-start script leaves a pointer to the data directory in
  `~/.cassandra/data-root`, because the mod cannot see `CLAUDE_PLUGIN_DATA`.
- `mod/install.ts` reaches `$` only through a top-level `hostOf($)`, because the engine's
  validator refuses `$` passed anywhere else.

### Packages and fix notes

- Records made inside a monorepo package before package tracking have no package. They stay
  silent there, and can match the same command run at the repo root until they are
  forgotten.
- A package without one of the [package manifests](warnings.md#matching-calls) counts as part of the nearest parent
  package, or of the root.
- A manifest that is a symlink does not mark a package, on either front end: only a
  regular file does.
- A fix note names an edit to a file that already had uncommitted changes when the call
  failed, unless that file held over 256K characters of text, sat under a symlinked
  directory, or was beyond the first 50 dirty files at the time.
- To spare re-reading unchanged files, a dirty file whose size and mtime (in whole
  milliseconds) match what the failure record stored is taken as unchanged without being
  read. A rewrite to the same size within the same file-timestamp tick as that stored
  mtime (one millisecond on most local disks, up to seconds on FAT, HFS+ or some network
  shares) is therefore not named in a fix note. Files modified within 2 s of the failure
  are always re-hashed. Warnings are unaffected.

### Hook timing and compatibility

- A user MCP server named `cassandra` that itself exposes a `query` or `resolve` tool
  would clash with Cassandra's own tools. Its other tools are tracked as usual.
- Mod timing: the mod hands a new subagent its note after the subagent's first tool
  result, when its loop is running and is sure to make another request. A subagent that
  never uses a tool gets no note. If that subagent's very first action repeats a dead end,
  the existing per-call warning still catches it.
- Mod compaction: the mod's compaction note is added just after the compaction, on the
  conversation's next row, never before the compaction boundary, where it would be
  summarised away.
- Binary briefings: the binary uses the classic `SubagentStart` and `SessionStart`
  (`source: compact`) context channels. Both were verified to reach the model, but the
  binary cannot confirm delivery, so it records the `briefed` stat line when it prints the
  note.
- Fork subagents get no note on either front end.
- On a denied repeat, the mod records the warning but cannot show it to the model, since a
  denied result carries no context. The binary shows it.
- Both front ends treat the Bash error beginning with
  `The server-side auto mode classifier gave no verdict for Bash:` as a denial.
  The command did not run. A different timeout on the next attempt skips the warning.
- A call refused by a permission rule, or one whose approval was not granted, is not
  recorded by either front end. The mod recognises these by the engine's error text. It
  also skips a Bash call the engine refused or a hook blocked before it ran. For other
  tools that error text can mean a real failure, so it still records them.
- The mod's file listing reports whole milliseconds. Outside git, a stamp the mod takes or
  compares therefore works at that precision: a same-length rewrite within the same
  millisecond is not detected there. Between two stamps the binary took, it is.
- If a hot reload of the mod fails mid-session after it claimed the session, nothing
  records for the rest of that session. That only affects development folders, not an
  installed plugin.
- The shell CLI (`bun src/cli.ts`) and `/cassandra:report` still need Bun. On a mod build
  `/cassandra` does not.

### Test coverage

- The pane (`/cassandra`) is covered by the engine test kit, which mounts it on
  terminal and desktop and presses its buttons by key. The kit cannot send hotkey
  letters, so `f`, `a`, Tab, Enter and Esc were checked by hand in an interactive
  terminal session, as were the status line and Esc interrupting a running call. Desktop
  was not checked by hand.
- The engine smoke tests (`mod/smoke.test.ts`) prove routing. One checks that a tool call
  passes through once, unchanged. One checks that a `query` call reaches Cassandra's own
  tool hook and is answered without being passed on. Neither reaches a real store, because
  the test kit's `$` has no filesystem or process access. The behaviour itself is covered
  by the bun suites against a node-backed stand-in for `$`.

## Hook contract

The classic hook relies on Claude Code delivering `additionalContext` from `PreToolUse`.
When testing compatibility, check delivery to the model as well as the hook exit code.
Claude Code added support in 2.1.9 and fixed a delivery issue in 2.1.110.

## Overhead

As a mod, Cassandra's own work costs p50 0.15ms on a miss and 22.77ms on a hit (p95
0.28ms and 24.77ms), measured with `bun run bench:mod` over a node-backed stand-in for
the engine's `$`, 500 calls each. The engine's own `$` dispatch is extra and is not
included, so treat these as a floor. A miss spawns no process. A hit runs `git` for the
freshness probe, which is where its time goes.

For comparison, the binary was timed with `hyperfine` (`-N`, 50 warm runs) against a
temporary data directory and an unchanged repo: a hit is p50 48.20ms (p95 54.41ms) and a
miss p50 31.47ms (p95 33.75ms). The mod figure is an in-process floor that excludes the engine's `$` dispatch, while the
binary figure is a full process measurement, so the two are not like for like. Timing the
same miss payload with 60 runs, `main`'s binary measured
31.6 ± 2.3ms and this branch's 33.8 ± 2.6ms, so the mod port did not cause the binary's
figure.

The binary does not meet the 20ms per-invocation design budget here. Earlier
measurements of roughly 12ms per invocation (17ms under load, 12.9ms before a call and
12.2ms after it) were not reproduced on this machine and should be read as unconfirmed.

A tool call is not one invocation. `PreToolUse` and `PostToolUse` are wired to the same
matcher, so a call that succeeds spawns the binary twice. At the measured miss cost of
about 31ms each, that is roughly 63ms per successful call.

The second invocation resolves the pending warning so that a successful retry counts
towards the success rate in [the statistics](usage.md#reading-the-statistics).
