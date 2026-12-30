## Reorder announcements count a newly admitted zero-width pane
- where: src/focus/announced-order.ts:123 (reorderedPeers)
- scenario: In an unmeasured strip with `maxItems: 2` and order Editor, Notes, Preview, focus Editor and reorder Preview to the front. A geometry source without `isCurrent` reports a zero-width box for Preview in the new arrangement and ordinary boxes for Editor and Notes. The old layout leaves Preview out and the new layout provisionally admits it. The announcement says Editor is 2 of 2, although Preview has no usable area and Editor is 1 of 1. The newly admitted path checks explicit collapse but drops the extent check used for peers both orders show.
- evidence: read
- severity: medium
- size: function
- cause: newly admitted peers bypass measured extent
- confidence: sure

## Strategy navigation rejects a newly placed pane on stale negative geometry
- where: src/focus/navigable.ts:53 (hasReachableRect)
- scenario: A measured strip uses a custom `navigate` hook and initially has `maxItems: 2`. Increase its capacity and call resolveNavigation before replacing the geometry snapshot. The hook chooses the newly placed third pane, whose rect is still null and whose snapshot reports `isPlaced: false` and `isCurrent: false`. The resolver discards the strategy result even though the current layout says the pane is open. A dated exclusion should have the same treatment as a dated rectangle in withGeometry.
- evidence: read
- severity: medium
- size: line
- cause: old placement exclusion checked before layout currency
- confidence: sure

## A stale child rectangle can block directional navigation to its focusable parent
- where: src/focus/resolve.ts:54 (directional)
- scenario: Put a recursive focusable pane to the right of the current pane. Its own rectangle is current, but a host has just rearranged the recursive pane's contents, so its only focusable child's rectangle is dated stale while the new layout still shows the child. navigableLeaves keeps the child and suppresses its parent. Directional navigation then removes the stale child and returns null even though the parent has usable current geometry and would be the leaf fallback if the child were excluded during the walk.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: directional eligibility applied after selecting branch leaves
- confidence: sure

## A peer with unknown visibility makes the announcer count a known withheld tab
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: Bind the announcer without geometry and attach two unsized hosts to a destination. One uses a stack and admits Notes and Preview, with Notes selected. The other admits only Editor and uses a strategy with no `shownChildren` hook. When focused Editor moves in, the merged answers are open for Notes, unplaced for Preview, and unknown for Editor. `shownChildren` returns undefined because one answer is unknown, and visibleOrder counts all three panes. The move should count Editor and Notes while excluding Preview, which neither host shows.
- evidence: read
- severity: low
- size: function
- cause: an unknown answer discards the per-pane visibility table
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 4 findings, files read: 8 -->
