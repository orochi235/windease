## Move announcements omit a peer shown later in the same transaction
- where: src/focus/announcer.ts:141 (bindAnnouncer)
- scenario: Move the focused Editor into a destination with one measured pane and one hidden pane, then show the hidden pane before the transaction ends. The deferred announcement sees all three in the final layout projection, but gives Editor a position out of two if the newly shown pane is still waiting for its first rectangle. Doing the show before the move in the same transaction counts all three.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: newly shown peers snapshotted at the move event
- confidence: sure

## Closing a split pane can hand focus to a sibling its promoted survivor displaces
- where: src/focus/successor.ts:63 (isShownInAncestors)
- scenario: Put an auto-unsplitting group and Notes in a 150px strip with overflowMode 'unplaced'. The group and Notes each need 60px. Close the focused pane in the group and leave a nonfocusable survivor with a 120px minimum width. Unsplit lifts the survivor into the first slot and Notes no longer fits. Succession can still focus Notes because checking Notes projects the old 60px group, while checking the promoted survivor projects its 120px replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: promotion applied only when checking the survivor's own branch
- confidence: sure

## A cached placement flag lets navigation select an inactive stack tab
- where: src/focus/navigable.ts:37 (isOpenPane)
- scenario: Switch a stack from tab A to tab B, then resolve F6 or an arrow before the host replaces its geometry snapshot. A still has its old positive-size rectangle. The stack visibility check rejects that rectangle if the host implements only rectOf, but skips the check if the host also reports isPlaced(A) as true from the same snapshot. Navigation can return hidden tab A and the React focus binding then has no visible wrapper to focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached placement flag bypasses the current stack selection
- confidence: sure

## Reorder announcements evaluate the old order with the new collapse policy inputs
- where: src/focus/strategy-visibility.ts:177 (shownChildren)
- scenario: In a headless strip with Rail, Editor and Notes, use a collapse policy that holds the empty Rail at zero only when it is the last child, using getNode(parentId).container.childOrder. Focus Editor and move Rail to the end. Editor goes from position 2 of 3 to position 1 of 2. The old-order projection also sees Rail at the end through the collapse policy, excludes it from both lists, and suppresses the position announcement.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: the collapse policy reads live records during historical layout projection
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

<!-- done: 4 findings, files read: 9 -->
