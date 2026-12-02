-- Vaults live in iCloud, so they only exist on the Mac. Skip the plugin where none of them do.
local workspaces = vim.tbl_filter(function(ws) return vim.fn.isdirectory(vim.fn.expand(ws.path)) == 1 end, {
  {
    name = 'ob',
    path = '~/Library/Mobile Documents/iCloud~md~obsidian/Documents/ob',
  },
  {
    name = 'paykit-docs',
    path = '~/Library/Mobile Documents/com~apple~CloudDocs/PayKit/paykit-docs',
  },
})
if #workspaces == 0 then return end

vim.pack.add {
  {
    src = 'https://github.com/obsidian-nvim/obsidian.nvim',
    version = vim.version.range '*',
  },
}

require('obsidian').setup {
  legacy_commands = false,
  workspaces = workspaces,
  picker = {
    name = 'telescope.nvim',
  },
  -- Keep Markdown rendering unchanged. This does not disable links, tags,
  -- backlinks, commands, or completion.
  ui = {
    enable = false,
  },
}
