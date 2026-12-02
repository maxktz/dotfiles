# Bug fix

Something is broken. Every line you ship traces to evidence. A change that "might help" is a guess,
not a fix: it doesn't ship, and when evidence rules a guess out, revert what it motivated.

1. **Reproduce it yourself** on the surface where it happens (the running app in the built-in browser,
   the API, the CLI). Use the issue's steps; if there are none, find them. Can't reproduce: tighten the
   conditions or add logging until it fires, and only then tell the user exactly what blocked you.
2. **Find the cause.** List the candidate explanations, then rule them out with evidence (logs,
   breakpoints, git history of the code: `git log -L`, blame) until one survives. Don't guess at state:
   instrument and read it.
3. **Fix at the root, smallest change.** The cause, not the symptom. A UI bug in a shared component is
   fixed in the component, not patched in the page that showed it. If the right fix is bigger than the
   task (a design-system change, other callers), propose it instead of doing it.
4. **Verify on the same surface.** The original repro now behaves as expected, on your branch, next to
   main. "Couldn't check" or checking somewhere else is not a pass; say so.
5. **Test only when it earns its place.** A regression test when there's a cheap one that would have
   caught this; commit it before the fix so the history shows it failing first. No test is better than
   a weak one.
6. **Open a PR** (`open-pr.md`), or in a repo without PRs, commit to main.

**Report:** what was broken (current vs expected), the cause, the fix, how you verified it, the URLs and
steps for the user, and what's unverified.
