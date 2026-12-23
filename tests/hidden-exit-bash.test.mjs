// The rules in tests/hidden-exit.test.mjs, checked against bash itself: `npm test` is replaced by a command that
// fails, and the gate must call a run hidden exactly when bash reports success anyway.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { entryFor, judge } from "../hooks/judge.mjs";

const RECEIPT = "```receipt\nCLAIM    c\n  $ npm test\nVERDICT  GO\n```";
const SCRIPTS = [
  "npm test", "npm test;", "npm test | tail -5", "npm test 2>&1 | tail -5", "npm test |& tail -5", "npm test | tail -5 | cat",
  "npm test | grep -E 'pass|fail'", "npm test || true", "npm test || echo failed", "npm test || exit 1", "npm test || false",
  "npm test || { echo failed; exit 1; }", "npm test; echo done", "npm test\necho done", "npm test && echo done",
  "npm test &", "npm test && echo done | cat", "npm test && echo done || true", "npm test && echo a; echo b", "npm test | tail -5 && echo done",
  "set -o pipefail; npm test | tail -5", "set -o pipefail; npm test | tail -5; echo done", "set -euo pipefail\nnpm test | tail -5\necho done",
  "set -e; npm test; echo done", "set -o pipefail; set +o pipefail; npm test | tail -5", "npm test; code=$?; echo $code; exit $code",
  "{ npm test; } | tail -5", "echo start; npm test", "npm test | \\\n tail -5", "npm test # x | tail", "npm test -- 'a | b; c || d'",
  "cat <<'EOF'\nx; y | z\nEOF\nnpm test", "cat <<'EOF'\nx\nEOF\nnpm test | tail -5", "true || npm test | cat; npm test",
];

test("a run is called hidden exactly when bash hides a failing npm test", (t) => {
  if (spawnSync("bash", ["-c", "exit 7"]).status !== 7) return t.skip("no bash here");
  const cwd = mkdtempSync(join(tmpdir(), "liarliar-bash-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // macOS ships bash 3.2, where `|&` is a syntax error, so nothing runs and there is nothing to compare.
  const parses = (script) => spawnSync("bash", ["-n", "-c", script]).status === 0;
  const scripts = SCRIPTS.filter((script) => !script.includes("|&") || parses(script));
  assert.ok(scripts.length >= SCRIPTS.length - 1);
  const wrong = [];
  for (const script of scripts) {
    const { status } = spawnSync("bash", ["-c", `npm() { echo "2 fail"; return 1; }\n${script}`], { cwd });
    const run = entryFor({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: script } });
    const blocked = judge(RECEIPT, [{ k: "edit", file: "a.js" }, run]) !== null;
    if (blocked !== (status === 0)) wrong.push(`bash exits ${status}, blocked: ${blocked}: ${script}`);
  }
  assert.deepEqual(wrong, []);
});
