<div align="center">

# Cassandra

<img src="docs/media/mark.svg" width="56" alt="">

**Catch a failing call before Claude repeats it.**

[Install](#install) · [Documentation](https://araneadev.github.io/cassandra/) · [Tool page](https://aranea.dev/tools/cassandra)

[![Release](https://img.shields.io/github/v/release/AraneaDev/cassandra?label=release&include_prereleases)](https://github.com/AraneaDev/cassandra/releases)
[![Tool page](https://img.shields.io/badge/tool%20page-aranea.dev-0b7285)](https://aranea.dev/tools/cassandra)
[![CI](https://img.shields.io/github/actions/workflow/status/AraneaDev/cassandra/ci.yml?label=CI)](https://github.com/AraneaDev/cassandra/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-759%20passing-2b8a3e)](test/)
[![License](https://img.shields.io/github/license/AraneaDev/cassandra?label=license&color=yellow)](./LICENSE)
[![Language](https://img.shields.io/github/languages/top/AraneaDev/cassandra)](https://github.com/AraneaDev/cassandra)
[![Last commit](https://img.shields.io/github/last-commit/AraneaDev/cassandra?label=last%20commit)](https://github.com/AraneaDev/cassandra/commits/main)
[![Platform](https://img.shields.io/badge/tested%20on-Linux%20%7C%20macOS-364fc7)](https://github.com/AraneaDev/cassandra/actions/workflows/ci.yml)
[![Conventional Commits](https://img.shields.io/badge/commits-conventional-fe5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org/)
[![Status](https://img.shields.io/badge/status-pre--release-orange)](#install)

</div>

Cassandra remembers failed tool calls in Claude Code. When a call looks likely to fail again, the warning shows what went wrong so you can decide whether to retry.

![A billing test warning and an expanded lint failure](docs/images/pane.svg)

## Install

<!-- aranea-install:start -->
Install from the Aranea marketplace:

```sh
claude plugin marketplace add https://github.com/AraneaDev/aranea-marketplace
claude plugin install cassandra@aranea
```
<!-- aranea-install:end -->

Pre-release. Claude Code builds with plugin mods work from the first session. Older builds need Bun 1.1+ to build the hook binary. Hooks start in the second session.

## Investigate a failure

Open `/cassandra` and press **2** to see calls that would trigger a warning now. Select a failure, compare the workspace with its earlier state and review the command before confirming a retest.

[Warning checks](docs/warnings.md) · [Local storage and redaction](docs/storage.md)

[License](LICENSE) · [Changelog](CHANGELOG.md)
