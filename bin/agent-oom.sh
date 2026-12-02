# Sourced by every shell on the devbox (bin/agent-env.sh). When memory runs out, what an agent runs (builds,
# tests, browsers) goes before the agent itself. A process may always raise its own score, and its children inherit it.
if [ -n "${CLAUDECODE:-}" ] && read -r _adj 2>/dev/null < /proc/self/oom_score_adj && [ "$_adj" -lt 500 ]; then
  echo 500 2>/dev/null > /proc/self/oom_score_adj || :
fi
unset _adj
