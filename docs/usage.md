# Using Cassandra

[Install Cassandra](../README.md#install) first. If your build supports mods, type
`/cassandra` yourself in an interactive Claude Code session. For older builds or
headless sessions, use [the text report](#commands).

## The pane

The header names the project and counts the calls that would warn now. Use the number
keys to filter the list.

| Key | Tab | Shows |
| --- | --- | --- |
| `1` | History | All remembered calls, grouped by day |
| `2` | Warnings | Calls that would warn now |
| `3` | Stale | Calls whose workspace has changed |
| `4` | Denied | Recorded denials |

The tiles show how many calls would warn now, how many Cassandra remembers, how many
warnings it issued today and how many records a retest cleared today. **Just warned**
shows the latest warning in this session, including the evidence and any previous fix.

Every record has a sign: `✕` would warn now, `▲` was denied, `●` is stale. The marked
row is lit. Press Enter to compare the workspace at failure with the current one. The expanded row
shows the exit code, first and last occurrence, session and any reason a retest is
unavailable. Press `o` for the stored output. Moving to another record or closing the
row resets the output to the first page.

### Keyboard shortcuts

| Key | Action |
|---|---|
| `1`–`4` | switch tabs |
| `j` `k`, arrows | move the marker |
| Tab | move the keyboard to the next button |
| Enter | open or close the marked row |
| `o` | the marked record's full output, in the open row (it opens the row) |
| `n` `p` | the next or previous page of the full output, when it runs to more than one |
| `s` | search the calls. Enter applies, `x` clears (not offered where the pane has no text field) |
| `h` | the key list, which also holds the warning rates (success and `same_context`) |
| `r` | retest the marked call |
| `f` | forget the marked record |
| `a` | forget every record, after confirmation |
| `d` | dismiss what was just warned about |
| Esc | close the pane |

Forgetting everything asks first, with the keyboard on **cancel**. The count includes
records hidden by filters. Records added since the last redraw survive.

### Colours and size

In Claude Code's dark and light themes the pane has its own colours, on the terminal's
own background. In any other theme, and in a terminal that shows 256 colours or fewer, it
uses the colours of that theme.

![At 44 columns the tiles stand two by two and the tabs lose their counts](images/narrow.svg)

From 60 columns and 32 rows the pane is set wide, with room around its text. Below 56
columns the branch disappears, and from 100 the header also shows the commit. In a low pane
the counters move into the header. Shortcuts still work when their labels no longer fit.

The pane refreshes on redraw. Changes from another session can take time to appear.
Arguments after `/cassandra` are ignored. Plugins and schedules cannot open the pane.

### Retest

![Confirmation for the billing test showing the command, working directory and Run and Cancel options](images/retest.svg)

Press `r` and check the command and directory, or the MCP tool and its full input.
Choose **Run** to retry through Claude Code with your usual permissions and sandbox.
A successful call clears the failure. Another failure updates it.

If **Run** is unavailable, check the following.

- Enlarge the pane until the whole call fits.
- Return to the original working directory. Claude Code must allow the call.
- Denials and records without saved input cannot be retested. Older records may lack
  input. Cassandra also omits input over 16 KB or containing a suspected secret.

## Commands

| Command | Result |
| --- | --- |
| `cassandra list` | records remembered for this project |
| `cassandra why <hash>` | one record in full, including the error excerpt and its `fix` line |
| `cassandra forget <hash>` | drop one record and its fix note |
| `cassandra forget --all` | drop every record and fix note for this project |
| `cassandra stats` | recorded outcomes and context boundaries |
| `cassandra export` | the whole index as JSON |

All of them accept an optional `--cwd <path>` to act on a project other than the current
directory.

For a read-only report in Claude Code, use `/cassandra:report`, `/cassandra:report why <id>`
or `/cassandra:report stats`. The report and CLI require Bun 1.1 or later. If the
`cassandra` executable is unavailable, run the CLI from a source checkout.

```sh
claude -p "/cassandra:report stats"
bun src/cli.ts list --cwd /path/to/project
```

To remove records, use [the pane](#the-pane) or the CLI. Agents can also
[report an external fix](warnings.md#agent-tools) on builds with mods.

## Reading the statistics

Run `cassandra stats` to see what happened after a match. These counts cannot
tell you how many retries the agent avoided.

![Example of warning outcomes and context boundaries](images/stats.svg)

The classic hook supplies context before execution. The mod adds it to the result
when possible. An explicit denial can count as a match even when the mod cannot
show the message to Claude.
Older `confirmed` entries count as unverified and `false_positive` entries as successes.

| Metric | What to look for |
| --- | --- |
| Same error / same denial | The outcome kind and full sanitised, redacted diagnostic matched. |
| Different error | The kind or diagnostic changed. |
| Unverified | Missing, truncated or legacy evidence prevented comparison. |
| Success rate | The share of recorded outcomes that succeeded. A global install or a service restart can explain a success without a project change. |
| `same_context` | The agent may still have the original error in its transcript. If most warnings repeat visible information, consider uninstalling Cassandra. |
| Repeated after briefing | How often the agent retried a call after a summary mentioned it. |
| Resolved by an agent, failed again | A high repeat count suggests checking whether the reported fixes worked. |
| Fixes remembered, offered again | How often a previously fixed failure returned, for example after switching branches. |
