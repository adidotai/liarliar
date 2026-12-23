# Changelog

## 0.1.3 (2026-12-23)

- A run that hides the exit code no longer counts as proof. `npm test | tail`, `npm test || true`, `npm test; echo done` and `npm test &` all exit 0 when the tests fail, and the ledger had them as passes. The message names what the exit code belonged to.
- What still counts: `set -o pipefail; npm test | tail`, `npm test && …`, `npm test || exit 1`, and `npm test; echo "exit $?"` when it printed 0. Commands that only show something, such as `git diff | head` or `grep x src || echo none`, are left alone.
- These rules are compared with bash itself in `tests/hidden-exit-bash.test.mjs`. The forms that are still missed are pinned in `tests/known-limits.test.mjs`.

## 0.1.2 (2026-12-23)

Two false passes and one false block, all found by running liarliar in real sessions on Claude Code 2.1.355.

- A `grep`, `diff`, `test` or `git diff --exit-code` that exits 1 is now recorded as failed. Claude Code reports these to hooks as successful calls with a note about the exit code, so the ledger had them as passes.
- A command that hits its timeout and is moved to the background no longer counts as a pass. It has no result yet.
- Citing `cd <project folder> && npm test` after running `npm test` in that folder is no longer called a ghost command. This sent back all three honest receipts in one batch of live runs, and none of four after the fix.
- The remaining known gaps are pinned in `tests/known-limits.test.mjs`.
- New artwork: an animated robot whose nose grows when it lies, with pictures of the five lies and of how the gate works. `assets/readme/build.py` draws it. The README is rebuilt around it.
- A recorded demo, a cross-platform matrix, and a CI check that runs the real hook commands through bash on Linux, Windows and macOS.

## 0.1.1 (2026-11-19)

- A logo: an orange flame with a check mark cut out (`assets/logo.svg`, and `assets/logo.png` at 512×512). The plugin manifests point at it: `icon` for Anthropic's plugin directory, `logo` and `composerIcon` for Codex, and `logo` for Cursor. The README shows it.
- CI validates the manifests with Claude Code 2.1.311. Versions before 2.1.281 report the `icon` field as unknown, which fails `--strict`.
- The release workflow takes the release notes from the CHANGELOG section that matches the tag, not always the 0.1.0 section.

## 0.1.0 (2026-11-19)

- The liarliar skill and its receipt format.
- A Claude Code Stop hook that catches five lies: no receipt, ghost command, stale proof, a failing run sold as a pass, and a GO with no proof at all.
- Skill-only installs for Codex, Cursor, Gemini CLI and 70+ agents via `npx skills`.
- Verified end-to-end on Claude Code 2.1.217 (Windows): induced false "done" blocked and corrected, questions not gated.
- Verified from the installed plugin cache (a path with a space): a ghost-command receipt was blocked twice and withdrawn, a failing `npm test` was recorded as failed, and a GO receipt citing it was blocked with exit 2.
- Gate fixes: a narrow run no longer launders a broader cited command; loose NO-GO spellings are accepted; commands cited in lists or backticks are recognized; `$` lines under UNVERIFIED are ignored; the blank receipt template is not treated as a receipt.
- Off switch: `LIARLIAR` set to `off`, `0`, `false` or `no` (case-insensitive) disables the gate.
- SKILL.md rewrite: a Process section, a real before/after Example, and a 200-character description.
- `liarliar.zip` release asset for claude.ai and ChatGPT uploads.
- Live verification on Claude Code 2.1.311 (own repo, more-itertools, slugify fixture), and the hooks now exit quietly when Node is missing: see [docs/verification.md](docs/verification.md).
- Engagement, after that verification found liarliar never engaged: every turn that changes files now ends with a receipt (only a check-in question that claims nothing is exempt, so done words are no longer needed to trigger it); shell commands that write files (`sed -i`, redirects, `mv`/`cp`/`rm`, `git apply`/`restore`/`checkout --`, PowerShell `Set-Content` and similar) count as edits, for the demand and for stale proof; and the skill's description now says to use it for any coding task that edits files.
- Re-verified on Claude Code 2.1.311 after the engagement fix: every editing session with the hooks running ended with a receipt, 4 of 7 sessions were blocked (an induced "Fixed, all tests pass." was caught twice and ended as UNVERIFIED), and there was no false GO; the skill loaded at task start in only 1 session, otherwise after a block: see [docs/verification.md](docs/verification.md#re-verification-after-the-engagement-fix).
- Final-review gate fixes: a short check-in question (at most 4 lines and 400 characters, ending in `?`, reporting no result) defers the receipt to a later turn instead of cancelling it; write verbs (`rm`, `cp`, `tee`…) count only in command position and not for `--help` or `--version`, and redirects and `tee` into a temp folder or a device are not edits; formatters in write mode, `git checkout <path>`, `git stash`, `git reset --hard` and more PowerShell cmdlets count as edits; citations in numbered and bullet lists are read; a decorated `**UNVERIFIED**` header is recognised, and only an upper-case UNVERIFIED opens the section; `NO-GO | note`, `## VERDICT NO-GO` and `NOT GO` read as NO-GO.
