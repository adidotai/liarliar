# Cross-platform matrix

Last updated 2026-12-23. **Unit tests** are `node --test`. **Integration tests** spawn the hook script with recorded
payloads (part of `node --test`), and from 0.1.2 also run the exact `hooks.json` commands through bash
([`e2e/hook-smoke.sh`](../../e2e/hook-smoke.sh)). A **live hook test** is a real Claude Code session in which the hooks
fired. A pass in the first two columns is not evidence for the third.

Status: **Passed** (all three columns), **Partially verified** (some), **Not tested**, **Failed**.

## Claude Code, skill and hooks

| OS | Shell | Runtime | Unit tests | Integration tests | Live hook test | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Linux (cloud container) | bash | Node 22.24.0, Claude Code 2.1.355 | Passed 2026-12-22, 136 of 136 | Passed 2026-12-22, including `hook-smoke.sh` | Passed 2026-12-22, headless and interactive ([runs](../verification.md)) | Passed |
| Windows 11 | Git Bash | Claude Code 2.1.311 | Passed 2026-11-04 | Passed 2026-11-04 | Passed 2026-11-04, headless ([runs](../verification.md)); not repeated on 0.1.1 or 0.1.2 | Passed for 0.1.0 |
| Ubuntu (GitHub runner) | bash | Node 18 and 22 | Passed 2026-12-23 ([CI][ci]) | Passed 2026-12-23, including `hook-smoke.sh` ([CI][ci]) | Not tested | Partially verified |
| Windows (GitHub runner) | PowerShell for the tests, Git Bash for the hooks | Node 18 and 22 | Passed 2026-12-23, 135 of 136 with 1 skipped on Node 22 ([CI][ci]) | Passed 2026-12-23, including `hook-smoke.sh` ([CI][ci]) | Not tested on this runner | Partially verified |
| macOS (GitHub runner) | bash | Node 22 (the Node 18 job was still queued when this was written) | Passed 2026-12-23 ([CI][ci]) | Passed 2026-12-23, including `hook-smoke.sh` ([CI][ci]) | Not tested | Partially verified |
| macOS (GitHub runner) | zsh | Node 22 (the Node 18 job was still queued when this was written) | Passed 2026-12-23 ([CI][ci]) | Hook script passed 2026-12-23 ([CI][ci]); the hooks themselves always run in bash | Not tested | Partially verified |

[ci]: https://github.com/adidotai/liarliar/actions/runs/51273096539

The CI results above are for the 0.1.2 code, commit `41ab145`.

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
