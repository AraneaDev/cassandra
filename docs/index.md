---
layout: home
title: Cassandra documentation
titleTemplate: false
hero:
  name: Cassandra
  text: "Check what changed before retrying"
  tagline: "Cassandra remembers failed Claude Code calls. Compare the earlier failure with the current workspace and decide whether another attempt makes sense."
  actions:
    - theme: brand
      text: Install
      link: /install
    - theme: alt
      text: Inspect a call
      link: /usage
---

<div class="kn-frame">
<img src="./images/pane.svg" alt="Cassandra shows a billing test warning beside the evidence for an expanded lint failure.">
</div>
<div class="kn-caption">Warnings lists calls that would trigger a warning now. Stale lists calls whose workspace changed.</div>

## Investigate a repeated test failure

1. Open `/cassandra` in Claude Code and press **2** for Warnings.
2. Select the failing command and press **Enter**. Check the exit code and compare the project state with the earlier run.
3. Press **3** to find failures where the workspace has changed. Check whether the change addresses the failure.

## Retest one call

![The confirmation lists the exact billing test command and working directory before you choose Run or Cancel](./images/retest.svg)

Press **R** to inspect the proposed retest. Check the directory and command before choosing **Run**. A success clears the failure. Another failure updates the evidence. Denials and calls without saved input cannot be retested.

- [Use the pane or text report](./usage.md)
- [Learn when a warning appears](./warnings.md)
- [Check local storage and redaction](./storage.md)
- [All Cassandra guides](./README.md)
