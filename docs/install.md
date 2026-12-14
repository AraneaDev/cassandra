# Install Cassandra

## Install

Install from the Aranea marketplace:

```sh
claude plugin marketplace add https://github.com/AraneaDev/aranea-marketplace
claude plugin install cassandra@aranea
```

Cassandra is in **pre-release**. On Claude Code builds that load plugin mods, it works
from the first session without Bun. Older builds need [Bun](https://bun.sh/) 1.1 or later
on `PATH` to build the hook binary during the first session. Hooks start in the second.
