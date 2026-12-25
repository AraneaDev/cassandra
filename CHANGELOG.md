# Changelog

## [1.2.1](https://github.com/AraneaDev/cassandra/compare/v1.2.0...v1.2.1) (2026-12-25)


### Fixes

* say how many records are above the list, and line up an opened record ([#101](https://github.com/AraneaDev/cassandra/issues/101)) ([a88b551](https://github.com/AraneaDev/cassandra/commit/a88b551bdb1989f22ea706d00b13d886dd34ac5b))

## [1.2.0](https://github.com/AraneaDev/cassandra/compare/v1.1.0...v1.2.0) (2026-12-24)


### Features

* draw the pane in the AraneaDev house style ([#99](https://github.com/AraneaDev/cassandra/issues/99)) ([618aa2e](https://github.com/AraneaDev/cassandra/commit/618aa2eabf422f37aa9d9b85e94c4318837dd6af))


### Fixes

* load again on Claude Code versions that keep modules apart ([618aa2e](https://github.com/AraneaDev/cassandra/commit/618aa2eabf422f37aa9d9b85e94c4318837dd6af))

## [1.1.0](https://github.com/AraneaDev/cassandra/compare/v1.0.0...v1.1.0) (2026-12-21)


### Features

* distinguish retry outcomes and skip warnings when Bash options change ([#97](https://github.com/AraneaDev/cassandra/issues/97)) ([395e720](https://github.com/AraneaDev/cassandra/commit/395e7204e51ae0ec7cf94f6659ccbbc5a3d1a707))

## [1.0.0](https://github.com/AraneaDev/cassandra/compare/v0.0.33...v1.0.0) (2026-12-15)


### Fixes

* build the classic hook on Bun 1.1.0 for the first stable release ([#95](https://github.com/AraneaDev/cassandra/issues/95)) ([b5a19ab](https://github.com/AraneaDev/cassandra/commit/b5a19abb9f26882c2da6b982037f32a21c19cd21))

## [0.0.33](https://github.com/AraneaDev/cassandra/compare/v0.0.32...v0.0.33) (2026-11-01)


### Fixes

* **hooks:** leave quietly while the classic binary is not built ([#84](https://github.com/AraneaDev/cassandra/issues/84)) ([603ccb5](https://github.com/AraneaDev/cassandra/commit/603ccb527a6a2000127491bfc2bafaefaff4c4b5))

## [0.0.32](https://github.com/AraneaDev/cassandra/compare/v0.0.31...v0.0.32) (2026-11-01)


### Features

* **pane:** give the tabs room on a tall pane ([#82](https://github.com/AraneaDev/cassandra/issues/82)) ([fcac94d](https://github.com/AraneaDev/cassandra/commit/fcac94deef55e9b6ca0f3e930ae857797ddd33ec))

## [0.0.31](https://github.com/AraneaDev/cassandra/compare/v0.0.30...v0.0.31) (2026-11-01)


### Features

* **pane:** /cassandra opens the pane, and the pane matches the design ([#78](https://github.com/AraneaDev/cassandra/issues/78)) ([1f3eed2](https://github.com/AraneaDev/cassandra/commit/1f3eed23e7e28f5939aa3dc53a0f98c67f74a779))

## [0.0.30](https://github.com/AraneaDev/cassandra/compare/v0.0.29...v0.0.30) (2026-11-01)


### Features

* **pane:** open the pane on a bare /cassandra you type ([#76](https://github.com/AraneaDev/cassandra/issues/76)) ([b00a12d](https://github.com/AraneaDev/cassandra/commit/b00a12dbc581d0d9bd7f4b4a8c52d00e6055cc8c))

## [0.0.29](https://github.com/AraneaDev/cassandra/compare/v0.0.28...v0.0.29) (2026-11-01)


### Features

* **pane:** tabs, history, retest and a clearer warning ([#74](https://github.com/AraneaDev/cassandra/issues/74)) ([316f73c](https://github.com/AraneaDev/cassandra/commit/316f73cefb331840064dd04a094dfb09dc8e32f8))

## [0.0.28](https://github.com/AraneaDev/cassandra/compare/v0.0.27...v0.0.28) (2026-10-09)


### Performance

* reuse dirty-file hashes when size and mtime are unchanged ([#72](https://github.com/AraneaDev/cassandra/issues/72)) ([471cb86](https://github.com/AraneaDev/cassandra/commit/471cb86cfad31bfa366a13fccfdda073021de0dd))

## [0.0.27](https://github.com/AraneaDev/cassandra/compare/v0.0.26...v0.0.27) (2026-10-09)


### Fixes

* the binary finds its pending marker wherever the command ends up ([#69](https://github.com/AraneaDev/cassandra/issues/69)) ([97242ec](https://github.com/AraneaDev/cassandra/commit/97242ec9fc2308a6243c071731fa94020626c880))

## [0.0.26](https://github.com/AraneaDev/cassandra/compare/v0.0.25...v0.0.26) (2026-10-09)


### Fixes

* pane Forget all deletes exactly the records it counted; short panes show one line ([#67](https://github.com/AraneaDev/cassandra/issues/67)) ([fef9e99](https://github.com/AraneaDev/cassandra/commit/fef9e99929a561d0dc58bf60d44b10734b3987dd))

## [0.0.25](https://github.com/AraneaDev/cassandra/compare/v0.0.24...v0.0.25) (2026-10-09)


### Fixes

* name edits to files that were already dirty when a call failed ([#60](https://github.com/AraneaDev/cassandra/issues/60)) ([acf768e](https://github.com/AraneaDev/cassandra/commit/acf768e7cfc35a050d7f6a39a159fa228e8c7005))

## [0.0.24](https://github.com/AraneaDev/cassandra/compare/v0.0.23...v0.0.24) (2026-10-09)


### Fixes

* pane polish from the [#47](https://github.com/AraneaDev/cassandra/issues/47) review ([#58](https://github.com/AraneaDev/cassandra/issues/58)) ([d2d3522](https://github.com/AraneaDev/cassandra/commit/d2d352262410d7c22567f8498495007aa58114a9))

## [0.0.23](https://github.com/AraneaDev/cassandra/compare/v0.0.22...v0.0.23) (2026-10-09)


### Features

* remember Bash failures per monorepo package ([#56](https://github.com/AraneaDev/cassandra/issues/56)) ([5e437a0](https://github.com/AraneaDev/cassandra/commit/5e437a09f28c30aec0b13f24b3d9e397139f182b))

## [0.0.22](https://github.com/AraneaDev/cassandra/compare/v0.0.21...v0.0.22) (2026-10-09)


### Fixes

* match mtime records across front ends and tidy hand-check findings ([#54](https://github.com/AraneaDev/cassandra/issues/54)) ([6016894](https://github.com/AraneaDev/cassandra/commit/6016894fea7ee046447c2b840c59cccaf1398091))

## [0.0.21](https://github.com/AraneaDev/cassandra/compare/v0.0.20...v0.0.21) (2026-10-09)


### Features

* add the /cassandra pane ([#47](https://github.com/AraneaDev/cassandra/issues/47)) ([29367e0](https://github.com/AraneaDev/cassandra/commit/29367e07344d4c13b2a0b3229c8480087218c18f))

## [0.0.20](https://github.com/AraneaDev/cassandra/compare/v0.0.19...v0.0.20) (2026-10-09)


### Features

* serve /cassandra from the mod and show live failures in the status line ([#45](https://github.com/AraneaDev/cassandra/issues/45)) ([0d2db9a](https://github.com/AraneaDev/cassandra/commit/0d2db9aac30cdbbb3a67ec8a4f41b972297ee868))

## [0.0.19](https://github.com/AraneaDev/cassandra/compare/v0.0.18...v0.0.19) (2026-10-09)


### Features

* remember what made a failed call start working ([#43](https://github.com/AraneaDev/cassandra/issues/43)) ([fcda911](https://github.com/AraneaDev/cassandra/commit/fcda911cc079d99cea6412e8f3e1a9fb267bb944))

## [0.0.18](https://github.com/AraneaDev/cassandra/compare/v0.0.17...v0.0.18) (2026-10-09)


### Features

* let agents query and resolve remembered failures ([#41](https://github.com/AraneaDev/cassandra/issues/41)) ([0f7bc0a](https://github.com/AraneaDev/cassandra/commit/0f7bc0ad51907050d40cacc040fa9e926941d395))

## [0.0.17](https://github.com/AraneaDev/cassandra/compare/v0.0.16...v0.0.17) (2026-10-09)


### Features

* brief subagents and compacted conversations on live dead ends ([#39](https://github.com/AraneaDev/cassandra/issues/39)) ([fb8c15f](https://github.com/AraneaDev/cassandra/commit/fb8c15f3ff69220eda9786d2e495234a39f4848f))

## [0.0.16](https://github.com/AraneaDev/cassandra/compare/v0.0.15...v0.0.16) (2026-10-09)


### Features

* run Cassandra as an in-process Claude Code mod ([#34](https://github.com/AraneaDev/cassandra/issues/34)) ([66394a5](https://github.com/AraneaDev/cassandra/commit/66394a559f02005da0424a2587582d13496233c5))

## [0.0.15](https://github.com/AraneaDev/cassandra/compare/v0.0.14...v0.0.15) (2026-09-16)


### Fixes

* ignore release configuration changes ([#31](https://github.com/AraneaDev/cassandra/issues/31)) ([661e3a0](https://github.com/AraneaDev/cassandra/commit/661e3a0ac1f0bc7bb1eee62e9b787afba9825255))
* keep non-repository paths local ([#29](https://github.com/AraneaDev/cassandra/issues/29)) ([7ee8e99](https://github.com/AraneaDev/cassandra/commit/7ee8e999601c3bd442abbd17f6307031d29a3fef))

## [0.0.14](https://github.com/AraneaDev/cassandra/compare/v0.0.13...v0.0.14) (2026-09-16)


### Continuous integration

* **release:** allow Release Please to be run by hand ([#27](https://github.com/AraneaDev/cassandra/issues/27)) ([81c4564](https://github.com/AraneaDev/cassandra/commit/81c4564919aa5c1a113d1144d4ebcb9c972b3163))

## [0.0.13](https://github.com/AraneaDev/cassandra/compare/v0.0.12...v0.0.13) (2026-09-16)


### Continuous integration

* **pr-title:** check out the base branch, not the pull request's pinned base commit ([#25](https://github.com/AraneaDev/cassandra/issues/25)) ([9397e50](https://github.com/AraneaDev/cassandra/commit/9397e5032d5c80cc61f285861644e0d2262ecf09))

## [0.0.12](https://github.com/AraneaDev/cassandra/compare/v0.0.11...v0.0.12) (2026-09-16)


### Continuous integration

* **pr-title:** share one commit-style rule between CI and the hook ([#23](https://github.com/AraneaDev/cassandra/issues/23)) ([0ece126](https://github.com/AraneaDev/cassandra/commit/0ece126ac94ef7f9668ccafdf0e5bf5d2cbbe48d))

## [0.0.11](https://github.com/AraneaDev/cassandra/compare/v0.0.10...v0.0.11) (2026-09-15)


### Continuous integration

* **pr-title:** refuse a pull request title that is not a Conventional Commit ([#21](https://github.com/AraneaDev/cassandra/issues/21)) ([d51a130](https://github.com/AraneaDev/cassandra/commit/d51a1307689b7ad8ddb9f6d36d94441b28c3cd80))

## [0.0.10](https://github.com/AraneaDev/cassandra/compare/v0.0.9...v0.0.10) (2026-09-15)


### Documentation

* **readme:** credit the author and link the write-up ([#19](https://github.com/AraneaDev/cassandra/issues/19)) ([f018166](https://github.com/AraneaDev/cassandra/commit/f018166521ff088f9c37025733fcd2a1fb2eef4d))

## [0.0.9](https://github.com/AraneaDev/cassandra/compare/v0.0.8...v0.0.9) (2026-09-08)


### Continuous integration

* scope the concurrency group to the pull request, not the base branch ([#17](https://github.com/AraneaDev/cassandra/issues/17)) ([eb9f3ec](https://github.com/AraneaDev/cassandra/commit/eb9f3ecd55cfd9b8113e34047dee05e0431464b7))

## [0.0.8](https://github.com/AraneaDev/cassandra/compare/v0.0.7...v0.0.8) (2026-09-08)


### Continuous integration

* cancel superseded runs and give every job a timeout ([#15](https://github.com/AraneaDev/cassandra/issues/15)) ([e6b6118](https://github.com/AraneaDev/cassandra/commit/e6b61187f537dfc246bf8455cc6d6ed9826a0ec7))

## [0.0.7](https://github.com/AraneaDev/cassandra/compare/v0.0.6...v0.0.7) (2026-09-01)


### Fixes

* ask for the list in a fenced block ([#13](https://github.com/AraneaDev/cassandra/issues/13)) ([0294622](https://github.com/AraneaDev/cassandra/commit/0294622a3cb067a7ac84a0aebabe7dcdd0930901))

## [0.0.6](https://github.com/AraneaDev/cassandra/compare/v0.0.5...v0.0.6) (2026-09-01)


### Documentation

* link the project site from the readme ([#12](https://github.com/AraneaDev/cassandra/issues/12)) ([ea7cd90](https://github.com/AraneaDev/cassandra/commit/ea7cd907e49ed9589b54862a2c110cc83b2258bd))
* point the badge at the renamed /tools section ([#10](https://github.com/AraneaDev/cassandra/issues/10)) ([d15147c](https://github.com/AraneaDev/cassandra/commit/d15147cd3e83768598ef1083e6e016038d2bc7e6))

## [0.0.5](https://github.com/AraneaDev/cassandra/compare/v0.0.4...v0.0.5) (2026-08-30)


### Documentation

* name the SSH clone failure in the install section ([#8](https://github.com/AraneaDev/cassandra/issues/8)) ([983259f](https://github.com/AraneaDev/cassandra/commit/983259f91601d2a978c4869239c0b9ba8b70a074))

## [0.0.4](https://github.com/AraneaDev/cassandra/compare/v0.0.3...v0.0.4) (2026-08-28)


### Continuous integration

* move off the actions still running on Node 20 ([#6](https://github.com/AraneaDev/cassandra/issues/6)) ([b12fbac](https://github.com/AraneaDev/cassandra/commit/b12fbac102b67c99d4bffe60ccf9ed0853f9af22))

## [0.0.3](https://github.com/AraneaDev/cassandra/compare/v0.0.2...v0.0.3) (2026-08-28)


### Fixes

* install from the marketplace that actually carries this plugin ([#4](https://github.com/AraneaDev/cassandra/issues/4)) ([45d6c03](https://github.com/AraneaDev/cassandra/commit/45d6c03e569d4454c5397995213d606f65683d1f))

## [0.0.2](https://github.com/AraneaDev/cassandra/compare/v0.0.1...v0.0.2) (2026-08-28)


### Documentation

* stop saying the same thing twice, and drop a hollow contrast ([#2](https://github.com/AraneaDev/cassandra/issues/2)) ([c04d43b](https://github.com/AraneaDev/cassandra/commit/c04d43b9208ef1d45e8d6dfb39fbfd0ca6069918))

## 0.0.1 (2026-08-28)


### Features

* add the cassandra CLI and slash command ([abafce0](https://github.com/AraneaDev/cassandra/commit/abafce005ceb2ae11b82b36da1de04291335f153))
* compile the hook binary and wire the plugin's six events ([85fd6c7](https://github.com/AraneaDev/cassandra/commit/85fd6c7856f789ae18c6d4c487087fc980aec6e0))
* count compactions per session for boundary attribution ([d0328dd](https://github.com/AraneaDev/cassandra/commit/d0328dd0fa8b167427c5e978e81dc0610de72a27))
* fingerprint Bash and MCP calls with stingy normalization ([230d39e](https://github.com/AraneaDev/cassandra/commit/230d39eb8def9ad358cf64a5c38b4e2ed173715b))
* log warning efficacy and attribute each warning to a boundary ([fb2ccd9](https://github.com/AraneaDev/cassandra/commit/fb2ccd940b1e64f414301c3198ba7dabd394e9ce))
* probe workspace freshness with a git path and a bounded mtime fallback ([dd775fa](https://github.com/AraneaDev/cassandra/commit/dd775faf7b04bccd5f3d83abf7a45f6a15f24cf0))
* resolve data root, repo root and per-project index paths ([993dcfa](https://github.com/AraneaDev/cassandra/commit/993dcfa3ce8d35b2b0320fb258cfb4a0a7af7263))
* route hook events through record, gate and warn paths ([df2668f](https://github.com/AraneaDev/cassandra/commit/df2668fe61b3f63479104fb055bf3d1d41bf5059))
* store, increment and self-heal failure records ([28772f7](https://github.com/AraneaDev/cassandra/commit/28772f7c1a8e032097819e8d96a1cf91ea6e974f))


### Fixes

* accept the hash prefix that list actually prints ([bd17c52](https://github.com/AraneaDev/cassandra/commit/bd17c52e27fa830459c06e78d69a9368df1010ea))
* anchor matcher patterns to avoid over-matching tool names ([2d42ad3](https://github.com/AraneaDev/cassandra/commit/2d42ad3ad03dfa043fc3fd8f49765d67b865a27d))
* correct boundary attribution and validate event shapes ([be2b7d7](https://github.com/AraneaDev/cassandra/commit/be2b7d7749d114dc0a614c6f1b722d759bf1e906))
* guard every derived path segment behind one shared sanitizer ([a38b325](https://github.com/AraneaDev/cassandra/commit/a38b325be2e282b58817ddafc3e54b0c0d586b25))
* guard pendingPath against path traversal via degenerate inputs ([ad99aab](https://github.com/AraneaDev/cassandra/commit/ad99aab12ebd27280b7f896084c6028c8ef1647e))
* handle non-string tool_use_id and hook_event_name; widen fuzz with unwritable-path test ([e33a3df](https://github.com/AraneaDev/cassandra/commit/e33a3dff7f99f30b0b11ce046edd67e02d36ede5))
* name the scope the freshness probe actually checked ([8fb95c3](https://github.com/AraneaDev/cassandra/commit/8fb95c3f9c29e3ce077652d360e567b5f8fd4bc1))
* preserve newlines when normalising commands ([aa25e6a](https://github.com/AraneaDev/cassandra/commit/aa25e6ac0ae64c36ff875c31340abf19220c88e6))
* replace stray control bytes in the plan with escape sequences ([15f82ca](https://github.com/AraneaDev/cassandra/commit/15f82ca326c7977a5d445c0fd9af6969b7f919b0))
* stage and rename record writes, and sweep stale pending markers ([d40d7dc](https://github.com/AraneaDev/cassandra/commit/d40d7dcf90f6b1afd7d44cf486fc1e2312b9f556))
* stop markdownlint from linting the git-ignored .superpowers workspace ([5c5dfe7](https://github.com/AraneaDev/cassandra/commit/5c5dfe70f6a01050e5c070a67d71d4a94c8eb9f3))
* stop the mtime walk conflating unreadable subtrees with deleted ones ([8539520](https://github.com/AraneaDev/cassandra/commit/85395208db69c9fd92af4c5cf04d301f3406e742))
* strip control characters from the stored excerpt and fence it on replay ([7f8839d](https://github.com/AraneaDev/cassandra/commit/7f8839d71b49d12147247d04b0de0ebd07d159fb))
* two defects found by running the plugin for real ([9afdad5](https://github.com/AraneaDev/cassandra/commit/9afdad5f6d98a134abc530ae9657e7a4c7ebb2fb))
* validate all required fields and handle stray index entries ([99db3dd](https://github.com/AraneaDev/cassandra/commit/99db3dd638d30c66d48007470d7269e7e3eb1325))


### Documentation

* add Cassandra design spec ([368a3a9](https://github.com/AraneaDev/cassandra/commit/368a3a95d30f932b72b091f2dea468ac9fae23ff))
* add Cassandra implementation plan ([2df90e5](https://github.com/AraneaDev/cassandra/commit/2df90e542ca4ff5d47963213a1482592ac68a8a0))
* add README and close the PostCompact wiring gap in the spec ([2992edf](https://github.com/AraneaDev/cassandra/commit/2992edf73c025a9c3655a7c4e8295c80f4930fd3))
* correct the overhead figure, what Cassandra reads, and the probe outlier ([e94885d](https://github.com/AraneaDev/cassandra/commit/e94885dc8891f67563857704dd57461ef3acdd5b))
* correct the test-count badge ([17fa0c7](https://github.com/AraneaDev/cassandra/commit/17fa0c79a69f8b6382b1150c70f8c0f269f5eea9))
* tighten Cassandra spec after self-review ([225eab1](https://github.com/AraneaDev/cassandra/commit/225eab13e7382cc3ffd1eb7b89d3d31eab132ca6))


### Tests

* assert the hook never throws, never exits non-zero and never emits stray stdout ([6563b15](https://github.com/AraneaDev/cassandra/commit/6563b151aa8242e199fb36db71f1a080d8ace1f3))
* cover the CLI refusal of a hash that is not a fingerprint ([27e2b3a](https://github.com/AraneaDev/cassandra/commit/27e2b3a8a25a07b0e3cfed7b0c1bf3c3754603ad))
* discriminate the agentId wiring in attributeBoundary ([10bc100](https://github.com/AraneaDev/cassandra/commit/10bc10091201ad0342d55776c66579a3714f1d75))
* drive a non-ENOENT failure through the mtime walk ([aaf9b90](https://github.com/AraneaDev/cassandra/commit/aaf9b90b62d9f1c4387f6c59102952a677eb6982))
* exercise the hook against payloads harvested from real transcripts ([c353b12](https://github.com/AraneaDev/cassandra/commit/c353b12fbe368eb26a548565495bc22bc7467c96))
* **fixtures:** exercise warning emission on real harvested payloads ([e7c6b52](https://github.com/AraneaDev/cassandra/commit/e7c6b528184feba601d61be22062cfa0fa1b9e14))
* hold the fixture replay to a proportional warning floor ([e95fef1](https://github.com/AraneaDev/cassandra/commit/e95fef1b71732070b895fed37dc802f91b1e688a))
* make the four robustness shape assertions actually execute ([205c190](https://github.com/AraneaDev/cassandra/commit/205c190acd731a7b20f60b366eb0893e111b4739))
* record the freshness probe baseline across real repositories ([99f2d3d](https://github.com/AraneaDev/cassandra/commit/99f2d3d1e1c3732b7ca490b2534442eae820bbfc))
* rename test to describe what it actually exercises ([5f8f6d1](https://github.com/AraneaDev/cassandra/commit/5f8f6d11e589eb1b9239e058467cc2311fd82530))
* run everywhere, not only on the machine that wrote them ([9051e2b](https://github.com/AraneaDev/cassandra/commit/9051e2bead909cd6bb293b6f20d86119ad46c804))


### Continuous integration

* run the checks the other plugins in this marketplace run ([609a5e0](https://github.com/AraneaDev/cassandra/commit/609a5e02b938d3e084955a54923bf5c1a3f98d4c))


### Refactoring

* drop the project-wide knip export suppression ([91f0506](https://github.com/AraneaDev/cassandra/commit/91f05061006248c8089bc13edbddd9bb09b68130))
