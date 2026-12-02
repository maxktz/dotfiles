---
name: pr-review-visuals
description: "Show what PR review comments would change visually: for the comments whose suggestion actually changes how the UI looks, screenshot it before and after applying the suggestion, and compose a card with the reviewer's comment on top and the two screenshots below, ready to drop into the PR thread or Slack. Code-only comments and suggestions that turn out pixel-identical get a one-line note instead of a card. Use when Max asks to visualize review comments, compare a suggestion, or make before/after images for a reviewer. [skill should only be triggered manually]"
disable-model-invocation: true
---

# PR Review Visuals

Turn "would this suggestion look better?" into an image Max can judge at a glance and send to the reviewer, who should understand it without reading code: their comment verbatim on top, **Current** on the left, **With the suggested change** on the right, one muted line under the right image saying what was changed.

Cards are only for comments that visibly change the UI. Most review comments don't (renames, early returns, moving logic, swapping one wrapper for an identical one), and a card for those wastes Max's time and buries the ones he has to judge. Sort first, prove "no change" with a diff when in doubt, and make cards only for what's left.

The suggestion is only applied temporarily. Nothing is committed; the working tree ends clean.

## Workflow

1. **Sort the comments.** Read each comment and the code it points at, and put it in one of three groups:
   - **Code-only**: can't change pixels (renames, early returns, extracting components, moving logic). No screenshots; list them for Max as code-only.
   - **Might change the UI**: touches styling, layout, copy or which component renders, but could turn out identical (e.g. moving padding onto a wrapper). Capture before and after, and let the diff decide.
   - **Changes the UI**: clearly visible (removed text, a different component, a size change). Capture and make a card.
2. **Find a state that shows it.** A screen where the comment's subject is visible: the right page, tab, input and data. If no fixture shows it (e.g. no example tool has a key-value input), make the state with a temporary edit and say so in the note.
3. **Capture Current.** Use a scripted browser (Playwright via the repo's `@playwright/test` and local Chrome: `chromium.launch({ channel: 'chrome' })`) so both shots are reproducible: same viewport, device scale factor 2, color scheme, URL and interactions. Match the scale of the PR's other screenshots when there are any.
4. **Apply what the reviewer means, and nothing more.** Read the comment for its intent: usually a code pattern ("use `paths` from the link component", "no `useLocation`"), not a behavior change. If the most literal reading would break something the reviewer obviously wouldn't want (e.g. a link that drops the user out of their conversation), that isn't their suggestion. Implement it the way they'd expect; if the UI then doesn't change, it's code-only and gets no card. Don't add your own styling tweaks to make the After look better, since that makes the comparison dishonest. If a faithful application of their intent looks broken, that's the finding.
5. **Wait for it to land.** Hot reload for app code. A shared package consumed from its build output (e.g. a design-system `dist` rebuilt by a watcher) needs the rebuild to finish: check the built file contains the change before capturing. A capture taken before the rebuild looks "identical" and is wrong.
6. **Capture After** with the identical script, then **revert** the edit (`git checkout -- <files>`) and confirm `git status` is clean.
7. **Diff before judging** (`scripts/diff.py before.png after.png --crop …`):
   - **Identical**: no visual change. Report it as code-only; no card.
   - **Differs only where content is time-dependent** (durations, timestamps, loading states that hadn't finished): recapture, waiting for the content to settle. Don't present noise as a change.
   - **Real difference**: make a card.
8. **Crop** to the region the comment is about plus enough surroundings to recognise where it is in the app. Use the same box for both images. Don't cut through text, tabs or controls at the edges; shift the box until they're whole or out.
9. **Compose** with `scripts/compose.py`, passing the comment verbatim (write it to a file with `--comment-file` when it has backticks or quotes):

   ```bash
   python3 <skill-dir>/scripts/compose.py --before b.png --after a.png --crop 1820,300,2940,1000 \
     --location tool-request.tsx:51 --comment-file comment.txt \
     --note "SettingsDescription swapped for Txt body-sm muted." --out review-14.png
   ```

   `compose.py` outlines the changed region on both images by default (from the diff). When the diff box is noisy or too broad, pass the box yourself with `--highlight x0,y0,x1,y1` (crop coordinates, repeatable). Start the note with what to look at ("Outlined: the page behind the drawer…").

10. **Look at every card as if you'd never seen the app.** It must answer "what changed?" in a couple of seconds: the comment readable, both sides in the same state, the change outlined, nothing clipped, the note fully visible. If you have to search for the difference, so will Max; fix the card before sending. When the After side looks broken (an error page, an empty screen), say in the note that this is what the app really shows, so it isn't mistaken for a failed capture. Then send the cards with one line each on what changes and your take.

Keep images in the session scratchpad, not the repo. Name them by comment number (`review-<n>.png`) so Max can match them to threads.
