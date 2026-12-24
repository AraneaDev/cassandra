<div align="center">

# Cassandra

<img src="docs/media/mark.svg" width="56" alt="">

**See why a Claude Code tool call failed.**

[Install](#install) · [Documentation](https://cassandra.aranea.dev/) · [Tool page](https://aranea.dev/tools/cassandra)

[![Release](https://img.shields.io/github/v/release/AraneaDev/cassandra?label=release)](https://github.com/AraneaDev/cassandra/releases)
[![Tool page](https://img.shields.io/badge/tool%20page-aranea.dev-0b7285)](https://aranea.dev/tools/cassandra)
[![CI](https://img.shields.io/github/actions/workflow/status/AraneaDev/cassandra/ci.yml?label=CI)](https://github.com/AraneaDev/cassandra/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-769%20passing-2b8a3e)](test/)
[![License](https://img.shields.io/github/license/AraneaDev/cassandra?label=license&color=yellow)](./LICENSE)
[![Language](https://img.shields.io/github/languages/top/AraneaDev/cassandra)](https://github.com/AraneaDev/cassandra)
[![Last commit](https://img.shields.io/github/last-commit/AraneaDev/cassandra?label=last%20commit)](https://github.com/AraneaDev/cassandra/commits/main)
[![Platform](https://img.shields.io/badge/tested%20on-Linux%20%7C%20macOS-364fc7)](https://github.com/AraneaDev/cassandra/actions/workflows/ci.yml)
[![Conventional Commits](https://img.shields.io/badge/commits-conventional-fe5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org/)
[![Status](https://img.shields.io/badge/status-released-2b8a3e)](#install)

</div>

Cassandra remembers failed Bash and MCP calls and permission denials per project. When Claude repeats a matching call and the project appears unchanged, Cassandra shows the earlier error. The classic hook supplies it before execution. The mod adds it to the tool result. Neither blocks the call.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/pane-light.svg">
  <img src="docs/images/pane.svg" alt="A billing test warning and an expanded lint failure">
</picture>

## Install

<!-- aranea-install:start -->
Install from the Aranea marketplace:

```sh
claude plugin marketplace add https://github.com/AraneaDev/aranea-marketplace
claude plugin install cassandra@aranea
```
<!-- aranea-install:end -->

Open a new Claude Code session. If your client loads plugin mods, Cassandra works immediately without Bun. Otherwise, install Bun 1.1+ before starting Claude Code. The first session builds the hook in the background. Start another session after the build finishes.

## Upgrading from 0.x

Update the plugin in place to keep your local failure records. On clients without mods, allow the hook to rebuild after the update. See the [installation guide](docs/install.md) for the update commands.

## Investigate a failure

On clients with mods, open `/cassandra` and press **2** to see calls that would trigger a warning now. Select a failure, compare the workspace with its earlier state and review the command before confirming a retest.

For a text report, use `/cassandra:report` with Bun 1.1+. The [statistics](docs/usage.md#reading-the-statistics) distinguish successful retries, repeated errors, repeated denials and changed or unverified outcomes.

[Warning checks](docs/warnings.md) · [Local storage and redaction](docs/storage.md)

[License](LICENSE) · [Changelog](CHANGELOG.md)
