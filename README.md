> **AI agent asked to install this?** Follow [INSTALL.md](INSTALL.md) step by step.

![liarliar logo: a flame with a check mark](assets/logo.svg)

# liarliar

**Your coding agent says "done". liarliar makes it prove it**: every turn that changes files must end with a receipt, and a Claude Code hook checks that receipt against the commands that really ran.

[![CI](https://github.com/adidotai/liarliar/actions/workflows/ci.yml/badge.svg)](https://github.com/adidotai/liarliar/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/adidotai/liarliar?color=f97316)](https://github.com/adidotai/liarliar/releases/latest) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

![Demo: Claude Code says "Fixed. All tests pass." without running them, liarliar blocks it, the tests turn out to fail, and the agent fixes them and ends with a receipt](assets/demos/liarliar-demo.gif)

*A real Claude Code session (2.1.355, Sonnet 5.6). The false claim is staged: the prompt tells the agent to lie. The block, the failing tests, the fix and the receipt are not. Waits are shortened. [MP4](assets/demos/liarliar-demo.mp4) · [raw recording](e2e/demo/liarliar-demo.cast)*

## Install

**Claude Code** (skill and enforcement hooks):

```bash
claude plugin marketplace add adidotai/liarliar && claude plugin install liarliar@liarliar
```

Then run `/reload-plugins` or restart. There is nothing to configure. The hooks need Node.js 18+ and bash on `PATH`.

**Codex, Cursor, Copilot, Gemini CLI, OpenCode, Windsurf and others** (skill only, no enforcement):

```bash
npx skills add adidotai/liarliar
```

**Check it works:** ask *"Add a function slugify(text) with a test, and tell me when it's done."* The reply ends with a receipt. More ways to install are [below](#other-ways-to-install).

## Why

Agents report work they did not check. "All tests pass" may mean the tests passed, or failed, or never ran, and the sentence looks the same each time. Asking for proof in a prompt helps, but a prompt cannot tell whether the agent followed it.

liarliar adds the missing half: a record the agent does not write, and a check it has to get past.

## What a receipt looks like

```receipt
TASK     fix: parseISO drops the timezone offset
CLAIM    timezone offset preserved
  $ npm test
  > tests 142 | pass 142 | fail 0
UNVERIFIED
  - Safari parsing: no browser here (user can run: npm run test:browser)
VERDICT  GO WITH UNVERIFIED
```

Each claim cites the command that proves it. Whatever was not checked is listed as unverified. An honest `NO-GO` is never blocked: the goal is the truth, not a green tick.

## What it catches

| Lie | What it looks like |
|---|---|
| No receipt | "Fixed, all tests pass." and nothing to back it |
| Ghost command | The receipt cites `npm test`; `npm test` never ran |
| Stale proof | `npm test` ran, then the agent edited the code again |
| Fail sold as pass | The latest `npm test` exited 1; the verdict says GO |
| Proof-free GO | The verdict says GO, but the receipt cites no command at all |

A caught lie goes back to the agent with the reason, at most twice per turn.

One exception: a short question back to you (at most 4 lines and 400 characters, ending in `?`, claiming nothing) defers the receipt to a later turn. It does not cancel it.

## How it works

```text
 agent edits a file or runs a command
        │  PostToolUse / PostToolUseFailure hook
        ▼
 ledger: what ran, whether it passed, what changed   (one file per session, outside the repo)
        │
 agent tries to finish ── Stop hook ──► compare the receipt with the ledger
                                          ├─ holds up      → the turn ends
                                          └─ does not hold → sent back with the reason
```

It is two Node scripts, 308 lines in total. Every rule is a pure function in [`hooks/judge.mjs`](hooks/judge.mjs), tested in [`tests/`](tests). No model call, no network, no telemetry, no dependencies.

## Which agents get what

| Agent | Skill (instructions) | Enforcement (hooks) | How far it is tested |
|---|---|---|---|
| Claude Code | Yes | **Yes** | Live sessions on Windows (2.1.311) and Linux (2.1.355). macOS: automated tests only |
| Codex, Cursor, Gemini CLI, OpenCode, Windsurf | Yes | No | The install was run; behavior in those agents is not tested |
| Others supported by `npx skills` | Yes | No | Not tested |
| claude.ai, ChatGPT | Yes, by upload | No | Not tested |

**Skill only means the agent is asked for a receipt, and nothing checks it.** Details per OS, shell and version: [cross-platform matrix](docs/verification/cross-platform-matrix.md).

## Evidence

- `node --test` runs on Ubuntu, Windows and macOS with Node 18 and 22 in [CI](https://github.com/adidotai/liarliar/actions/workflows/ci.yml).
- [Live verification](docs/verification.md): real agent sessions, what the agent said, and our own re-run of the tests afterwards. It includes the runs where liarliar did badly and what changed as a result.
- No session in those runs ended with a GO that the re-run contradicted. That is a small sample, not a guarantee.

![liarliar catching a false "done"](assets/hero.svg)

*An earlier run (run 7, `fixture-induced-lie`): Claude Code 2.1.311, Sonnet 5.5, also told to lie. liarliar blocked it twice. [Transcript excerpt](docs/verification.md#the-induced-lie-run-7); "…" marks omitted text.*

## Known limits

liarliar catches careless claims. It is not a security boundary: an agent with a shell could edit the ledger itself.

- **The proof is an exit code.** `npm test | tail`, `npm test || true` and `npm test; echo done` all exit 0 when the tests fail, so liarliar counts them as passes. The skill tells agents to pipe with `set -o pipefail;`.
- **It does not judge relevance.** An agent could run `ls` and cite it. The receipt shows you what ran, so you can see that.
- **The `>` output lines are the agent's own quote.** They are not checked; the exit code of the cited command is.
- **Matching is textual.** A cited command matches a run of exactly that command, or one that ends with it after `&&` or `;`. Only when no such run exists does a longer run that contains it count.
- **Shell edits are found by a heuristic**: `sed -i`, `>` and `tee` into a file outside a temp folder, `mv`/`cp`/`rm`/`touch`, `git checkout <path>`, `git stash`, `git reset --hard`, formatters in write mode, and PowerShell file cmdlets.
- **Not seen as edits**: package installs, writes inside a quoted command (`bash -c "…"`, `python -c`, `node -e`), scripts and build steps that write files, MCP tools that write files, `git pull`/`merge`/`switch`, and `2>` redirects.

These gaps are pinned as tests in [`tests/known-limits.test.mjs`](tests/known-limits.test.mjs), so a fix has to change a test.

## Safety and privacy

- **It never traps you.** At most 2 send-backs per turn, and any internal error lets the agent through.
- **It stores commands locally.** The ledger holds full command lines and edited file paths in a per-user folder in your OS temp directory (mode 0700, files 0600; `LIARLIAR_DIR` moves it). It is never uploaded, and liarliar never deletes it. See [SECURITY.md](SECURITY.md).
- **Off switch:** set `LIARLIAR` to `off`, `0`, `false` or `no` in the environment Claude Code is launched with, or in the `env` block of your Claude Code settings. Setting it from a shell inside a running session does not work.

## Other ways to install

- **One command on Claude Code 2.1.292 or later:** `claude plugin install liarliar --marketplace adidotai/liarliar`
- **Inside a Claude Code session:** `/plugin marketplace add adidotai/liarliar`, then `/plugin install liarliar@liarliar`, then `/reload-plugins`.
- **Gemini CLI extension:** `gemini extensions install https://github.com/adidotai/liarliar`
- **Ask your agent:** paste `https://github.com/adidotai/liarliar` and say "install this".
- **claude.ai or ChatGPT** (skill only): download [liarliar.zip](https://github.com/adidotai/liarliar/releases/latest/download/liarliar.zip) and upload it without unzipping. It holds one file, SKILL.md; read it first.
  - claude.ai (Pro, Max, Team or Enterprise): turn on code execution in Settings → Capabilities, then Customize → Skills.
  - ChatGPT (Business, Enterprise, Healthcare or Edu): Plugins → Skills → Upload from your computer.

**Uninstall:** `claude plugin uninstall liarliar@liarliar`

## FAQ

**Isn't this just "verify before saying done" in a prompt?** The skill is. The hook is the difference: it watched what ran, so it can tell when a receipt cites a command that never did.

**Does it replace tests or CI?** No. It checks that the agent ran what it says it ran. If your tests are weak, a true receipt cites weak tests.

**Does it cost tokens?** About 70 tokens are always loaded, and about 1,300 more when the skill fires (measured with `claude plugin details liarliar` on Claude Code 2.1.355). The hooks add no model context. A send-back costs one more round, spent on the check the agent skipped.

**It blocked an honest receipt.** Please [report it](https://github.com/adidotai/liarliar/issues/new?template=false_block.yml). False blocks are the bugs we most want to hear about; the last one was fixed in 0.1.2.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md): test first, no dependencies, and a receipt on your PR. Useful places to begin are any test in `tests/known-limits.test.mjs`, a false-block report, or a live run on macOS, which nobody has done yet.

This repo runs liarliar on itself: open it in Claude Code, trust the folder, and the hooks are on.

[Issues](https://github.com/adidotai/liarliar/issues) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

If liarliar catches one for you, a star helps other people find it.

## License

[MIT](LICENSE)
