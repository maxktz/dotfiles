# Interactive zsh config, one file with sections (search for "# ===").
# Mac/Linux and per-machine differences are handled inline; secrets go in ~/.zshrc.local (untracked).
#
# Agent shells (Claude Code, Cursor, Gemini, OpenCode) get PATH, environment and functions, and skip
# everything made for people: prompt, Oh My Zsh and its plugins, aliases, zoxide. Their commands then
# behave like plain zsh (`cd`, `ls` are the real ones) and print nothing extra. Codex runs `zsh -lc`,
# which never reads this file.
[[ -n $CLAUDECODE || -n $CURSOR_AGENT || -n $GEMINI_CLI || -n $OPENCODE ]] && _agent_shell=1

# Powerlevel10k instant prompt: must stay near the top, before anything that prints.
if [[ -z $_agent_shell && -r "${XDG_CACHE_HOME:-$HOME/.cache}/p10k-instant-prompt-${(%):-%n}.zsh" ]]; then
  source "${XDG_CACHE_HOME:-$HOME/.cache}/p10k-instant-prompt-${(%):-%n}.zsh"
fi

# === PATH (base entries; runtimes below add theirs, then our own tools go first) ===
typeset -U path   # drop duplicates
export BUN_INSTALL="$HOME/.bun"
if [[ "$OSTYPE" == darwin* ]]; then
  export PNPM_HOME="$HOME/Library/pnpm"
else
  export PNPM_HOME="$HOME/.local/share/pnpm"
fi
path=(
  $BUN_INSTALL/bin
  $PNPM_HOME
  $path
  /opt/homebrew/bin(N)
  /opt/homebrew/sbin(N)
  $HOME/.local/bin
  /Applications/Obsidian.app/Contents/MacOS(N)
)
fpath=($HOME/.grok/completions/zsh(N) $fpath)   # compinit runs once, inside Oh My Zsh

# === Runtimes (Node, Python, Go, Bun, Deno, pnpm and global CLIs; versions in ~/.config/mise/config.toml) ===
# Agents use mise's shims (on PATH from .zshenv) instead of its prompt hook.
[[ -z $_agent_shell ]] && eval "$(mise activate zsh)"

# Our own tools win over everything above.
path=($HOME/.grok/bin $HOME/dotfiles/bin $HOME/.opencode/bin $path)

# === Environment ===
# One Turbo build cache shared by all repos and worktrees (entries are content-hashed), so a new
# worktree reuses builds instead of starting from an empty per-checkout .turbo/cache.
export TURBO_CACHE_DIR="$HOME/.cache/turbo"
export CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY=1
if [[ -n $SSH_CONNECTION ]]; then
  export EDITOR='vim'
else
  export EDITOR='nvim'
fi

# === Functions ===
# Copy a file or directory's absolute path, or the current directory by default.
pwdcopy() {
  local file="${1:-.}"
  [[ $file = /* ]] || file="$PWD/$file"
  print -n "${file:a}" | clipcopy || return 1
  echo ${(%):-"%B${file:a}%b copied to clipboard."}
}

killport() {
  lsof -ti:"$1" | xargs kill -9
}

# git commit with both author and committer date set: datecommit "2026-01-01 12:00" -m "msg"
datecommit() {
  local date="$1"
  shift
  GIT_AUTHOR_DATE="$date" GIT_COMMITTER_DATE="$date" git commit "$@"
}

# Toggle the trailing newline of a file and commit just that file, optionally dated.
autocommit() {
  local file="$1"
  local date="$2"
  shift 2
  if [[ ! -f "$file" ]]; then
    echo "Error: File '$file' not found"
    return 1
  fi
  if [[ -n "$(tail -c 1 "$file")" ]]; then
    echo "" >> "$file"
  else
    truncate -s -1 "$file"
  fi
  git add "$file"
  if [[ -n "$date" ]]; then
    GIT_AUTHOR_DATE="$date" GIT_COMMITTER_DATE="$date" git commit "$@"
  else
    git commit "$@"
  fi
}

# wt, but first fetch the -b/--base ref when it's a remote branch (e.g. upstream/main).
# Usage: wtb switch -b upstream/main -c <branch>
wtb() {
  local base="" prev=""
  for arg in "$@"; do
    case "$prev" in -b|--base) base="$arg" ;; esac
    case "$arg" in --base=*) base="${arg#--base=}" ;; esac
    prev="$arg"
  done
  local remote="${base%%/*}"
  if [[ "$base" == */* ]] && git remote | grep -qx "$remote"; then
    git fetch -q "$remote" "${base#*/}" || return
  fi
  wt "$@"
}

# === Agents (keys are read from 1Password at call time, items "api-key; <service>; <name>" in the dev vault) ===
_secret() { op item get "api-key; $1" --vault dev --fields credential --reveal 2>/dev/null; }

codex() {
  if [[ "$OSTYPE" == linux* ]]; then
    command codex \
      -c 'model_provider="openai"' \
      -c 'notify=[]' \
      -c 'mcp_servers.node_repl.enabled=false' \
      "$@"
  else
    command codex -c 'model_provider="openai"' "$@"
  fi
}

# Codex through the Vercel AI Gateway / the local CLIProxyAPI.
codexv() { AI_GATEWAY_API_KEY="$(_secret "vercel-ai-gateway; claudev-codexv")" command codex -c 'model_provider="vercel"' "$@"; }
codexp() { CLIPROXYAPI_KEY="$(_secret "cliproxyapi; local")" command codex -c 'model_provider="cliproxyapi"' "$@"; }

# Claude Code through the Vercel AI Gateway.
claudev() {
  ANTHROPIC_BASE_URL="https://ai-gateway.vercel.sh" \
  ANTHROPIC_AUTH_TOKEN="$(_secret "vercel-ai-gateway; claudev-codexv")" \
  ANTHROPIC_API_KEY="" \
    claude "$@"
}

# Claude Code on other models through the local CLIProxyAPI (127.0.0.1:8317).
_claude_proxy() {
  local opus="$1" sonnet="$2" haiku="$3"
  shift 3
  ANTHROPIC_BASE_URL="http://127.0.0.1:8317" \
  ANTHROPIC_AUTH_TOKEN="$(_secret "cliproxyapi; local")" \
  ANTHROPIC_API_KEY="" \
  ANTHROPIC_DEFAULT_OPUS_MODEL="$opus" \
  ANTHROPIC_DEFAULT_SONNET_MODEL="$sonnet" \
  ANTHROPIC_DEFAULT_HAIKU_MODEL="$haiku" \
    claude "$@"
}
claudegpt()  { _claude_proxy gpt-5.5 gpt-5.5 gpt-5.4-mini "$@"; }
claudegrok() { _claude_proxy grok-build-0.1 grok-build-0.1 grok-3-mini-fast "$@"; }

# pi with Exa web search when its key is in 1Password.
pi() {
  local exa_api_key
  exa_api_key="$(_secret "exa; pi-web-access")"
  if [[ -n "$exa_api_key" ]]; then
    EXA_API_KEY="$exa_api_key" command pi "$@"
  else
    command pi "$@"
  fi
}

# === Per machine ===
[[ -f "$HOME/.zshrc.local" ]] && source "$HOME/.zshrc.local"   # untracked: secrets, one-offs

# Everything below is for people only.
if [[ -n $_agent_shell ]]; then
  unset _agent_shell
  return
fi

# === Prompt (Oh My Zsh + Powerlevel10k; edit with `p10k configure` or ~/.p10k.zsh) ===
export ZSH="$HOME/.oh-my-zsh"
ZSH_THEME="powerlevel10k/powerlevel10k"
plugins=(
  git                       # git aliases
  zsh-syntax-highlighting
  zsh-autosuggestions
  bun
  codex
)
zstyle ':omz:update' mode auto
zstyle ':omz:update' frequency 14   # check for updates every 2 weeks
source "$ZSH/oh-my-zsh.sh"
[[ -r ~/.p10k.zsh ]] && source ~/.p10k.zsh
[[ -s "$BUN_INSTALL/_bun" ]] && source "$BUN_INSTALL/_bun"

# Over SSH there's no local clipboard: send copies to the Mac's clipboard with OSC 52 (Ghostty applies it).
# Replaces Oh My Zsh's clipcopy (used by pwdcopy and others).
if [[ -n $SSH_TTY ]]; then
  clipcopy() {
    local data
    data="$(cat "${1:-/dev/stdin}" | base64 | tr -d '\n')" || return 1
    printf '\e]52;c;%s\a' "$data" > /dev/tty
  }
fi

# === Aliases ===
alias ls="lsd"
alias c="clear"
alias e="exit"
alias vim="nvim"
alias lg="lazygit"
alias copycd='echo "cd $(pwd)" | pbcopy'
# bun in place of npm/npx
alias bnpm="bun"
alias bnpx="bun x"
alias bunx="bun x"
# agents
alias oc="opencode"
alias cursor="cursor-agent"
alias agent="cursor-agent"
alias mc="mastracode"
# Ubuntu ships bat and fd as batcat and fdfind
(( $+commands[batcat] )) && ! (( $+commands[bat] )) && alias bat=batcat
(( $+commands[fdfind] )) && ! (( $+commands[fd] )) && alias fd=fdfind

# === Integrations ===
# Worktrunk: `wt switch` can change the shell's directory.
command -v wt >/dev/null && eval "$(command wt config shell init zsh)"


# === zoxide (must initialize last: installers that append to this file, like Bun's, go above it) ===
eval "$(zoxide init zsh)"
alias cd="z"
