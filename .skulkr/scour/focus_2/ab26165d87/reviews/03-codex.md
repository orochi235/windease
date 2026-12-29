## Move announcements omit peers revealed by a same-burst reorder
- where: src/focus/revealed.ts:73 (rearrangedIntoView)
- scenario: A measured strip with fill enabled and maxItems 2 draws A and B and reports C as unplaced. In one transaction, reorder C to the front and move the focused Editor from another container into slot 1. The resulting first two panes are C and Editor. With geometry still describing the last frame and no isCurrent answer, C is omitted from the move announcement, so Editor is position 1 of 1 instead of 2 of 2. The historical layout uses the final child order, so it sees C in both arrangements whenever it compares them and treats the old unplaced measurement as current.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: design
- cause: previous child order absent from move visibility projection
- confidence: sure

## A dock opened by showing its child is left out of move announcements
- where: src/focus/revealed.ts:128 (undrawnGeometry)
- scenario: A measured strip with fill enabled has a dock whose sole child is hidden. The collapse policy holds the dock at zero width, and the geometry source reports that drawn box as collapsed. In the same transaction, show the dock's child and move the focused Editor from another root into the strip beside the dock. The current layout now draws both Dock and Editor, but the announcement counts only Editor. The dock did not itself become visible or receive a move, so the stale collapsed box still rules it out.
- evidence: read
- severity: medium
- size: function
- cause: opening detection tracks arrivals but misses child lifecycle changes
- confidence: sure

## Destroying a nested host leaves its old size limits in the parent's cached layout
- where: src/focus/strategy-visibility.ts:162 (registerFocusStrategies)
- scenario: A mounted parent strip lays out a group whose sole ContainerHost resolves the group's strategy to a custom implementation with a 240 px minimum width. The parent registry resolves the same id to a strategy without that minimum. Destroy the group's host while leaving its node and the parent host mounted. A fresh projection uses the parent registry and drops the minimum, but the parent's cached layout keeps the old width until an unrelated invalidation. Removing the last host suppresses every ancestor notification, including those for size limits.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: last-host removal suppresses all nested invalidation
- confidence: sure

## An unattached host can erase the active headless renderer's measurements
- where: src/focus/strategy-visibility.ts:393 (dropNotedNaturalSizes)
- scenario: Lay out a shelf with runStrategyForContainer and a natural-size map for its content-sized panes. Construct a detached ContainerHost for the same shelf and seed it with setNaturalSize while preparing to attach. The detached host is absent from strategy lookup, but its measurement clears the headless note's entire natural-size map. A focus projection taken before attach now treats the shelf's measured-only panes as unplaced even though the active headless layout still draws them.
- evidence: read
- severity: medium
- fix: src/tear/hosts.ts, src/container-host/inputs.ts
- size: function
- cause: measurement invalidation ignores host attachment
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
