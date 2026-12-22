#!/usr/bin/env bash
# Run the exact commands in hooks/hooks.json through bash, the way Claude Code does, with recorded-shape payloads.
# This checks the shell guard, quoting, the ledger and the exit codes on this OS. It is not a live agent session.
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
command -v cygpath >/dev/null 2>&1 && root=$(cygpath -m "$root")
export CLAUDE_PLUGIN_ROOT="$root"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
command -v cygpath >/dev/null 2>&1 && tmp=$(cygpath -m "$tmp")
export LIARLIAR_DIR="$tmp/a folder with spaces"; unset LIARLIAR
fail=0
hook() { node -p "require('$root/hooks/hooks.json').hooks['$1'][0].hooks[0].command"; }
post=$(hook PostToolUse); bad=$(hook PostToolUseFailure); stop=$(hook Stop)
run() { # <expected exit> <label> <command> <json>
  printf '%s' "$4" | bash -c "$3" >/dev/null 2>"$tmp/err"; got=$?
  if [ "$got" = "$1" ]; then echo "ok    exit $got  $2"; else echo "FAIL  exit $got, wanted $1  $2"; cat "$tmp/err"; fail=1; fi
}
edit='{"session_id":"s","hook_event_name":"PostToolUse","tool_name":"Write","tool_input":{"file_path":"src/a.js"}}'
passed='{"session_id":"s","hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":"npm test"},"tool_response":{}}'
failed='{"session_id":"s","hook_event_name":"PostToolUseFailure","tool_name":"Bash","tool_input":{"command":"npm test"},"error":"Exit code 1"}'
go='{"session_id":"s","hook_event_name":"Stop","stop_hook_active":false,"last_assistant_message":"Done.\n\n```receipt\nCLAIM  works\n  $ npm test\nVERDICT  GO\n```"}'
bare='{"session_id":"s","hook_event_name":"Stop","stop_hook_active":false,"last_assistant_message":"Fixed. All tests pass."}'
run 0 "log an edit" "$post" "$edit"
run 2 "block a done with no receipt" "$stop" "$bare"
run 0 "log a failing test run" "$bad" "$failed"
run 2 "block GO over the failing run" "$stop" "$go"
rm -rf "$LIARLIAR_DIR"
run 0 "log an edit" "$post" "$edit"
run 0 "log a passing test run" "$post" "$passed"
run 0 "accept the true receipt" "$stop" "$go"
run 0 "fail open on input that is not JSON" "$stop" "not json"
run 0 "exit quietly when node is missing" "PATH=/nonexistent; $stop" "$bare"
exit $fail
