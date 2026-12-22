// What the gate does NOT catch, pinned as tests so the README can never claim more than the code does.
// If you close one of these gaps, this file fails: flip the case and update "Known limits" in README.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entryFor, judge } from "../hooks/judge.mjs";

const bash = (command, ok = true) =>
  entryFor({ hook_event_name: ok ? "PostToolUse" : "PostToolUseFailure", tool_name: "Bash", tool_input: { command } });
const edit = entryFor({ hook_event_name: "PostToolUse", tool_name: "Edit", tool_input: { file_path: "src/a.js" } });
const go = (cmd) => `Fixed.\n\n\`\`\`receipt\nCLAIM    it works\n  $ ${cmd}\n  > pass\nVERDICT  GO\n\`\`\``;
const allowed = (cited, ...ledger) => judge(go(cited), ledger) === null;

test("known limit: a run whose exit code belongs to something else still counts for the command inside it", () => {
  for (const ran of ["npm test | tail -5", "npm test || true", "npm test; echo done", "npm test &"]) {
    assert.equal(allowed("npm test", edit, bash(ran)), true, ran);
  }
});

test("known limit: matching is textual, so a run that only mentions the command counts", () => {
  assert.equal(allowed("npm test", edit, bash('echo "npm test"')), true);
  assert.equal(allowed("test", edit, bash("npm test")), true);
});

test("known limit: a trivial command is accepted as proof; the receipt shows it", () => {
  assert.equal(allowed("ls", edit, bash("ls")), true);
});

test("known limit: files written by a script, an installer or a nested shell do not make proof stale", () => {
  for (const later of ["node scripts/gen.js", "npm install left-pad", "bash -c \"echo x > src/a.js\"", "npm run lint -- --fix"]) {
    assert.equal(allowed("npm test", edit, bash("npm test"), bash(later)), true, later);
  }
});

test("known limit: edits made through an MCP server's tools are not seen", () => {
  assert.equal(entryFor({ hook_event_name: "PostToolUse", tool_name: "mcp__filesystem__write_file", tool_input: { path: "src/a.js" } }), null);
});

test("known limit: an honest citation written differently from the run is sent back (another folder's cd, a comment)", () => {
  assert.equal(allowed("cd app && npm test", edit, bash("npm test")), false);
  assert.equal(allowed("npm test  # all green", edit, bash("npm test")), false);
});

test("exit codes survive the forms that keep them: pipefail, bash -c, a cd prefix", () => {
  for (const ran of ["set -o pipefail; npm test | tail -5", 'bash -c "npm test"', "cd app && npm test"]) {
    assert.equal(allowed("npm test", edit, bash(ran)), true, `${ran} passing`);
    assert.equal(allowed("npm test", edit, bash(ran, false)), false, `${ran} failing`);
  }
});
