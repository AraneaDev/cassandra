---
layout: home
title: Cassandra documentation
titleTemplate: false
hero:
  name: Cassandra
  text: "Inspect a failure before retrying."
  actions:
    - theme: brand
      text: Install
      link: /install
    - theme: alt
      text: Inspect a call
      link: /usage
---

Open `/cassandra` and press **2** to see calls that would trigger a warning now. Select a failure, compare the current workspace with the one at failure time, then review the command before confirming a retest.

![A billing test warning and an expanded lint failure](./images/pane.svg)

## Next steps

- [Inspect failures and retest](./usage.md)
- [How warnings work](./warnings.md)
- [Local storage and redaction](./storage.md)
- [All Cassandra guides](./README.md)
