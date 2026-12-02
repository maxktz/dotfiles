local folders = {
  closed = '󰉋',
  open = '󰝰',
  empty = '󰉖',
  empty_open = '󰷏',
}

return {
  file = '󰈔',
  folders = folders,
  git = {
    branch = '',
    added = '+',
    removed = '−',
  },
  diagnostics = {
    error = '󰅚',
    warn = '󰀪',
    hint = '',
    info = '',
  },
  cwd = folders.closed,
}
