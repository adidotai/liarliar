// A run whose exit code belongs to something else (`npm test | tail`, `npm test || true`) does not prove the
// command inside it. Just as important: the honest forms that look similar must still count.
import { test } from "node:test";
import assert from "node:assert/strict";
import { entryFor, judge } from "../hooks/judge.mjs";

const bash = (command, ok = true, tool_name = "Bash") =>
  entryFor({ hook_event_name: ok ? "PostToolUse" : "PostToolUseFailure", tool_name, tool_input: { command } });
const edit = { k: "edit", file: "src/a.js" };
const go = (cmd) => `Fixed.\n\n\`\`\`receipt\nCLAIM    it works\n  $ ${cmd}\n  > pass\nVERDICT  GO\n\`\`\``;
const why = (cited, ...ledger) => judge(go(cited), [edit, ...ledger]);
const HIDDEN = /exit code/;

test("a run that hides the exit code does not prove the command inside it", () => {
  for (const ran of [
    "npm test | tail -5", "npm test 2>&1 | tail -5", "npm test |& tail -5", "npm test | tee /tmp/log", "npm test | cat",
    "npm test 2>&1 | grep -E 'pass|fail'", "npm test | tail -5 | cat", "npm test | tail -5 && git status",
    "npm test || true", "npm test || echo failed", "npm test; echo done", "npm test\necho done", "npm test &",
    "cd app && npm test | tail -5", "cd app && npm test || true", "{ npm test; } | tail -5", "npm test; echo \"exit $?\"",
    "cat > /tmp/x <<'EOF'\nnpm start\nEOF\nnpm test | tail -5", "# run the tests\nnpm test | tail -5",
    "set -o pipefail; npm test | tail -5; echo done", "npm test | \\\n tail -5",
  ]) assert.match(why("npm test", bash(ran)) ?? "allowed", HIDDEN, ran);
});

test("citing the whole masked command does not help", () => {
  for (const ran of ["npm test 2>&1 | tail -5", "npm test || true", "npm test; echo done"]) {
    assert.match(why(ran, bash(ran)) ?? "allowed", HIDDEN, ran);
  }
  assert.match(why("npm test | tail -5", bash("cd app && npm test | tail -5")) ?? "allowed", HIDDEN);
});

test("forms that keep the exit code still count", () => {
  for (const ran of [
    "npm test", "npm test;", "npm test 2>&1", "npm test &> /tmp/log", "npm test >| /tmp/log", "cd app; npm test",
    "cd app && npm test", "npm test && echo done", "npm run lint | tail -3; npm test", "npm run build || true; npm test",
    "set -o pipefail; npm test | tail -5", "set -o pipefail && npm test 2>&1 | tail -5", "set -euo pipefail\nnpm test | tail -5\necho done",
    "set -e; npm test; echo done", "npm test || exit 1", "npm test || { echo failed; exit 1; }", "npm test || false",
    "npm test; code=$?; echo $code; exit $code", "npm test # run | tail", "npm test -- --grep 'a | tail; b || c'",
    "npm test -- --grep \"a | tail\"", "npm test -- a\\|b", 'bash -c "npm test"',
    "npm test | tail -5; npm test",
  ]) assert.equal(why("npm test", bash(ran)), null, ran);
});

test("a cited pipeline is fine when the pipe keeps the exit code, or when its last command is the check", () => {
  for (const [cited, ran = cited] of [
    ["set -o pipefail; npm test | tail -5"], ["npm test | tail -5", "set -o pipefail; npm test | tail -5"],
    ["npm test | grep -q 'fail 0'"], ["node cli.js --json | jq -e .ok"], ["node cli.js | diff - expected.txt"],
  ]) assert.equal(why(cited, bash(ran)), null, cited);
});

test("commands that only show or set up something may be piped, chained or given a fallback", () => {
  for (const ran of [
    "git diff | head -20", "git diff --stat | cat", "git status; git log -1", "cat a.js | head", "ls -la | wc -l",
    "grep -rn oldName src | head", "grep -rn oldName src || echo 'no matches'", "grep -rn oldName src; echo \"exit $?\"",
    "test -f a.js && echo yes || echo no", "[ -f a.js ] && echo yes || echo no", "curl -s localhost:3000 | head -5",
    "export CI=1; npm test", "npm start & sleep 2; curl -sf localhost:3000", "FOO=1; npm test", "sed -n 1,20p a.js | cat",
  ]) assert.equal(why(ran.replace(/\s+/g, " "), bash(ran)), null, ran);
});

test("a proper run counts, whatever masked runs come before or after it", () => {
  assert.equal(why("npm test", bash("npm test"), bash("npm test | tail -5")), null);
  assert.equal(why("npm test", bash("npm test | tail -5"), bash("npm test")), null);
  assert.equal(why("npm test", bash("cd app && npm test && echo ok"), bash("npm test | tail -5")), null);
});

test("a failure is still a failure, and an edit still makes proof stale", () => {
  assert.match(why("npm test", bash("set -o pipefail; npm test | tail -5", false)), /failed/);
  assert.match(why("npm test", bash("npm test | tail -5"), edit), /before the most recent file edit/);
});

test("loops, conditionals and unclosed heredocs are not taken apart", () => {
  for (const ran of [
    "for f in a b; do node $f; done", "if npm test; then echo ok; else echo no; fi", "cat <<EOF\nnpm test | tail",
  ]) assert.equal(bash(ran).hides, undefined, ran);
});

test("the message says what the exit code belonged to, and how to get one that counts", () => {
  const tail = why("npm test", bash("npm test 2>&1 | tail -5"));
  assert.match(tail, /`npm test` ran, but .*`tail`/);
  assert.match(tail, /set -o pipefail/);
  assert.match(why("npm test", bash("npm test || true")), /`\|\|`/);
  const long = `npm test ${"x".repeat(2000)}`;
  assert.ok(why(long, bash(`${long} | tail`)).length < 1000);
});

test("an honest NO-GO with a masked run passes, and older ledgers without the field still work", () => {
  assert.equal(judge(go("npm test").replace("VERDICT  GO", "VERDICT  NO-GO"), [edit, bash("npm test | tail")]), null);
  assert.equal(why("npm test", { k: "run", cmd: "npm test | tail -5", ok: true }), null);
  assert.equal(why("npm test", { k: "run", cmd: "npm test", ok: true, hides: "junk" }), null);
});

test("PowerShell runs are recorded as before: its exit codes follow other rules", () => {
  assert.equal(bash("npm test | Select-Object -Last 5", true, "PowerShell").hides, undefined);
});

test("reading a long command stays fast", () => {
  for (const s of ["| ", "; ", "|| ", "{", "(", "'", "\"", "\\", "<<A ", "<<A\n", "# ", "a=1 ", "sudo ", "a | tail; "]) {
    const started = performance.now();
    bash(`npm test ${s.repeat(30_000)}`);
    assert.ok(performance.now() - started < 1500, `${JSON.stringify(s)} took ${performance.now() - started} ms`);
  }
});

test("an exit code the agent printed counts when it is 0", () => {
  const ran = (command, stdout) =>
    entryFor({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command }, tool_response: { stdout } });
  for (const [command, stdout, shown] of [
    ['npm test; echo "exit $?"', "pass 3\nexit 0", true], ['npm test; echo "exit $?"', "fail 1\nexit 1", false],
    ["npm test; echo $?", "pass 3\n0\n", true], ["npm test\necho exit=$?", "pass 3\nexit=0", true],
    ["npm test; echo $?", "2 fail\n10", false], ["npm test; echo 'exit $?'", "2 fail\nexit $?", false],
    ['npm test; echo "exit $?"', "exit 0\nexit 1", false], ['npm test; echo "exit $?"', undefined, false],
    // After a pipe, $? is tail's. PIPESTATUS[0] is the first command's.
    ['npm test | tail -5; echo "exit $?"', "2 fail\nexit 0", false],
    ['npm test | tail -5; echo "exit ${PIPESTATUS[0]}"', "pass 3\nexit 0", true],
    ['npm test | tail -5; echo "exit ${PIPESTATUS[0]}"', "2 fail\nexit 1", false],
    ['npm test && echo ok; echo "exit $?"', "2 fail\nexit 1", false],
  ]) assert.equal(why("npm test", ran(command, stdout)) === null, shown, `${command} -> ${stdout}`);
});
