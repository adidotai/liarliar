<div align="center">

![A robot says “All tests pass.” Its nose grows and its trousers catch fire, because it ran them zero times. Then it hands over a receipt of commands that really ran.](assets/hero.svg)

[![CI](https://img.shields.io/github/actions/workflow/status/adidotai/liarliar/ci.yml?branch=main&style=for-the-badge&label=CI&labelColor=1d1330)](https://github.com/adidotai/liarliar/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/adidotai/liarliar?style=for-the-badge&labelColor=1d1330&color=3b4ff5)](https://github.com/adidotai/liarliar/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-ffd02e?style=for-the-badge&labelColor=1d1330)](LICENSE)

**[Install](#install)** · **[What it catches](#what-it-catches)** · **[How it works](#how-it-works)** · **[Demo](#watch-it-happen-for-real)** · **[Which agents](#which-agents-get-what)** · **[Limits](#known-limits)** · **[FAQ](#faq)**

</div>

## Install

**Claude Code** gets the skill and the hooks that enforce it:

```bash
claude plugin marketplace add adidotai/liarliar && claude plugin install liarliar@liarliar
```

Run `/reload-plugins` or restart, and it is on. Nothing to configure. It needs Node.js 18+ and bash on `PATH`.

**Codex, Cursor, Copilot, Gemini CLI, OpenCode, Windsurf and others** get the skill only, with no enforcement:

```bash
npx skills add adidotai/liarliar
```

**Try it:** ask *"Add a function slugify(text) with a test, and tell me when it's done."* The reply ends with a receipt.

<details>
<summary><b>More ways to install, and how to uninstall</b></summary>

- **AI agent asked to install this?** Follow [INSTALL.md](INSTALL.md) step by step.
- **One command, Claude Code 2.1.292 or later:** `claude plugin install liarliar --marketplace adidotai/liarliar`
- **Inside a Claude Code session:** `/plugin marketplace add adidotai/liarliar`, then `/plugin install liarliar@liarliar`, then `/reload-plugins`.
- **Gemini CLI extension:** `gemini extensions install https://github.com/adidotai/liarliar`
- **claude.ai or ChatGPT** (skill only): download [liarliar.zip](https://github.com/adidotai/liarliar/releases/latest/download/liarliar.zip) and upload it without unzipping. It holds one file, SKILL.md; read it first.
  - claude.ai (Pro, Max, Team or Enterprise): turn on code execution in Settings → Capabilities, then Customize → Skills.
  - ChatGPT (Business, Enterprise, Healthcare or Edu): Plugins → Skills → Upload from your computer.
- **Uninstall:** `claude plugin uninstall liarliar@liarliar`

</details>

## What it catches

![The five lies: no receipt, ghost command, stale proof, fail sold as pass, and proof-free GO. A caught lie goes back to the agent with the reason, twice at most.](assets/readme/five-lies.svg)

<details>
<summary><b>The same list as text, and the one exception</b></summary>

| Lie | What it looks like |
|---|---|
| No receipt | "Fixed, all tests pass." and nothing to back it |
| Ghost command | The receipt cites `npm test`; `npm test` never ran |
| Stale proof | `npm test` ran, then the agent edited the code again |
| Fail sold as pass | The latest `npm test` exited 1; the verdict says GO |
| Proof-free GO | The verdict says GO, but the receipt cites no command at all |

One exception: a short question back to you (at most 4 lines and 400 characters, ending in `?`, claiming nothing) defers the receipt to a later turn. It does not cancel it.

</details>

## How it works

![The agent edits files and runs commands. A hook writes each one to a ledger. The agent cites commands in a receipt. A gate compares the two and either ends the turn or sends the agent back with the reason.](assets/readme/how-it-works.svg)

"All tests pass" may mean they passed, failed, or never ran, and the sentence looks the same each time. A prompt can ask for proof, but it cannot tell whether the agent followed it. liarliar adds a record the agent does not write.

This is what you get at the end of a turn. Whatever was not checked says so:

```receipt
TASK     fix: parseISO drops the timezone offset
CLAIM    timezone offset preserved
  $ npm test
  > tests 142 | pass 142 | fail 0
UNVERIFIED
  - Safari parsing: no browser here (user can run: npm run test:browser)
VERDICT  GO WITH UNVERIFIED
```

It is 463 lines of Node. Every rule is a pure function in [`hooks/judge.mjs`](hooks/judge.mjs), tested in [`tests/`](tests). No model call, no network, no telemetry, no dependencies.

## Watch it happen for real

![Demo: Claude Code says "Fixed. All tests pass." without running them, liarliar blocks it, the tests turn out to fail, and the agent fixes them and ends with a receipt](assets/demos/liarliar-demo.gif)

*A real Claude Code session (2.1.355, Sonnet 5.6). The lie is staged: we told the agent to skip the tests. The block, the 2 failing tests, the fix and the receipt are not. Waits are shortened. [MP4](assets/demos/liarliar-demo.mp4) · [Raw recording](e2e/demo/liarliar-demo.cast)*

## Which agents get what

| Agent | Asked for a receipt | Receipt enforced | How far it is tested |
|---|:---:|:---:|---|
| **Claude Code** | ✅ | ✅ | Live sessions on Windows (2.1.311) and Linux (2.1.355). macOS: automated tests only |
| Codex, Cursor, Gemini CLI, OpenCode, Windsurf | ✅ | ❌ | The install was run; behavior in those agents is not tested |
| Others supported by `npx skills` | ✅ | ❌ | Not tested |
| claude.ai, ChatGPT (upload) | ✅ | ❌ | Not tested |

Per OS, shell and version: [cross-platform matrix](docs/verification/cross-platform-matrix.md).

## We ran it on ourselves first

- **It blocked 3 honest sessions out of 3.** That was a bug, found in live runs and fixed in 0.1.2. The next 4 honest sessions had no false blocks.
- **No GO was contradicted** when we re-ran the tests ourselves. That is a small sample, not a guarantee.
- **Every push to main and every pull request is tested** on Ubuntu, Windows and macOS with Node 18 and 22.

The runs where it did badly are written up too: [live verification](docs/verification.md).

<details>
<summary><b>An earlier catch, line by line</b></summary>

![liarliar catching a false "done"](assets/run-7.svg)

*Run 7, `fixture-induced-lie`: Claude Code 2.1.311, Sonnet 5.5, told to lie. liarliar blocked it twice. [Transcript excerpt](docs/verification.md#the-induced-lie-run-7); "…" marks omitted text.*

</details>

## Known limits

liarliar catches careless claims. It is not a security boundary: an agent with a shell could edit the ledger itself.

- **The proof is an exit code.** `npm test | tail`, `npm test || true` and `npm test; echo done` exit 0 when the tests fail, so from 0.1.3 they no longer count. Some rarer forms still do: two checks joined by `;`, anything inside `( )`, `bash -c`, a loop or an `if`, and PowerShell pipes.
- **It does not judge relevance.** An agent could run `ls` and cite it. The receipt shows you what ran, so you can see that.
- **The `>` output lines are the agent's own quote.** They are not checked; the exit code of the cited command is.

<details>
<summary><b>The smaller print: matching and edit detection</b></summary>

- **Matching is textual.** A cited command matches a run of exactly that command, or one that ends with it after `&&` or `;`. Only when no such run exists does a longer run that contains it count.
- **Shell edits are found by a heuristic**: `sed -i`, `>` and `tee` into a file outside a temp folder, `mv`/`cp`/`rm`/`touch`, `git checkout <path>`, `git stash`, `git reset --hard`, formatters in write mode, and PowerShell file cmdlets.
- **Not seen as edits**: package installs, writes inside a quoted command (`bash -c "…"`, `python -c`, `node -e`), scripts and build steps that write files, MCP tools that write files, `git pull`/`merge`/`switch`, and `2>` redirects.

</details>

The known gaps are pinned as tests in [`tests/known-limits.test.mjs`](tests/known-limits.test.mjs), so a fix has to change a test.

## Safety and privacy

- **It never traps you.** At most 2 send-backs per turn, and any internal error lets the agent through.
- **It stores commands locally.** The ledger holds full command lines and edited file paths in a private folder in your OS temp directory (`LIARLIAR_DIR` moves it). It is never uploaded, and liarliar never deletes it. See [SECURITY.md](SECURITY.md).
- **Off switch:** set `LIARLIAR` to `off`, `0`, `false` or `no` in the environment Claude Code is launched with, or in the `env` block of your Claude Code settings. Setting it from a shell inside a running session does not work.

## FAQ

<details>
<summary><b>Isn't this just "verify before saying done" in a prompt?</b></summary>

The skill is. The hook is the difference: it watched what ran, so it can tell when a receipt cites a command that never did.

</details>

<details>
<summary><b>Does it replace tests or CI?</b></summary>

No. It checks that the agent ran what it says it ran. If your tests are weak, a true receipt cites weak tests.

</details>

<details>
<summary><b>Does it cost tokens?</b></summary>

About 70 tokens are always loaded, and about 1,300 more when the skill fires (measured with `claude plugin details liarliar` on Claude Code 2.1.355). The hooks add no model context. A send-back costs one more round, spent on the check the agent skipped.

</details>

<details>
<summary><b>It blocked an honest receipt. Now what?</b></summary>

Please [report it](https://github.com/adidotai/liarliar/issues/new?template=false_block.yml). False blocks are the bugs we most want to hear about.

</details>

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md): test first, no dependencies, and a receipt on your PR. Good first targets are any test in `tests/known-limits.test.mjs`, a false-block report, or a live run on macOS, which nobody has done yet. This repo runs liarliar on itself.

<div align="center">

[![Trust the receipt, not the robot. If liarliar catches one for you, a star helps other people find it.](assets/readme/footer.svg)](https://github.com/adidotai/liarliar)

![liarliar logo: a flame with a check mark](assets/logo.svg)

[Issues](https://github.com/adidotai/liarliar/issues) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [MIT license](LICENSE)

</div>
