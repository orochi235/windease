## Switching from fill snap to corner snap leaves the old fill active
- where: src/layout/floating.ts:323 (compose)
- scenario: Fill a tiled pane by dragging a floating panel over it, then set snap to 'corner' with snapToPanes still enabled → the panel still fills the pane because rectOf sees the saved fill target. It should return to its free rect at its own size when fill snapping is disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill state is resolved without checking the active snap mode
- confidence: sure

## Floating panels can be drawn underneath their tiled panes
- where: src/layout/floating.ts:336 (compose)
- scenario: Wrap desktopStrategy with floatingStrategy, put two overlapping desktop panes under a normal floating panel, and place the floater over the second pane → the pane's z of 2 covers the floater's z of 1. The float layer should be above the inner layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: float stacking starts at a fixed z regardless of the inner result
- confidence: sure

## The largest-pocket search repeatedly scans the same free runs
- where: src/layout/empty-rect.ts:95 (largestEmptyRect)
- scenario: Pack many varied-size items with pocket enabled in a viewport that leaves a wide empty region and many distinct track edges → each column of a free run walks across the run again, and the occupancy pass separately scans wide blocks across rows. The advertised quadratic search can do cubic work and block layout as the collection grows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-column outward scans and repeated obstacle coverage checks
- confidence: sure

## Compact grids can leave a maxItems slot vacant while a later cell fits
- where: src/layout/grid-cells.ts:124 (compactCells)
- scenario: Set rows to 1, maxItems to 2, and compact to 'up', leaving cols automatic. Give the first two children cell (0,0) with a one-cell span and the third child cell (1,0) → one child lands, the second collides and cannot fall, and the third is never considered despite a free cell and an unused slot. The cap should count successful reservations as it does without compaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caps candidates before sorting and reserving
- confidence: sure

## Removing a floating panel leaves its saved position behind
- where: src/layout/floating.ts:455 (floatingStrategy release)
- scenario: Open a floating tool panel, drag it, and close it by unmounting it, or move it imperatively to another parent. The floating parent's at entry survives because cleanup only runs through the float release hook used for docking. Repeatedly opening panels with fresh IDs accumulates stale entries in live and serialized state.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-types.ts
- size: design
- cause: floating-state cleanup is tied to docking instead of membership removal
- confidence: sure

## Fill snapping picks a pane hidden underneath another pane
- where: src/layout/floating.ts:189 (paneAt)
- scenario: Wrap desktopStrategy and drag a floater across an overlap where an earlier large desktop pane is covered by a later, higher-z smaller pane. The first matching map entry wins, so the floater fills the large pane beneath the one the pointer is visibly over.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pane hit test ignores stacking order
- confidence: sure

## Floating drops pointer input before laying out the wrapped strategy
- where: src/layout/floating.ts:311 (compose)
- scenario: Wrap warp(gridStrategy, [swell(...)]) in floatingStrategy and move the pointer over its tiled items. ContainerHost supplies the layout pointer, but the tiled geometry stays at its unswelled size because compose discards that input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the inner layout input omits pointer
- confidence: sure

## A rejected wrapped grid preview can displace an existing pane
- where: src/layout/forward.ts:255 (forwardPreview)
- scenario: Wrap a one-slot grid in floatingStrategy, then request a front-insertion preview for an external item while the lone slot is occupied. The inner grid rejects the drop and lays out its input as the current grid, but that input already has the ghost first, so the ghost takes the slot and the existing pane disappears in the rejection preview. The bare grid's rejected preview keeps the existing pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: already-spliced items are passed to a hook that needs an unmodified rejection baseline
- confidence: sure

## A cell-move preview gives an existing child a different collision priority from the drop
- where: src/layout/grid-drop.ts:18 (projectGridDrop)
- scenario: In an uncapped three-column grid, let A precede B, with A spanning two columns on row 1 and B at column 1 on row 0. Drag A to the empty anchor at column 0 on row 0. The preview appends A behind B, so B reserves first and A is withheld. The same-parent cell drop keeps childOrder, so A reserves first and B is withheld.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts, src/layout/forward.ts
- size: function
- cause: cell projection always moves the ghost to the end
- confidence: sure

## A grid resize can evict a visible sibling while keeping the same placement count
- where: src/layout/grid-reach.ts:140 (spanReacher)
- scenario: In a resizable 3-by-1 grid, place flowing A (one cell), B (two cells), C (one cell) in that order. A and B fit, with C withheld. Growing A to two cells evicts B and admits C. The reach code treats the equal count as success even though its resize contract preserves placed siblings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reach compares placement counts instead of sibling identities
- confidence: sure

## A grid resize can report a span that cannot place the resized pane
- where: src/layout/grid-reach.ts:225 (spanReacher)
- scenario: In a resizable 3-by-1 grid, fix a sibling at column 1 and follow it with three one-cell flowing panes A, B and C. A and B take the outer cells, and C is withheld. A span of 2 or 3 cannot fit anywhere, yet the reach check can return 3 because B and C can fill the outer cells without A. Resizing A to that offered value makes it disappear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed placement of the resized item is treated as an acceptable probe
- confidence: sure

## A grid resize can advertise a maximum smaller than the current row span
- where: src/layout/grid-reach.ts:52 (spanReacher)
- scenario: Use a resizable two-column grid without a row cap, with one flowing pane that sets span.rows to 4. The pane renders four rows tall, but its grip reports current value 4 and maximum 1. A one-step shrink clamps directly to 1 instead of reducing the span to 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded row reach uses only the item count
- confidence: sure

## A capped grid resize loses the celled item's original reservation priority
- where: src/layout/grid-reach.ts:114 (spanReacher)
- scenario: Use a resizable grid with cols 3 and maxItems 2, with A, B and C explicitly at columns 0, 2 and 1 of row 0 in that child order. A and B are visible. When probing A, the scratch pass reserves B and C first, reaches the cap, and reports all three columns as reachable. The real grid reserves A first, so expanding it to three columns leaves B with no placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebuild reserves later celled items ahead of the resized item
- confidence: sure

## Nesting floating strategies makes the inner drag handle ineffective
- where: src/layout/floating.ts:382 (floatingStrategy.reduce)
- scenario: Use floatingStrategy(floatingStrategy()) with an unmarked child that has a preferred size. The inner strategy correctly places the child and emits its drag band. The outer reducer claims the same prefix and writes the child's drag position into its own at map, which its layout never consults for that child. Dragging the band leaves the panel where it was.
- evidence: read
- severity: low
- fix: src/layout/forward.ts
- size: function
- cause: affordance ownership uses a shared prefix without checking the owning layer
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 14 findings, files read: 6 -->
