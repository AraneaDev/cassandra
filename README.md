<div align="center">

# Cassandra

<img src="docs/media/mark.svg" width="56" alt="">

**Catch a failing call before Claude repeats it.**

[Install](#install) · [Documentation](https://araneadev.github.io/cassandra/) · [Tool page](https://aranea.dev/tools/cassandra)

[![Release](https://img.shields.io/github/v/release/AraneaDev/cassandra?label=release&include_prereleases)](https://github.com/AraneaDev/cassandra/releases)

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
