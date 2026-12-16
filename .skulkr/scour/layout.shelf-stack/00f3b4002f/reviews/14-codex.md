## A placement callback can interrupt hide-bury restoration after the pane is hidden
- where: src/layout/seam-bury.ts:265 (commitBury)
- scenario: Resize a strip with a controlled pane followed by an uncontrolled pane in the captured order. On bury release the controlled pane's onPlacementChange throws during restoration. The victim is already hidden and the later uncontrolled pane keeps its drag extent. Showing the victim again cannot recover the original row sizes.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: external notifications interleaved with restoration writes in a non-rolling-back transaction
- confidence: sure

## A reveal can show a pane that moved away during transaction.begin
- where: src/layout/seam-bury.ts:283 (commitReveal)
- scenario: A transaction.begin listener moves the hidden pane from the fold seam's strip into another container during seam-show. The preflight saw a hidden pane in the original strip, but the callback shows it in the new container. A listener that unregisters it instead can make showNode throw for the missing ID.
- evidence: read
- severity: low
- size: function
- cause: target identity, parent and lifecycle checked only before synchronous transaction observers
- confidence: sure

## A hide-bury can finish after its parent becomes arrangement-locked
- where: src/layout/seam-bury.ts:239 (commitBury)
- scenario: An armed strip seam passes the gesture's arrange check on release. A transaction.begin observer sets lock.arrange on the strip before seam-hide runs. The callback rechecks the pane's hide and resize locks and proceeds to hide it and restore sizes. The handle should lose permission when the parent locks before the first gesture mutation.
- evidence: read
- severity: low
- size: line
- cause: transaction callback omits the parent's arrange guard
- confidence: sure

## Headless frozen-band clipping removes handles in gaps between sticky cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: In a grid with four 100-pixel columns, three 100-pixel rows and a 200-pixel-wide scroller, mark the top-left and bottom-left cells sticky on x and leave the middle-left cell non-sticky. At scroll x=125, the non-sticky column seam around layout x=200 lies behind those sticky cells in the first and last rows. The README's frozenBands and clipUnderBand path clips the whole seam because the union covers all 300 pixels. React clips against the individual sticky rectangles and keeps the 100-pixel handle over the middle row.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: bounding rectangle loses gaps between sticky placements
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 6 -->
