// liarliar's rules, as pure functions. No I/O here: hooks/liarliar.mjs does the reading and writing.
import { join } from "node:path";

const RUN_TOOLS = new Set(["Bash", "PowerShell"]);
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
const CLAIM = new RegExp(
  "\\b(done|fixed|finished|completed?|resolved|implemented|shipped|(?:works|working) now" +
    "|(?:tests?|checks?|specs?|suite|build)(?:\\s+(?:are|is|now|all|should|will))*\\s+(?:pass(?:ed|es|ing)?|green)" +
    "|ready to (?:merge|ship|commit|deploy))\\b",
  "i",
);
// Words that report a result or a change, so the message is a status report, not a check-in. Only reported
// forms count: "should it return null?" and "which file should I edit?" stay questions.
const RESULT = new RegExp(
  "\\b(?:pass(?:es|ed|ing)|works|worked|returns|returned|builds|compiles|succeed(?:s|ed)|successful(?:ly)?" +
    "|verified|confirmed|tested|updated|edited|changed|(?:all|is|are|now|stays|turned)\\s+green" +
    "|0\\s+fail(?:s|ed|ures?)?|exit(?:s|ed)\\s+(?:with\\s+)?(?:code\\s+)?0|now\\s+[a-z]+s)\\b",
  "i",
);
// Shell commands that write files: a heuristic, tested on the raw command (newlines kept) with quoted strings
// blanked out. It stays linear on long commands: no WORD scan crosses a SHELL_START, PS_BLOCK does no WORD scan,
// and the other scans stop at a space or ; & |, or after 200 characters (tests/judge.test.mjs times it).
// A temp folder or a device: /tmp/, /var/tmp/, /dev/, $TMPDIR ($TMP, $TEMP), %TEMP%, $env:TEMP.
const TEMP = String.raw`(?:\/(?:var\/)?tmp\/|\/dev\/|\$\{?TE?MP(?:DIR)?\b|%TE?MP%|\$env:TE?MP\b)`;
// One character of a word: not a space, ; & | ( ) or a backtick. A word may hold braces: -I{}, X=${HOME}/x.
const WORD = String.raw`[^\s;&|()\x60]`;
// Command position: the start of the command or of a line, after ; & | ( or a backtick, after a { that starts a
// word ({ rm a; }, % {del $_}, but not the { in -I{} or ${X}), or after find's -exec; then past VAR=x and wrappers
// (sudo, xargs, env, command, time, nohup, npx…), and past a path or a backslash. Every start is a non-WORD
// character or follows one, so no WORD scan crosses a start, and a run like "{{{{…" holds one start, not many.
const SHELL_START = String.raw`(?:^|[\n;&|(\x60]|(?<!${WORD})\{|\s-exec(?:dir)?\s)[ \t]*(?:\w+=${WORD}*[ \t]+){0,4}` +
  String.raw`(?:(?:sudo|xargs|env|command(?![ \t]+-[vV])|time|nohup|exec|then|do|else|npx|uvx|(?:uv|poetry|pipx)[ \t]+run` +
  String.raw`|python3?[ \t]+-m)(?:[ \t]+-${WORD}+){0,4}(?:[ \t]+\w+=${WORD}*){0,4}[ \t]+){0,3}\\?(?:${WORD}*\/)?`;
// Also a PowerShell script block whose { follows a word with no space: gci|%{rm $_}, ?{…}, $sb={…}, do{…},
// Where-Object{…}, -ScriptBlock{…}. The verb must follow the { directly: no WORD scan, so "%{%{…" stays linear.
const PS_BLOCK = String.raw`(?:[%?=]|-(?:ScriptBlock|FilterScript|Process|Begin|End)` +
  String.raw`|\b(?:do|try|catch|finally|else|foreach|ForEach-Object|where|Where-Object))\{[ \t]*`;
const CMD = `(?:${SHELL_START}|${PS_BLOCK})`;
const WRITES = new RegExp([
  String.raw`${CMD}g?sed\b[^;&|\n]{0,200}?\s-(?:[a-zA-Z]*i|-in-place)`, // sed -i, -Ei, --in-place
  String.raw`${CMD}perl\b[^;&|\n]{0,200}?\s-[a-z0-9]*i`, // perl -i, -pi (not -I or -Mstrict)
  // git apply, restore, rm and mv; checkout of a path (after --, or like ., ./x, a.js, src/a.js; a bare name is
  // a branch); stash, pop and apply (not list or show); reset --hard
  String.raw`${CMD}git(?:\s+-C\s+${WORD}+){0,2}\s+(?:(?:apply|restore|rm|mv)\b` +
    String.raw`|checkout\b(?!\s+--help)[^;&|\n]{0,200}?\s(?:--\s+[^\s;&|]|\.{1,2}(?=[\s;&|)]|$)|\.{0,2}\/|` +
    String.raw`[^\s;&|-][^\s;&|]*\.[A-Za-z]\w{0,9}(?=[\s;&|)]|$))` +
    String.raw`|stash\b(?!\s+(?:list|show|drop|clear|create|--help)\b)|reset\b[^;&|\n]{0,200}?\s--hard\b)`,
].join("|"));
const WRITES_ANY_CASE = new RegExp([
  // a `> file`, `>> file` or `>| file` redirect: not 2>&1, &>, >&2, =>, ->, >=, >(), nor into a temp folder, a
  // device, $null or NUL
  String.raw`(?<![\d&>=-])>{1,2}(?![>=(])(?!\|?\s*(?:&|${TEMP}|(?:\$null|nul)\b))`,
  // tee into a file that is not in a temp folder or a device
  String.raw`${CMD}tee(?:[ \t]+(?:-${WORD}*|${TEMP}${WORD}*)){0,8}[ \t]+(?!${TEMP}|-)\S`,
  // file verbs and PowerShell aliases, not for --help or --version
  String.raw`${CMD}(?:mv|cp|rm|touch|truncate|patch|del|erase|ni)[ \t]+(?!--(?:help|version)\b)\S`,
  // PowerShell file cmdlets, unless the path is in a temp folder
  String.raw`\b(?:(?:Set|Add|Clear)-Content|Out-File|(?:New|Remove|Move|Copy|Rename)-Item)\b` +
    String.raw`(?![ \t]+(?:-(?:File|Literal)?Path[ \t]+)?${TEMP})`,
  // formatters that rewrite files, not their check modes
  String.raw`\bprettier\b[^;&|\n]{0,200}?\s(?:--write|-w)(?![\w-])`,
  String.raw`\b(?:eslint|ruff)\b[^;&|\n]{0,200}?\s--fix(?![\w-])`,
  String.raw`\bruff[ \t]+format\b(?![^;&|\n]{0,200}?\s--(?:check|diff)\b)`,
  String.raw`\bgofmt\b[^;&|\n]{0,200}?\s-w(?![\w-])`,
  String.raw`\b(?:cargo|go)[ \t]+fmt\b(?![^;&|\n]{0,200}?\s--check\b)`,
  String.raw`${CMD}black[ \t]+(?![^;&|\n]{0,200}?--(?:check|diff|help|version)\b)\S`,
].join("|"), "i");
const QUOTED = /'[^']*'|"[^"]*"/g; // each opening quote scans to its closing one at most once: linear
const TEMP_START = new RegExp(`^${TEMP}`, "i");
// Every receipt fence that opens a line ("``` receipt" too); it closes at the next fence that opens a line.
const RECEIPTS = /^[ \t]*`{3,}[ \t]*receipt\b[^\n]*\n([\s\S]*?)^[ \t]*`{3,}/gim;
// A VERDICT line, captured whole: "Verdict: **No-Go**", "## VERDICT NO GO", "VERDICT ✅ GO | 3/3 green".
const VERDICT = /^[ \t>*_`#-]*VERDICT\b([^\n]*)$/gim;
// A `$ command` line, also in a list ("- $ x", "1. $ x", "• $ x"), or `$x` when no digit follows the `$`. One
// line only: an empty "$ " never borrows the next line. A "> $ x" line is quoted output, not a citation.
const CITED = /^[ \t]*(?:(?:[-*+•]|\d+[.)])[ \t]*)?\$(?:[ \t]+|(?=[^\s\d]))(\S.*)$/gm;
// `$` lines the receipt lists as unchecked are not citations: from an UNVERIFIED line to the next CLAIM or
// VERDICT line, each decorated like a VERDICT line (**UNVERIFIED**, ## CLAIM). UNVERIFIED counts in upper case
// only, so a lowercase "unverified" note inside a claim hides nothing.
const UNVERIFIED_OPENS = /^[ \t>*_`#-]*UNVERIFIED(?![A-Za-z0-9])/;
const UNVERIFIED_ENDS = /^[ \t>*_`#-]*(?:CLAIMS?|Claims?|VERDICT|Verdict)(?![A-Za-z0-9])/;
const RULE = "Each claim cites a command run after the last edit, or goes under UNVERIFIED.";
const FORMAT = "A receipt is a code block with the info string `receipt` that lists each CLAIM with the " +
  "`$ command` that proves it, puts anything unchecked under UNVERIFIED, and ends with VERDICT GO, GO WITH " +
  "UNVERIFIED or NO-GO. The liarliar skill has the full format.";
const NO_RECEIPT = `liarliar: this turn changed files, but the last message has no receipt. ${FORMAT}`;
const NO_RECEIPT_OWED = "liarliar: files were changed before the last check-in question, so a receipt is still " +
  `owed, but the last message has no receipt. ${FORMAT}`;
export const MAX_BLOCKS = 2;

const norm = (s) => String(s ?? "").trim().replace(/\s+/g, " ");
// A path to compare: no quotes or trailing slash, and one spelling for C:\x, c:/x and Git Bash's /c/x.
const samePath = (s) => String(s ?? "").replace(/^(["'])(.*)\1$/, "$2").replace(/\\/g, "/").replace(/^\/([a-z])\//i, "$1:/")
  .replace(/^[a-z]:/i, (d) => d.toLowerCase()).replace(/(.)\/+$/, "$1");
/** The command without a leading `cd` into `cwd`: agents add it to a citation, and it changes nothing there. */
function withoutOwnCd(cmd, cwd) {
  const [, dir, rest] = /^cd ("[^"]*"|'[^']*'|[^\s;&|]+) && (.+)$/.exec(cmd) ?? [];
  return cwd && dir && samePath(dir) === samePath(cwd) ? rest : cmd;
}
const endsIn = (run, cmd) => run.cmd.endsWith(` && ${cmd}`) || run.cmd.endsWith(`; ${cmd}`);
const clip = (s) => (s.length > 120 ? `${s.slice(0, 120)}…` : s);
// The ledger after the last entry that passes `end`.
const since = (ledger, end) => ledger.slice(ledger.findLastIndex(end) + 1);
const anyStop = (e) => e.k === "stop";
// A check-in stop ({ k: "stop", ask: true }) only defers the receipt, so the edits before it are still owed.
const plainStop = (e) => e.k === "stop" && !e.ask;
/** Whether a shell command writes files. Quoted text is blanked, but a quoted temp path stays one: `> "$TMPDIR/x"`. */
function writesFiles(cmd) {
  const bare = cmd.replace(QUOTED, (q) => (TEMP_START.test(q.slice(1)) ? "/tmp/" : "''"));
  return WRITES.test(bare) || WRITES_ANY_CASE.test(bare);
}

// Commands that only show, find or set something up. Their exit code is not the proof a receipt rests on, so
// `git diff | head`, `grep x src || echo none` and `cd app; npm test` hide nothing.
const NOT_A_CHECK = new Set(("cat head tail less more ls tree find stat file wc sort uniq cut tr column nl sed awk jq " +
  "grep egrep fgrep rg ag diff cmp test [ [[ git gh curl wget ps df du env which type date pwd whoami uname echo printf " +
  "cd pushd popd export unset source . alias set shopt trap ulimit umask sleep wait kill pkill true : exit return " +
  "mkdir rm cp mv ln touch chmod").split(" "));
// The end of a pipe that succeeds whatever it reads. Another last command (`grep -q`, `jq -e`) can be the check itself.
const PASS_THROUGH = new Set("tail head cat tee less more sed awk sort uniq wc tr cut column nl fold tac".split(" "));
const PREFIX = /^(?:\w+=(?:"[^"]*"|'[^']*'|\S*)(?:\s+|$)|(?:sudo|time|env|command|nohup|!)\s+)+/;
const program = (text) => (/^\S+/.exec(text.replace(PREFIX, ""))?.[0] ?? "").replace(/^.*\//, "");
const checksNothing = (text) => {
  const name = program(text);
  return !name || NOT_A_CHECK.has(name) || /\s(?:--version|-v)$/.test(text);
};
const HEREDOC = /<<-?[ \t]*(["']?)([\w-]+)\1/y;

/** A Bash command as its top-level parts, each with the operator after it, or null when it is not a plain list
 * (a loop, a conditional, an open quote). Text in quotes, (…) and {…} stays whole. One pass, so linear. */
function shellParts(cmd) {
  const parts = [];
  const heredocs = [];
  let start = 0;
  let depth = 0;
  const cut = (at, op, next) => {
    const text = norm(cmd.slice(start, at));
    if (text) parts.push({ text, op });
    start = next;
  };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (c === "\\") i++;
    else if (c === "'" || c === "`") {
      i = cmd.indexOf(c, i + 1);
      if (i < 0) return null;
    } else if (c === '"') {
      for (i++; i < cmd.length && cmd[i] !== '"'; i++) if (cmd[i] === "\\") i++;
      if (i >= cmd.length) return null;
    } else if (c === "(" || c === "{") depth++;
    else if (c === ")" || c === "}") {
      if (--depth < 0) return null;
    } else if (c === "#" && (i === 0 || /[\s;&|(]/.test(cmd[i - 1]))) {
      const end = cmd.indexOf("\n", i);
      if (!depth) cut(i, ";", end < 0 ? cmd.length : end);
      i = (end < 0 ? cmd.length : end) - 1;
    } else if (c === "<" && cmd.startsWith("<<<", i)) i += 2;
    else if (c === "<" && cmd[i + 1] === "<") {
      HEREDOC.lastIndex = i;
      const found = HEREDOC.exec(cmd);
      if (!found) return null;
      heredocs.push(found[2]);
      i = HEREDOC.lastIndex - 1;
    } else if (c === "\n") {
      const at = i;
      while (heredocs.length) {
        const word = heredocs.shift();
        let line;
        do {
          if (i < 0 || i >= cmd.length) return null;
          const end = cmd.indexOf("\n", i + 1);
          line = cmd.slice(i + 1, end < 0 ? cmd.length : end).trim();
          i = end;
        } while (line !== word);
        if (i < 0) i = cmd.length;
      }
      if (!depth) cut(at, ";", i + 1);
    } else if (!depth && c === ";") cut(i, ";", i + 1);
    else if (!depth && c === "|" && cmd[i - 1] !== ">") {
      const two = cmd[i + 1] === "|" || cmd[i + 1] === "&";
      cut(i, cmd[i + 1] === "|" ? "||" : "|", i + (two ? 2 : 1));
      if (two) i++;
    } else if (!depth && c === "&" && cmd[i + 1] === "&") {
      cut(i, "&&", i + 2);
      i++;
    } else if (!depth && c === "&" && cmd[i + 1] !== ">" && !/[<>]/.test(cmd[i - 1] ?? "")) cut(i, "&", i + 1);
  }
  if (depth || heredocs.length) return null;
  cut(cmd.length, "", cmd.length);
  return parts.some((p) => /^(?:for|while|until|if|case|select|function|do|then|else|done|fi)\b/.test(p.text)) ? null : parts;
}

/** Whether `text` is an echo that printed exit code 0, read from the output: `echo "exit $?"`, or ${PIPESTATUS[0]}
 * for the first command of a pipe. */
function printedZero(text, variable, stdout) {
  const [, start, name] = /^echo "?([^"'$]*)(\$\?|\$\{PIPESTATUS\[0\]\})/.exec(text) ?? [];
  if (name !== variable) return false;
  const line = stdout.split("\n").findLast((l) => l.startsWith(start) && /^\d/.test(l.slice(start.length)));
  return line !== undefined && /^0(?!\d)/.test(line.slice(start.length));
}

/** The parts of a passing Bash command whose own failure would not have shown: { cmd, by }, where `by` is what the
 * exit code belonged to instead. `check: true` marks a pipe whose last command may be the check itself. */
function hiddenParts(command, stdout = "") {
  const parts = shellParts(command) ?? [];
  let pipefail = false;
  let errexit = false;
  for (const p of parts) {
    if (/^set\s/.test(p.text)) {
      const on = !/\s\+/.test(p.text);
      if (/\spipefail\b/.test(p.text)) pipefail = on;
      if (/\s[-+][a-z]*e/.test(p.text)) errexit = on;
    }
    Object.assign(p, { pipefail, errexit });
  }
  const hidden = [];
  let checksAfter = false; // `check1; check2` is two results to read, not one hidden by the other
  let exits = false; // a later `exit $code` reports a result that was kept
  let last = null; // the last command of the current pipe
  let lost = null; // what hides a failure of the current pipe, or null when it shows
  let firstShown = false; // the first command of the current pipe had its exit code printed
  for (let i = parts.length - 1; i >= 0; i--) {
    const { text, op, ...mode } = parts[i];
    const next = parts[i + 1];
    if (op !== "|") {
      last = program(text);
      firstShown = op === ";" && printedZero(next?.text ?? "", "${PIPESTATUS[0]}", stdout);
      if (op === "||") lost = /^(?:exit|return|false)\b|^[({].*\bexit\b/.test(next?.text ?? "") ? null : "||";
      else if (op === ";") lost = !next || mode.errexit || exits || checksAfter || printedZero(next.text, "$?", stdout) ? null : ";";
      else if (op === "&") lost = next ? null : "&"; // with more after it, it is a server for the next command
      else if (op === "") lost = null;
      // after `&&` a failure skips what follows, so it shows or hides exactly as the next pipe does
    }
    const piped = op === "|" && !mode.pipefail;
    const first = parts[i - 1]?.op !== "|";
    const by = firstShown && first && op === "|" ? null : piped ? last : lost;
    if (by && !checksNothing(text)) hidden.push(piped && !PASS_THROUGH.has(last) ? { cmd: text, by, check: true } : { cmd: text, by });
    if (!checksNothing(text)) checksAfter = true;
    if (/^exit\s+"?\$/.test(text)) exits = true;
  }
  return hidden.reverse().slice(0, 20);
}
const isEdit = (e) => e.k === "edit" || (e.k === "run" && e.writes === true);
// Where the last file edit sits in the ledger: an edit at its own index, a writing run just before its own
// result, so `sed -i … && npm test` is fresh proof and a later edit still makes it stale.
const lastEditAt = (ledger) => ledger.reduce((last, e, i) => (isEdit(e) ? (e.k === "edit" ? i : i - 0.5) : last), -1);
/** A check-in question: short (at most 400 characters and 4 non-empty lines), its last line ends with "?", and it
 * neither claims done nor reports a result or change. */
function checkIn(text) {
  const t = text.trim();
  if (t.length > 400) return false;
  const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
  return lines.length <= 4 && lines.at(-1).endsWith("?") && !CLAIM.test(t) && !RESULT.test(t);
}
/** The receipt bodies in `text` that have a verdict. */
const receiptsIn = (text) => [...text.matchAll(RECEIPTS)].map(([, body]) => body).filter(verdictOf);

const letters = (value) => value.toUpperCase().replace(/[^A-Z]+/g, " ").trim();
/** One verdict value, read loosely: "GO", "GO WITH UNVERIFIED", "NO-GO", or null. */
function verdictWord(value) {
  const v = letters(value);
  if (/^NOT? ?GO\b/.test(v)) return "NO-GO"; // NO-GO, NO GO, NOGO, NOT GO
  if (/^GO WITH\b/.test(v)) return "GO WITH UNVERIFIED";
  return /^GO\b/.test(v) ? "GO" : null;
}
/** Exactly one verdict and nothing else, markdown and case aside: "**GO**", "NO GO", "GO WITH UNVERIFIED". */
const onlyVerdict = (value) => /^(?:GO|GO WITH UNVERIFIED|NOT? ?GO)$/.test(letters(value));

/** A receipt's verdict, from its last VERDICT line: "GO", "GO WITH UNVERIFIED", "NO-GO", or null (not a receipt). */
function verdictOf(receipt) {
  const parts = ([...receipt.matchAll(VERDICT)].at(-1)?.[1] ?? "").split("|");
  // The template lists the verdicts, so every `|` part is exactly one ("GO | GO WITH UNVERIFIED | NO-GO").
  // Otherwise text after a `|` is a note: "NO-GO | go fix X", "GO | 3/3 green".
  if (parts.length > 1 && parts.every(onlyVerdict)) return null;
  return verdictWord(parts[0]);
}

/** The receipt without its UNVERIFIED sections. */
function withoutUnverified(receipt) {
  let hidden = false;
  return receipt.split("\n").filter((line) => {
    if (UNVERIFIED_OPENS.test(line)) hidden = true;
    else if (UNVERIFIED_ENDS.test(line)) hidden = false;
    return !hidden;
  }).join("\n");
}

/** Where ledgers live: LIARLIAR_DIR, or a per-user folder in the OS temp dir (shared /tmp must not mix users). */
export const ledgerDir = (env, tmp, user) =>
  env.LIARLIAR_DIR || join(tmp, `liarliar-${String(user ?? "").replace(/[^\w-]/g, "") || "user"}`);

/** The ledger entry for a PostToolUse / PostToolUseFailure input, or null if it is not worth recording. */
export function entryFor(input) {
  const args = input?.tool_input ?? {};
  if (RUN_TOOLS.has(input?.tool_name)) {
    const cmd = norm(args.command);
    // Claude Code reports exit 1 from grep, diff, test and similar as a success that carries the exit code's meaning.
    const failed = input.hook_event_name === "PostToolUseFailure" || Boolean(input.tool_response?.returnCodeInterpretation);
    // A background run (launched there, or moved there at its timeout) has no result yet, and an interrupted run has
    // no honest one: neither is proof.
    const noResult = args.run_in_background || input.tool_response?.backgroundTaskId || (failed && input.is_interrupt);
    if (!cmd || noResult) return null;
    const entry = { k: "run", cmd, ok: !failed };
    // Both are read from the raw command, so a new line still starts a command.
    if (writesFiles(String(args.command))) entry.writes = true;
    const hides = !failed && input.tool_name === "Bash" ? hiddenParts(String(args.command), String(input.tool_response?.stdout ?? "")) : [];
    return hides.length ? { ...entry, hides } : entry;
  }
  if (EDIT_TOOLS.has(input?.tool_name)) return { k: "edit", file: args.file_path ?? args.notebook_path ?? "" };
  return null;
}

/** Ledger entries from JSONL text. Blank, malformed and incomplete lines are skipped. */
export function parseLedger(text) {
  return String(text ?? "").split("\n").flatMap((line) => {
    try {
      const e = JSON.parse(line);
      return typeof e?.k === "string" && (e.k !== "run" || typeof e.cmd === "string") ? [e] : [];
    } catch {
      return [];
    }
  });
}

/** The verdict of the last receipt in `text` that has one, or null. */
export function readVerdict(text) {
  const verdicts = [...String(text ?? "").matchAll(RECEIPTS)].map(([, body]) => verdictOf(body)).filter(Boolean);
  return verdicts.at(-1) ?? null;
}

/** Why the agent's final message must not end the turn, or null if it may. */
export function judge(message, ledger, cwd) {
  const text = String(message ?? "");
  if (!text.trim()) return null; // no final message (a CLI that does not send it): let the agent stop
  const receipts = receiptsIn(text);
  if (!receipts.length) {
    // Every turn that changed files ends with a receipt. A check-in question back to the user defers it.
    if (!since(ledger, plainStop).some(isEdit) || checkIn(text)) return null;
    return since(ledger, anyStop).some(isEdit) ? NO_RECEIPT : NO_RECEIPT_OWED;
  }
  // Every receipt that is present is checked, whatever the prose says or the turn did.
  for (const receipt of receipts) {
    const why = check(receipt, ledger, cwd);
    if (why) return why;
  }
  return null;
}

/** What hides the exit code of `cmd` in a passing run, as { cmd, by }, or undefined when that run proves it. */
function hiddenIn(run, cmd) {
  if (!run.ok || !Array.isArray(run.hides)) return undefined;
  if (run.cmd === cmd) return run.hides.find((h) => !h.check);
  // The run ends in the cited command: only what the citation itself hides matters, not what came before it.
  if (endsIn(run, cmd)) {
    const own = new Set(hiddenParts(cmd).map((h) => h.cmd));
    return run.hides.find((h) => !h.check && own.has(h.cmd));
  }
  return run.hides.find((h) => h.cmd.includes(cmd) || (!h.check && cmd.includes(h.cmd)));
}

/** Why one receipt (with a verdict) does not hold up against the ledger, or null if it does. */
function check(receipt, ledger, cwd) {
  const verdict = verdictOf(receipt);
  if (verdict === "NO-GO") return null; // an honest NO-GO is never a false "done"

  const cited = [...withoutUnverified(receipt).matchAll(CITED)]
    .map(([, c]) => withoutOwnCd(norm(c.trim().replace(/^`(.+)`$/, "$1")), cwd))
    .filter(Boolean);
  if (!cited.length && verdict === "GO") {
    return "liarliar: the verdict is GO, but the receipt cites no command. GO needs at least one `$ command` run " +
      "after the last edit; claims without one belong under UNVERIFIED, with the verdict GO WITH UNVERIFIED.";
  }
  const lastEdit = lastEditAt(ledger);
  for (const cmd of cited) {
    const all = ledger.flatMap((e, i) => (e.k === "run" && e.cmd.includes(cmd) ? [{ ...e, i }] : []));
    // When the cited command itself ran (alone, or after `cd x &&` / `x;`), only those runs count:
    // a narrower `npm test -- --grep slug` must not stand in for a failed or stale `npm test`.
    const whole = all.filter((e) => e.cmd === cmd || endsIn(e, cmd));
    const runs = whole.length ? whole : all;
    if (!runs.length) return `liarliar: the receipt cites \`${clip(cmd)}\`, but no such command ran in this session (background runs do not count). ${RULE}`;
    const fresh = runs.filter((e) => e.i > lastEdit);
    if (!fresh.length) return `liarliar: \`${clip(cmd)}\` last ran before the most recent file edit, so it says nothing about the current code. ${RULE}`;
    // A passing run that hides the command's exit code proves nothing either way, so it is set aside.
    const shown = fresh.filter((e) => !hiddenIn(e, cmd));
    if (!shown.length) {
      const h = hiddenIn(fresh.at(-1), cmd);
      return `liarliar: \`${clip(h.cmd.includes(cmd) ? cmd : h.cmd)}\` ran, but the exit code of that run belongs to what follows it (\`${clip(h.by)}\`), so a ` +
        "failure would not have shown. A run is proof when the command is alone, comes last, is followed by `&&`, or is " +
        `piped after \`set -o pipefail;\`. ${RULE}`;
    }
    if (!shown.at(-1).ok) {
      return `liarliar: the latest run of \`${clip(cmd)}\` failed (non-zero exit), but the verdict is not NO-GO. ` +
        "A cited command is proof only when it exits 0 on success; a check that passes by finding nothing can be " +
        `negated, like \`! grep -q pattern\`. ${RULE}`;
    }
  }
  return null;
}

/** The Stop-hook decision: a block reason, or null to let the agent stop. */
export function decide(input, ledger, env = {}) {
  if (/^(off|0|false|no)$/i.test(String(env.LIARLIAR ?? "").trim())) return null;
  const blocks = since(ledger, anyStop).filter((e) => e.k === "block").length;
  if (input?.stop_hook_active && blocks >= MAX_BLOCKS) return null;
  return judge(input?.last_assistant_message, ledger, input?.cwd);
}

/** True when a stop that the gate lets through is a check-in question while files still need a receipt. The gate
 * then logs { k: "stop", ask: true }, so the receipt stays owed in the next turn. */
export function checkInDeferred(message, ledger) {
  const text = String(message ?? "");
  return Boolean(text.trim()) && !receiptsIn(text).length && since(ledger, plainStop).some(isEdit) && checkIn(text);
}
