## A legacy seam writer can restore a size to a replacement pane
- where: src/layout/seam-bury.ts:257 (commitBury)
- scenario: Supply the public hide helper with a custom writer and two captured siblings to restore. While handling the first restoration, the writer unregisters the second sibling and registers a new pane with the same ID in the same parent. The second restoration passes the parent check and writes the old pane's size to the replacement. The replacement should retain its own placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred restoration checks the parent but omits the captured lifecycle identity
- confidence: sure

## Sticky seam clipping can discard every visible segment of a resize handle
- where: src/layout/sticky.ts:154 (clipUnderBands)
- scenario: In a vertically scrolled grid, a column seam spans y=0–1000 and the viewport shows y=900–1000. A frozen column cell covers the seam at y=900–920. Clipping keeps y=0–900 because it is longer, leaving no visible pointer target even though y=920–1000 is clear. The longest available segment in view should survive.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: segment lengths are compared in the full content extent
- confidence: sure

## Skyline measures a withheld height-sized pane at the container width
- where: src/layout/skyline.ts:139 (skylineStrategy.layout)
- scenario: Mount a height-measured card with preferred size 100×100 in a bounded 200×70 skyline container. Its text fits in 60px of height when wrapped at 100px. The preferred rectangle is initially withheld. With no wrapping-width hint and no previous placement, the React offscreen probe uses 200px, and skyline then packs the measured 200px-wide rectangle. The probe should use the card's 100px width so that remeasurement can place it at that width and leave room beside it.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts, src/layout/pack.ts
- size: function
- cause: withheld packing results omit the wrapping-width hint
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 3 findings, files read: 5 -->
