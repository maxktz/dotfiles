# Prototype

A design or behavior choice that's faster to see than to discuss. You own picking the right options,
not polished code. Speed over polish; the winner gets built properly afterwards.

1. **Name the decision.** Which layout, interaction, density, wording, or behavior. No decision to make
   means no prototype: go to `feature.md`.
2. **References when the space is open.** Two or three products that solve it well; show the user the
   directions before building if they differ a lot. Skip when the direction is already set.
3. **Build variants inside the real page,** behind a tab switcher, dev only:
   - A **current** tab that shows today's version, untouched, for comparison.
   - One tab per variant, labeled by what's different ("Dense", "Inline actions"), never "A/B/C", so
     the user can refer to them.
   - Each variant genuinely different and fully working, with realistic content. Craft bar and switcher
     details: the `prototype` skill.
   - The URL stays the same while you iterate.
4. **Check every tab yourself** in the browser before showing the user: renders, interactions work, no
   console errors.
5. **Iterate with the user.** "One more" means a new tab, not a replacement. Remove the tabs they reject.
   When they pick, rename it **final** and keep **current** next to it until they confirm.
6. **Hand over.** Remove the switcher and the losing variants, then build the winner properly via
   `feature.md` (components, tokens, the PR).

**Report:** the URL, each tab's name and what it tries, tradeoffs, your recommendation. Say plainly that
the variants are throwaway.
