---
name: wt
description: Start the task in a new Worktrunk worktree named after it, and move this session into it before any edit. Only when invoked as /wt.
disable-model-invocation: true
---

# /wt

The task is the rest of the user's message. Do this before reading deeply or editing anything:

1. Name the branch from the task: `max/<short-kebab-name>`, with the ticket id first if there is one
   (`max/pltfrm-1234-credit-rounding`). Ask only if the task gives nothing to name it by.
2. From the repo's main checkout (`~/dev/<repo>`, where this session started), create the worktree. Worktrunk runs
   the repo's pre-start (env files, dependencies, `CLAUDE.local.md`):

   ```sh
   command wt switch --no-cd -y -c max/<name> -b origin/main --format json </dev/null | grep '^{' | tail -1 | jq -r .path
   ```

3. Move the session into the printed path, right away, without waiting to be asked:
   - Cockpit: call `move_to` (`mcp__cockpit__move_to`) with `path` set to the path, then end your turn; the chat
     continues there.
   - Cursor: call `move_agent_to_root` (cursor-app-control) with `rootPath` set to the path.
   - No such tool: `cd` there and use that path for every command and edit.
4. Say the branch and path in one line, then do the task there. Never edit the main checkout.

If the session already started inside a worktree (not `~/dev/<repo>`), skip all this and say so.
