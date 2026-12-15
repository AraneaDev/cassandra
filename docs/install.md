# Install Cassandra

## Install

Install from the Aranea marketplace:

```sh
claude plugin marketplace add https://github.com/AraneaDev/aranea-marketplace
claude plugin install cassandra@aranea
```

Start a new Claude Code session. If your client loads plugin mods, type
`/cassandra` to open the pane. This path works immediately without Bun.

On clients without mods, install [Bun](https://bun.sh/) 1.1 or later and make
sure `bun --version` works in the terminal where you start Claude Code.
Cassandra builds the classic hook in the background during the first session.
Start a second session once the build finishes. Use `/cassandra:report` for a
text report. The report requires Bun even when the pane works without it.

## Update from 0.x

Update in place to keep the [local records](storage.md) for each project.

```sh
claude plugin marketplace update aranea
claude plugin update cassandra@aranea
```

Restart Claude Code. On the classic path, let the new version build its own
hook before starting the next session.
