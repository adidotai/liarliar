# Cross-platform matrix

Last updated 2026-12-22. **Unit tests** are `node --test`. **Integration tests** spawn the hook script with recorded
payloads (part of `node --test`), and from 0.1.2 also run the exact `hooks.json` commands through bash
([`e2e/hook-smoke.sh`](../../e2e/hook-smoke.sh)). A **live hook test** is a real Claude Code session in which the hooks
fired. A pass in the first two columns is not evidence for the third.

Status: **Passed** (all three columns), **Partially verified** (some), **Not tested**, **Failed**.

## Claude Code, skill and hooks

| OS | Shell | Runtime | Unit tests | Integration tests | Live hook test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Linux (cloud container) | bash | Node 22.24.0, Claude Code 2.1.355 | Passed 2026-12-22, 136 of 136 | Passed 2026-12-22, including `hook-smoke.sh` | Passed 2026-12-22, headless and interactive ([runs](../verification.md)) | Passed |
| Windows 11 | Git Bash | Claude Code 2.1.311 | Passed 2026-11-04 | Passed 2026-11-04 | Passed 2026-11-04, headless ([runs](../verification.md)); not repeated on 0.1.1 or 0.1.2 | Passed for 0.1.0 |
| Ubuntu (GitHub runner) | bash | Node 18 and 22 | Passed 2026-11-19 ([CI][ci]) | Hook script passed 2026-11-19 ([CI][ci]); `hook-smoke.sh` not yet run in CI | Not tested | Partially verified |
| Windows (GitHub runner) | PowerShell | Node 18 and 22 | Passed 2026-11-19 ([CI][ci]) | Hook script passed 2026-11-19 ([CI][ci]); `hook-smoke.sh` not yet run in CI | Not tested | Partially verified |
| macOS (GitHub runner) | bash | Node 18 and 22 | Passed 2026-11-19 ([CI][ci]) | Hook script passed 2026-11-19 ([CI][ci]); `hook-smoke.sh` not yet run in CI | Not tested | Partially verified |
| macOS | zsh | – | Not tested; added to CI in 0.1.2, first run pending | Not tested | Not tested | Not tested |

[ci]: https://github.com/adidotai/liarliar/actions/runs/44526624163

The CI results above are for 0.1.1. The 0.1.2 workflow has not run yet: it runs on the first push of the branch, and this
table should be updated from that run.

The shell you type in matters little for the hooks: `hooks.json` asks for bash whatever the user's shell is. On Windows
that means Git Bash has to be installed.

## Other agents, skill only

There are no hooks here, so there is nothing to enforce and no live hook test to report.

| Agent | Install command run | Skill behavior in the agent |
| --- | --- | --- |
| Codex, Cursor, Gemini CLI, OpenCode, Windsurf | `npx skills add adidotai/liarliar`, 2026-12-22, Linux: SKILL.md installed | Not tested |
| Gemini CLI extension (`gemini extensions install`) | Not tested | Not tested |
| Native plugin loading in Codex and Cursor | Not tested | Not tested |
| claude.ai and ChatGPT upload | Not tested | Not tested |

## Reproduce

```bash
node --test
bash e2e/hook-smoke.sh
```

The live runs cost plan usage or API credit; [`e2e/README.md`](../../e2e/README.md) explains them.

## Help wanted

One live session on macOS would fill the largest gap in this table. Run `claude --plugin-dir .` in a clone, ask for a small
code change, and send a [compatibility report](https://github.com/adidotai/liarliar/issues/new?template=compatibility_report.yml).
