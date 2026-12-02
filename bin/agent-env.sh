# The environment of every shell on both machines: zsh through .zshenv, the agents' bash through BASH_ENV (which
# .claude/settings.json sets to /opt/homebrew/etc/agent-env.sh, a link to this file on both machines). Every bash script an
# agent runs reads it too, so: plain sh, exports only, fast, silent.
for _d in "$HOME/.local/share/mise/shims" "$HOME/.local/bin"; do
  case ":$PATH:" in *":$_d:"*) ;; *) PATH="$_d:$PATH" ;; esac
done
unset _d

# No telemetry, per tool. Not DO_NOT_TRACK: Claude Code obeys it and loses its feature flags (skill sync, /ship, ...).
export T3CODE_TELEMETRY_ENABLED=false T3CODE_OTEL_SDK_DISABLED=true
export TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1 STORYBOOK_DISABLE_TELEMETRY=1 ASTRO_TELEMETRY_DISABLED=1
export EXPO_NO_TELEMETRY=1 VERCEL_TELEMETRY_DISABLED=1 WRANGLER_SEND_METRICS=false CREATE_CLOUDFLARE_TELEMETRY_DISABLED=1
export CHECKPOINT_DISABLE=1 STRIPE_CLI_TELEMETRY_OPTOUT=1 GH_TELEMETRY=false HOMEBREW_NO_ANALYTICS=1

# devbox
case "${OSTYPE:-}" in linux*)
  # several agents build at once; turbo's default of 10 tasks each froze it (2026-11-24)
  export TURBO_CONCURRENCY="${TURBO_CONCURRENCY:-5}"
  # ...and turbo, oxlint, oxfmt and rolldown (mimalloc) ask for 2 MB pages: with fragmented memory the kernel swaps processes
  # out to build them, with 20 GB free, and fails anyway.
  export MIMALLOC_ALLOW_THP="${MIMALLOC_ALLOW_THP:-0}"
  # when memory runs out, what an agent runs goes before the agent
  [ ! -r "$HOME/dotfiles/bin/agent-oom.sh" ] || . "$HOME/dotfiles/bin/agent-oom.sh"
;; esac
