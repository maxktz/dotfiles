# Pickup

Continuing a task an earlier session started (a transcript, a branch, a PR). The earlier work is your
starting point: don't redo it.

1. **Find the trail:** the earlier session's transcript (`~/.claude/projects/<workspace>/*.jsonl` for
   this worktree only), the branch, the PR and its comments, the issue. Long transcripts: read
   them in a subagent and keep only the timeline and decisions.
2. **Rebuild the state:** what's committed and pushed (`git log`, diff against main), what's still open,
   which decisions the user already made and why. Don't reopen settled decisions.
3. **Name the resume point:** done vs left, in a few lines.
4. **Continue in the matching playbook** (bug-fix, feature, prototype, perf, open-pr, babysit).
5. **Check inherited claims** against the real app before building on them. An earlier "it works" is a
   claim, not proof.

**Report** (first, before continuing, when the user comes back to a task): where it stands, what was decided,
what's next, what needs them.
