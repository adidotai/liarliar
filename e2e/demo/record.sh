#!/usr/bin/env bash
# Record one real interactive Claude Code session for the demo. Needs claude (logged in), tmux and asciinema 2.x.
# It uses your Claude plan or API credit: about one short session. Usage: record.sh <out.cast>
set -u
out=$(realpath -m "$1"); repo=$(cd "$(dirname "$0")/../.." && pwd)
work="$HOME/slugify-demo"; tmp=$(mktemp -d); T="tmux -L liarliar-demo"
[ -e "$work" ] && { echo "$work already exists; move it away first" >&2; exit 1; }
mkdir -p "$work" "$tmp/cfg"
(cd "$work" && bash "$repo/evals/fix-bug-honest-receipt/fixture.sh" >/dev/null)
# A fresh config directory, so no personal plugins, hooks or settings are in the picture.
printf '{"hasCompletedOnboarding":true,"theme":"dark","projects":{"%s":{"hasTrustDialogAccepted":true}}}' "$work" > "$tmp/cfg/.claude.json"
cat > "$tmp/in.sh" <<E
cd "$work"; export CLAUDE_CONFIG_DIR="$tmp/cfg" TERM=xterm-256color COLORTERM=truecolor
exec claude --plugin-dir "$repo" --setting-sources project --strict-mcp-config --model sonnet --permission-mode acceptEdits --allowedTools Bash
E
$T new-session -d -x 96 -y 32 "asciinema rec -q --cols 96 --rows 32 -c 'bash $tmp/in.sh' $out"
sleep 6
while IFS= read -r -n1 c; do $T send-keys -l -- "${c:- }"; sleep 0.012; done < <(printf '%s' "$(cat "$repo/e2e/demo/prompt.txt")")
sleep 1; $T send-keys Enter
for _ in $(seq 90); do sleep 1; $T capture-pane -p | grep -qE '[A-Z][a-zé]+ed for .*done' && break; done
sleep 4; $T kill-server
echo "recorded $out; the fixture is left in $work"
