## A bounded skyline can strand a content-height pane that fits at its preferred width
- where: src/layout/skyline.ts:139 (skylineStrategy.layout)
- scenario: Use a 200×60 skyline with `overflowMode: 'unplaced'`, a 100×60 tile, and a pane with preferred size 100×80 and `sizing.h: 'content'` whose content is 20px tall at either width. The preferred height initially withholds the pane. With no strategy width, the React offscreen probe measures it at the viewport width of 200px. Skyline then uses the measured 200×20 size, which also cannot fit anywhere in the bin. Measuring at the pane's requested 100px width would let it occupy the space beside the tile. The pocket return also omits this measurement information.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: function
- cause: missing strategy width for the offscreen probe
- confidence: sure

## The documented desktop shelf padding has no effect
- where: src/layout/shelf.ts:72 (shelfStrategy.configSpec)
- scenario: Supply `inner: { gap: 4, padding: 4 }` to a desktop using a shelf icon layer, as shown in README.md. Shelf consumes the gap but has no padding key or inset arithmetic. The first icon still starts at the shelf origin.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: documented configuration key has no reader
- confidence: sure

## Bury restoration can overwrite a replacement pane that reuses a captured ID
- where: src/layout/seam-bury.ts:214 (commitBury)
- scenario: A custom strip host follows the exported capture, resize and commit sequence. The drag also writes a third pane in the row to hold its rendered width. During the gesture the app removes that pane and registers a new pane under the same parent and ID with a different explicit size. The original seam and its victim remain. On release the capture and write set still name the third ID, so the replacement receives the removed pane's pre-drag size and share. The capture needs to identify the node instance whose sizes it records.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: capture and restoration identify panes by ID alone
- confidence: sure

## A destroy bury throws when the victim acquires a destroy lock before release
- where: src/layout/seam-bury.ts:201 (commitBury)
- scenario: A custom caller arms a destroy bury with `trackBury` while the victim is eligible. The host sets `lock.destroy` on the victim or one of its descendants before release. Calling `commitBury` with the armed ID throws `LockedError` from `unregisterNode`, although the helper documents returning false when refused. A direct caller checking its boolean result cannot handle the refusal through that contract.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: destroy path skips the commit-time eligibility check
- confidence: sure

## A frozen pane can push the entire usable seam segment out of view
- where: src/layout/sticky.ts:169 (clipUnderBands)
- scenario: In a scrollable grid with tracked columns, a 500px-tall vertical column seam passes under a cell frozen on x across y=350–380. Scroll horizontally until the cell covers the seam and vertically until y=350–500 is visible. The helper keeps the longer uncovered segment at y=0–350, leaving the seam inaccessible by pointer even though y=380–500 is both uncovered and in view.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: surviving segments are ranked without the visible viewport
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 5 -->
