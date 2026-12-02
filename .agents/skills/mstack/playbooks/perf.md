# Perf

Something measurable is slow. You own the numbers: every fix ties to a measurement, not to reading
the code and assuming.

1. **Baseline** on the real setup (the real app, a real boot, a real query). Several runs, report the
   median and how you measured. Other sessions share this machine: rerun when a number looks noisy.
2. **Find what dominates.** Profile or time the parts. Don't claim a cause or a ceiling you haven't
   measured.
3. **Fix with the cheapest idea that reaches the goal,** tried in this order:
   don't do it at all, don't do it twice, do less, do it later, do it in the background, do it in
   parallel, do it faster. Stop when the goal is met.
4. **Measure after** the same way. Compare against the baseline; a gain inside the noise isn't a gain.
5. **Keep it minimal.** No logic rewrites; one concern per PR.
6. **Open a PR** (`open-pr.md`) with a plain title saying what changes (no numbers) and the before/after table in
   Testing, or in a repo without PRs, commit to main with the numbers in the commit message.

**Report:** baseline, after, delta, how you measured, what you tried that didn't help.
