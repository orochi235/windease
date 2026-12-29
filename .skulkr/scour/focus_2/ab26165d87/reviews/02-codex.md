## A headless redraw leaves the enclosing host's child size limits cached
- where: src/focus/strategy-visibility.ts:270 (noteHeadlessStrategy)
- scenario: A ContainerHost lays out a strip containing a headless nested container whose custom limits hook sets its minimum width from a content-sized pane measuring 100 px. Redraw the nested container with a 250 px natural measurement and no child filter. The new note feeds 250 px into a fresh layout projection, but the enclosing host receives no invalidation and continues returning the layout it computed with the 100 px limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: headless input changes only notify hosts about filter-driven occupancy
- confidence: sure

## Detaching the last nested host leaves the enclosing host's size limits stale
- where: src/focus/strategy-visibility.ts:165 (registerFocusStrategies)
- scenario: A mounted outer strip lays out a nested strip whose own host filters out a wide child. Destroy just the inner host and keep the nodes and outer host alive. The nested strip now resolves through the outer registry and admits the wide child, but the outer host still returns the cached placements from the smaller filtered limits. A fresh projection uses the newly admitted child's limits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last-host teardown suppresses all ancestor invalidation to avoid a collapse redraw loop
- confidence: sure

## Move announcements omit peers promoted into view by a sibling's removal
- where: src/focus/revealed.ts:85 (rearrangedIntoView)
- scenario: A headless strip with `maxItems: 3` draws A, B, C and leaves D unplaced. Bind an announcer with undated geometry reporting that frame. In one transaction remove A and B and move focused X into the strip between C and D. The layout now shows C, X, D, but D has no show, arrival, or arrangement change recorded. Its stale exclusion reduces the announcement to position 2 of 2 instead of 2 of 3.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: design
- cause: prior child order is missing from the stale-geometry projection
- confidence: sure

## A headless strategy stops governing navigation before its replacement is published
- where: src/focus/strategy-visibility.ts:280 (notedLayout)
- scenario: Draw a headless custom strategy that returns null from `navigate`, publish that frame, and call `setStrategy` on a store with delayed notification. Press an arrow before the replacement publishes. The published parent still names the custom strategy and both panes are still visible, but the note's truth-based installation check rejects it. Geometric fallback can then move focus to a neighboring pane despite the strategy in the displayed frame refusing the move.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: design
- cause: strategy notes are checked against the live installation even for published records
- confidence: sure

## Showing a resident child leaves stale collapse geometry in a move announcement
- where: src/focus/revealed.ts:131 (undrawnGeometry)
- scenario: A strip contains a group held collapsed by the empty-container policy because its only child is hidden. Undated geometry reports the group's collapsed box. In one transaction show the resident child and move focused X into the outer strip after the group. The group now takes a normal slot, but the currency check exempts a newly occupied container only for a move arrival. It lets the old collapsed box exclude the group from X's announced position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: newly shown children do not invalidate the parent's measured collapse
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 4 -->
