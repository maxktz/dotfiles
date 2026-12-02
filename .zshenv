[ -s "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"

# Vite+ bin (https://viteplus.dev)
[ -s "$HOME/.vite-plus/env" ] && . "$HOME/.vite-plus/env"

# Every zsh, including non-interactive ones (`ssh devbox claude`, scripts): our tools and mise-managed CLIs.
# Interactive shells add the rest in .zshrc.
typeset -U path
path=($HOME/.local/bin $HOME/.local/share/mise/shims $path)

# What bash gets too (telemetry off, devbox limits, memory): one file for both shells.
[[ -r $HOME/dotfiles/bin/agent-env.sh ]] && . $HOME/dotfiles/bin/agent-env.sh
export BASH_ENV=${BASH_ENV:-$HOME/dotfiles/bin/agent-env.sh}

# Claude Code's Bash tool: real bash (5+). Agents write bash, and zsh broke them all the time (unmatched globs, ${(f)...}).
for _b in /opt/homebrew/bin/bash /bin/bash; do [[ -x $_b ]] && { export CLAUDE_CODE_SHELL=$_b; break; }; done; unset _b
# Agents that still run zsh (older sessions, Codex, Cursor): an unmatched glob stays as written, as in bash.
[[ -n $CLAUDECODE || -n $CURSOR_AGENT || -n $GEMINI_CLI || -n $OPENCODE || -n $CODEX_SANDBOX ]] && setopt NO_NOMATCH
true
