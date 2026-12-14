## A hide-bury can restore some pane sizes and then throw

- where: src/layout/seam-bury.ts:184 (commitBury)
- scenario: A strip hide gesture resizes A and B. While the gesture remains active, the host sets B's resize lock. Committing the hide restores A first and then patchPlacement throws on B, leaving a partial restore without hiding the victim. Validate the restoration and hide before writing any sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restoration writes precede validation
- confidence: sure

## Bounded shelf packing skips an item that fits turned in the current row

- where: src/layout/shelf.ts:77 (shelfStrategy.layout)
- scenario: In a 100×50 bin with `rotate: true` and `overflowMode: 'unplaced'`, pack 60×20 then 45×30. The second item fits turned at (60, 0) as 30×45. It would raise the row, so the code discards that orientation and opens a prospective row at y=20, where neither orientation fits. The item is returned unplaced despite fitting within the current row and bin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current-row fallback only considers upright orientation
- confidence: sure

## Hide-bury can overwrite a size written independently of the gesture

- where: src/layout/seam-bury.ts:194 (commitBury)
- scenario: Start dragging the A–B seam in a three-pane strip whose resize affects only A and B. While it is held, the host changes C's size from 100px to 160px, or moves C to another parent and sets its size there. Releasing an armed hide rewrites C to 100px because it was in the captured row and differs from the snapshot. C's independent update should survive.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/container-host.ts
- size: design
- cause: snapshot differences are treated as gesture-owned changes
- confidence: sure

## Split previews discard the sizing hints the committed split uses

- where: src/layout/split-preview.ts:26 (splitPreviewPlacements)
- scenario: Drag a pane with a 180px minimum width onto the start edge of a 300px-wide slot for a horizontal split, with an unconstrained target and no gap. The preview draws two 150px panes. The committed strip keeps the source's minimum and gives it at least 180px. The guide promises that the geometry shown on hover is the geometry the split will use.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: preview layout items contain IDs only
- confidence: sure

## Stacked tabs extend outside the tab band when the container shrinks

- where: src/layout/stack.ts:86 (stackBands)
- scenario: Set tabs to stacked, side to bottom, and tabSize to 24px for three children in a 50px-tall container. The band is clamped to 50px, but the last bar begins at y=48 and extends to y=72. A renderer following the channels draws it outside the reserved band or clips nearly all of its hit area. The returned bar geometry should fit the reported band.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar offsets and thickness ignore the clamped band extent
- confidence: sure

## A seam is clipped through empty space between sticky cells

- where: src/layout/sticky.ts:38 (frozenBands)
- scenario: Use four 100px columns and four 50px rows in a resizable grid. Make only the top-left and bottom-right cells sticky on x. At zero scroll the middle column seam at x≈200 lies between them, but their bounding rectangle spans the entire grid on both axes. clipUnderBand reduces that seam's height to zero, even though neither sticky cell covers it.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: design
- cause: a bounding rectangle is used as actual occlusion geometry
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 6 findings, files read: 6 -->
