## A transaction-begin listener can invalidate the reveal target
- where: src/layout/seam-bury.ts:281 (commitReveal)
- scenario: A host handles `transaction.begin` for `seam-show` and removes the hidden pane as part of reconciling its layout. The transaction then calls `showNode` on the removed ID and throws. If the listener registers a new hidden node with the same ID, the stale handle shows the replacement. The reveal should only apply to the original hidden pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle check precedes synchronous transaction-begin listeners
- confidence: sure

## Hide restoration can resize a replacement pane with the same ID
- where: src/layout/seam-bury.ts:246 (commitBury)
- scenario: Resize panes A and B, then release an overshoot to hide A. A host handling `transaction.begin` for `seam-hide` unregisters B and mounts a new B in the same parent with its own fixed size. The restore patch was prepared for the old B, but the identity map now records the new B. Hiding A overwrites the replacement's size with the old pane's pre-gesture size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restoration identities captured after transaction-begin listeners
- confidence: sure

## Rejected wide skyline items repeatedly rescan the same outline
- where: src/layout/skyline.ts:63 (lowestSpot)
- scenario: Pack a bounded 1,000px-square atlas with 1,000 one-pixel-wide sprites of heights 1,000 through 1 in descending order, then try 1,000 sprites sized 500×1,000. The first pass leaves 1,000 distinct positive-height segments. Every later sprite has no possible fit, yet each tries about 500 starts and scans about 500 segments per start, for roughly 250 million segment visits on every layout. A bounded scan can discard candidates above the available ceiling immediately, and the window maxima can be computed without rescanning the same spans.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: quadratic range scans per candidate item on an unchanged skyline
- confidence: sure

## Shelf visibility reports sprites smaller than the focusable extent
- where: src/layout/shelf.ts:57 (shelfStrategy.shownChildren)
- scenario: An image gallery lays out at half-pixel CSS sizes, including a 0.5px-wide thumbnail. Given the viewport, the shelf visibility hook returns its ID because it was packed. The focus layout projection excludes the same placement because its width is below the one-pixel navigation minimum.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visibility checks placement membership without its extent
- confidence: sure

## Stack visibility reports the selected pane when the tabs consume its entire body
- where: src/layout/stack.ts:127 (stackStrategy.shownChildren)
- scenario: A host asks which pane can receive focus in a 240×60 stack with three stacked 24px bars. Layout clamps the band to 60px and gives the selected pane a zero-height body. The visibility hook still returns that pane, although the layout-based focus projection excludes it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visibility ignores the supplied viewport and body geometry
- confidence: sure

## Split preview retains floating placement that the drop clears
- where: src/layout/split-preview.ts:27 (splitPreviewPlacements)
- scenario: Drop onto a floating pane to split it, with a placement-sensitive strip implementation registered for new split groups, such as a strip wrapped in `floatingStrategy`. Preview strips the old size, share, cell and pin but hands the new group's strategy the target's old `floating: true`. It previews that child in the floating layer. The committed wrap transfers the float slot to the parent group and clears the child's float keys, making the child tile in the new group.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/tear.ts
- size: function
- cause: prospective child placement omits the docking cleanup
- confidence: sure

## A combined frozen band clips through gaps between sticky panes
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: A custom sticky grid has two x-sticky cells at x=0..40, one at y=0..20 and one at y=80..100. A headless host feeds `frozenBands` to `clipUnderBand` for a column seam at x=20 and y=30..70. The bounding box covers the gap, so clipping removes the entire seam even though neither sticky pane covers it. The React binding uses the individual cells and leaves the seam intact.
- evidence: read
- severity: low
- fix: src/index.ts
- size: design
- cause: bounding box loses gaps required for clipping
- confidence: sure

## A throwing placement controller interrupts hide restoration for other panes
- where: src/layout/seam-bury.ts:266 (commitBury)
- scenario: A hide gesture resized a controlled pane followed by an uncontrolled sibling. The controlled pane's `onPlacementChange` validates its proposed placement and throws on a restore it cannot accept. The victim is already hidden and the loop never restores the uncontrolled sibling. Showing the victim later leaves that sibling at its final drag size. The store-owned restoration should complete before a placement owner can interrupt it.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: host notification interleaved with store mutations in a non-rollback transaction
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 8 findings, files read: 6 -->
