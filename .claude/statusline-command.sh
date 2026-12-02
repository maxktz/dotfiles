#!/bin/sh
input=$(cat)
cwd=$(echo "$input" | jq -r '.cwd')
model=$(echo "$input" | jq -r '.model.display_name' | tr 'A-Z ' 'a-z-')
branch=$(git -C "$cwd" --no-optional-locks rev-parse --abbrev-ref HEAD 2>/dev/null)
home_cwd=$(echo "$cwd" | sed "s|^$HOME|~|")
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty')

theme_slug=$(jq -r '.theme // empty' "$HOME/.claude/settings.json" 2>/dev/null | sed 's/^custom://')
theme_file="$HOME/.claude/themes/$theme_slug.json"
theme_text=$(jq -r '.overrides.text // empty' "$theme_file" 2>/dev/null)
theme_subtle=$(jq -r '.overrides.subtle // empty' "$theme_file" 2>/dev/null)

ansi_hex() {
  hex=$(printf '%s' "$1" | sed 's/^#//')
  case "$hex" in
    [0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])
      r=$((16#$(printf '%s' "$hex" | cut -c1-2)))
      g=$((16#$(printf '%s' "$hex" | cut -c3-4)))
      b=$((16#$(printf '%s' "$hex" | cut -c5-6)))
      printf '\033[38;2;%s;%s;%sm' "$r" "$g" "$b"
      ;;
  esac
}

R=$(printf '\033[0m')      # reset
TEXT=$(ansi_hex "$theme_text")
SUBTLE=$(ansi_hex "$theme_subtle")
[ -n "$TEXT" ] || TEXT=$(printf '\033[38;5;246m')
[ -n "$SUBTLE" ] || SUBTLE=$(printf '\033[2m')
SEP="${SUBTLE} · ${R}"

out="${TEXT}${model}${R}${SEP}${TEXT}${home_cwd}${R}"
[ -n "$branch" ] && out="${out}${SEP}${TEXT}${branch}${R}"
[ -n "$used" ] && out="${out}${SEP}${TEXT}$(printf '%.0f' "$used")%${R}"

printf "%s" "$out"
