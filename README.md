<div align="center">

# Cassandra

**She spoke truly and no one checked.**
**Cassandra remembers the tool calls that already failed you.**

[![Release](https://img.shields.io/github/v/release/AraneaDev/cassandra?label=release&include_prereleases)](https://github.com/AraneaDev/cassandra/releases)
[![Tool page](https://img.shields.io/badge/tool%20page-aranea.dev-0b7285)](https://aranea.dev/tools/cassandra)
[![License](https://img.shields.io/github/license/AraneaDev/cassandra?label=license&color=yellow)](./LICENSE)

</div>

Cassandra is a Claude Code plugin that remembers failed Bash and MCP calls per project.
When an agent repeats a call and the workspace still looks the same, Cassandra shows the
previous error. The agent can run the call anyway.

Say a billing test failed yesterday. Today a new session runs the same test. Cassandra
can show the rounding error and which files changed the last time the test started passing.

![Cassandra showing the billing test warning and an expanded lint failure in the acme-api demo project](docs/images/pane.svg)

## Install

<!-- aranea-install:start -->
Install from the Aranea marketplace:

```sh
claude plugin marketplace add https://github.com/AraneaDev/aranea-marketplace
claude plugin install cassandra@aranea
```
<!-- aranea-install:end -->

Cassandra is in **pre-release**. On Claude Code builds that load plugin mods, it works
from the first session without Bun. Older builds need [Bun](https://bun.sh/) 1.1 or later
on `PATH` to build the hook binary during the first session. Hooks start in the second.

## Inspect a failure

Type `/cassandra` in an interactive session with mods. Press **2** to see which calls
would warn now, select one with the arrow keys and press **Enter** to see why it failed.
Press **r** to review a retest. It runs only after you confirm the exact call.

For a text report, use `/cassandra:report`. The report and shell CLI always need Bun.

Records stay on your machine and can include tool input and output. Cassandra redacts
recognised secrets, but unfamiliar formats can survive. It never reads your prompts.

## Documentation

- [Using Cassandra](docs/usage.md) covers shortcuts, retests, reports and warning statistics.
- [How warnings work](docs/warnings.md) explains matching, briefings, fix notes and agent tools.
- [Local data](docs/storage.md) covers retention, redaction and file permissions.
- [Development](docs/development.md) covers tests, both plugin implementations and benchmarks.

## License

MIT.

---

Built by [Tim Schipper](https://tim-schipper.nl/en) and released as open source under
[aranea.dev](https://aranea.dev).
