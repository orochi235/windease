## An arrival can lose its announced position because its old rectangle is still published
- where: src/focus/announcer.ts:122 (bindAnnouncer)
- scenario: Focus an empty focusable container by ID while its source strip renders it as a collapsed rail. Move it to a CSS-flow destination with visible siblings, leaving the source geometry published until the destination renders. The destination projection includes the arrival. Its non-null source rectangle and collapsed flag make it fail both the missing-rectangle exception and the reachable-rectangle check. The announcement omits the position of the arrival in the destination.
- evidence: read
- severity: medium
- fix: src/focus/announcer.test.ts
- size: function
- cause: arrival geometry is checked for staleness only when the old rectangle is absent
- confidence: sure

## Home and End can jump into the focused pane's former sibling group
- where: src/focus/resolve.ts:154 (builtinResolve)
- scenario: In a throttled store, move focused pane A from a row containing A and B into a different container. Before the move publishes, resolve `last` from A. It returns B from A's former row, even though B is no longer a sibling. The arrow and next/previous paths already defer navigation from this stale source until publication catches up.
- evidence: read
- severity: medium
- fix: src/focus/resolve.test.ts
- size: line
- cause: endpoint intents skip the live source eligibility check
- confidence: sure

## Strategy navigation receives raw configuration where layout receives an options record
- where: src/focus/resolve.ts:128 (builtinResolve)
- scenario: Create a custom-strategy container with the legacy array config `[100, 150, 200]` used in `src/store.test.ts`. The host hands layout the normalized empty options record. A navigation hook that uses `Object.keys(options).length` to distinguish default options from supplied options instead sees three keys and takes the configured path.
- evidence: read
- severity: low
- fix: src/focus/resolve.override.test.ts
- size: line
- cause: cast of raw config bypasses the layout option normalization
- confidence: sure

## Focus succession overlooks the tab that will inherit a selected split's slot
- where: src/focus/successor.ts:65 (isShownInAncestors)
- scenario: A root Stack contains an inactive tab followed by the active auto-unsplitting group. That group holds a focused editor and a visible focusable survivor. Unregister the editor. The projection substitutes the survivor into the outer order but keeps the old `activeId`, so the stack query falls back to the first tab and rejects the survivor. The actual unsplit transfers `activeId` to the survivor, which should have received focus.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/focus/successor.test.ts
- size: function
- cause: projected promotion replaces the slot without transferring its selection
- confidence: sure

## Closing a pane can hand focus to the group being removed by auto-unsplit
- where: src/focus/successor.ts:169 (chooseSuccessor)
- scenario: A visible focusable auto-unsplitting group contains the focused editor and a visible decoration with no focus capability. There is another focusable pane outside the group. Unregister the editor. The survivor cannot take focus, and the fallback chooses the parent group from the old layout. The unsplit immediately unregisters that group and triggers a second focus handoff. The first handoff should go directly to the surviving focusable pane.
- evidence: read
- severity: medium
- fix: src/focus/successor.test.ts
- size: function
- cause: successor eligibility still includes the replaced group
- confidence: sure

## Collapse policy reads the old placement for a survivor being promoted
- where: src/focus/strategy-visibility.ts:166 (shownChildren)
- scenario: A Strip's auto-unsplitting group has a custom placement flag `keepOpen: true`. It holds a focused editor and an empty focusable container. A collapse policy uses the documented `getNode(id)` to keep flagged empty containers open and collapse other empty containers to zero. Close the editor. The promoted container's layout item inherits the flag, but the collapse policy still reads its old unflagged placement. Succession skips the container even though the committed unsplit makes it reachable.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts, src/focus/successor.test.ts
- size: function
- cause: the replacement is applied to the layout item but omitted from the collapse query
- confidence: sure

## Hiding a pane loses its hidden slot during successor layout
- where: src/focus/strategy-visibility.ts:150 (shownChildren)
- scenario: A custom strategy with no `shownChildren` hook reserves a reveal row for each entry in `LayoutInput.hidden`. Its measured container has room for two rows. Hide the first of three panes while it holds focus. The real layout reserves a reveal row and can place only one remaining pane. For example, when the strategy fills the last remaining slot from the end of the list, only the third pane fits. The focus projection drops the newly hidden pane entirely and finds room for both visible panes, so it hands focus to the second pane, which the actual layout withholds.
- evidence: read
- severity: low
- fix: src/focus/successor.test.ts
- size: line
- cause: omission of the departing node conflates hiding with structural removal
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 9 -->
