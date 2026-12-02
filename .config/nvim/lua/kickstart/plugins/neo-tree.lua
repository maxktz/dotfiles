-- Neo-tree is a Neovim plugin to browse the file system
-- https://github.com/nvim-neo-tree/neo-tree.nvim

vim.pack.add {
  { src = 'https://github.com/nvim-neo-tree/neo-tree.nvim', version = vim.version.range '*' },
  'https://github.com/nvim-lua/plenary.nvim',
  'https://github.com/MunifTanjim/nui.nvim',
}

vim.keymap.set('n', '\\', '<Cmd>Neotree reveal<CR>', { desc = 'NeoTree reveal', silent = true })

local icons = require 'kickstart.icons'

require('neo-tree').setup {
  hide_root_node = true,
  default_component_configs = {
    icon = {
      folder_closed = icons.folders.closed,
      folder_open = icons.folders.open,
      folder_empty = icons.folders.empty,
      folder_empty_open = icons.folders.empty_open,
    },
    diagnostics = {
      symbols = {
        error = icons.diagnostics.error,
        warn = icons.diagnostics.warn,
        hint = icons.diagnostics.hint,
        info = icons.diagnostics.info,
      },
    },
    git_status = {
      symbols = {
        added = '',
        deleted = '',
        modified = '',
        renamed = '',
        untracked = '',
        ignored = '',
        unstaged = '',
        staged = '',
        conflict = '',
      },
    },
    indent = {
      with_markers = false,
    },
  },
  window = {
    position = 'float',
  },
  filesystem = {
    follow_current_file = {
      enabled = true,
    },
    filtered_items = {
      show_hidden_count = false,
      hide_dotfiles = false,
      hide_gitignored = false,
      hide_ignored = false,
      hide_by_name = {
        '.git',
        '.DS_Store',
        'thumbs.db',
      },
    },
    window = {
      mappings = {
        ['\\'] = 'close_window',
      },
    },
  },
}
