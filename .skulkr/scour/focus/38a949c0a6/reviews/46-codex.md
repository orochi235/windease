## One navigation search lays out the same container once per pane
- where: src/focus/navigable.ts:49 (isOpenPane)
- scenario: Put hundreds of visible cards in one measured grid or shelf and press F6 or an arrow. Each candidate from navigableLeaves reprojects all siblings and runs the same full layout again, even with stable measured rectangles. A linear layout takes quadratic total work for one keypress, and an expensive packing layout is repeated just as often.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: design
- cause: visibility projection recomputed per candidate
- confidence: sure

## Navigation can target a pane that a headless grid no longer places
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A non-DOM host calls runStrategyForContainer with a two-column grid, then reduces it to one column with maxRows 1. While its geometry still has both rectangles, F6 can select the second pane. The known grid can report its capacity, but this path only checks an attached host or a stack and accepts the old rect before reaching the fallback projection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: known visibility query skipped for measured non-stack panes
- confidence: sure

## Navigation projects the host's active drag when geometry explicitly reports none
- where: src/focus/strategy-visibility.ts:223 (shownChildren)
- scenario: Supply resting rectangles and an activeDrag callback returning null while an attached strip host is still holding a drag that opens a wide empty drawer. The visibility projection reuses the host drag and can give all the available width to the drawer, withholding a measured sibling that has ample width in the resting layout. The strategy navigation input and the collapse check use the resting state.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts
- size: function
- cause: null drag override lost when building projection
- confidence: likely

## Moving several panes together understates the focused pane's destination position
- where: src/focus/announcer.ts:119 (bindAnnouncer)
- scenario: A host moves Editor and Preview in that order into a strip containing Notes using store.moveNodes. Editor holds focus, and geometry has a rect for Notes but has yet to publish either arrival's destination rect. The deferred handler makes a geometry exception for Editor only, so it says "position 2 of 2" even though the destination projects Notes, Editor, and Preview and should say "position 2 of 3".
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry exceptions track only the focused arrival
- confidence: sure

## Headless succession ignores unplaced panes from layouts that need a viewport
- where: src/focus/strategy-visibility.ts:217 (shownChildren)
- scenario: A headless host uses runStrategyForContainer to render a bounded shelf. Three fixed-size items fit one per row and the viewport fits only one row. The first item is focused, the second is taller than the viewport, and the third fits once the first closes. Succession selects the second because the headless registration retained only the strategy, and the shelf has no shownChildren hook. The shelf still cannot place the selected item after the close.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: last headless layout inputs discarded
- confidence: sure

## Reorder announcements use the new placement when filtering the old layout
- where: src/focus/strategy-visibility.ts:261 (shownChildren)
- scenario: A host's includeChild displays only panes without an explicit cell. The order is Editor, Spare, Notes, and Spare has a cell, so the focused Editor is first of two. Reordering Spare behind Notes clears its cell and makes Editor first of three. The old projection calls includeChild on Spare's current record before restoring its old placement, counts Spare in both layouts, and suppresses the changed count.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child filter runs before projected placement is applied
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

<!-- done: 6 findings, files read: 9 -->
