# Local data

Cassandra keeps records per project in the plugin data directory and sends no telemetry.
It never reads your prompts. A successful call clears the failure and can leave a
[fix note](warnings.md#fix-notes). Use [the CLI](usage.md#commands) to forget a record
and its fix note or clear all records for a project.

## What a record contains

- Up to 240 characters of the tool error or denial reason. Cassandra strips control
  characters and labels the excerpt as untrusted tool output in warnings.
- Up to 16,384 characters of sanitised output for the pane. The agent gets only the excerpt.
- The input and working directory for retesting, unless input exceeds 16 KB or appears
  to contain a secret.
- Separately, the stats log stores the sanitised reason an agent gives to `resolve`,
  capped at 240 characters.

## Redaction

Redaction relies on known patterns. **An unfamiliar secret can remain in the record.**
Cassandra strips terminal escape sequences and replaces recognised values with
`[redacted]`. Patterns cover GitHub, OpenAI, Anthropic, AWS and Slack tokens, JWTs,
Bearer and Basic credentials, passwords in URLs, PEM private keys and values following
keys such as `password=`, `api_key:` and `--token`.

The call label, output, excerpt and resolution reason are filtered before storage.
The pane, warnings, briefings and CLI list and detail views filter stored call labels
and output again. For Bash, the decision to omit retest input checks only the command.

## File permissions

When the data directory is Cassandra's own (the plugin data directory, or the default
`~/.cassandra`), both front ends make it owner-only (0700) at the first write into it, so
other users on the machine cannot reach any file inside it, files written by older
versions included. A directory you name with `CASSANDRA_HOME` keeps its own mode. The
binary also creates its files 0600 and its directories 0700. The mod sets the directory
with `chmod 700`. Claude Code's file API takes no file mode, so a file the mod creates
keeps the default permissions inside that directory. This is best effort: when the mode
cannot be set, Cassandra still records the failure.
