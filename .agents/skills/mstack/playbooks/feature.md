# Feature

An improvement or new behavior. You own the design: decide it deliberately, then build the smallest
version that delivers it.

1. **Understand what's there.** Read the code the change touches and the components it should reuse
   (the repo's design system first). Note the existing pattern you'll follow.
2. **Look at references.** How do products people already know solve this? The repo profile names the
   usual ones. Clone a reference shallowly into `~/dev/refs/<name>` when you need its source. Pick one
   to follow, or say why none fits.
3. **Name the shape before writing logic.** The data it works on, its states, where it lives. A state
   list or a small table beats scattered booleans.
4. **Open design question that running something could answer?** Switch to `prototype.md`, let the user
   pick, then come back here with the winner.
5. **Build it.** Reuse components and tokens. If a shared component needs a change, change it there
   and check its other users. No code beyond the task; bigger ideas go in the report as proposals.
6. **Verify on the real app** in every state you introduced (empty, loading, error, long content, both
   themes when it's UI).
7. **Open a PR** (`open-pr.md`), or in a repo without PRs, commit to main. Name the reference you
   followed (the PR's Why section, or the commit message).

**Report:** what's new for the user, the reference and design choices (a small table when you weighed
alternatives), URLs and steps, open decisions, and what's unverified.
