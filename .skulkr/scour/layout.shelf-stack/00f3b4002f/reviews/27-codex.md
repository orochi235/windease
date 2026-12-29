## Shelf reports the wrong overflow when padding consumes the viewport
- where: src/layout/shelf.ts:87 (shelfStrategy.layout)
- scenario: A 50 px wide scroll shelf has 30 px of padding and a 100 px wide card. The inner pass clamps the available width to zero and returns 100 px of horizontal overflow. The outer pass moves the card to x=30 and returns that same overflow. The card ends at x=130, which is 80 px past the viewport, and even counting the trailing 30 px of padding would give 110 px. A narrow nested shelf can hit this when its parent is resized without changing its padding.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: inner overflow reused after clamping the available extent and translating placements
- confidence: sure

## An untouched workspace root can block canceling a resize
- where: src/layout/seam-bury.ts:261 (restoreSeam)
- scenario: A host uses the documented captureSeam/restoreSeam cancel path with a workspace seam. During the gesture one captured root changes size, while another captured root keeps the same size and acquires a resize lock. On cancel, restoreSeam returns false and leaves the resized root at its dragged size. The lock on the untouched root should permit cancellation because restoring the capture requires no write to that root. The corresponding placement path skips unchanged children before checking locks.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unchanged root reaches the lock check
- confidence: sure

## Canceling a custom seam can overwrite an unrelated cross-axis resize
- where: src/layout/seam-bury.ts:249 (restoreSeam)
- scenario: A host captures a horizontal workspace seam with a root sized {w: 200, h: 150}. During the drag the width changes to 240, and an independent vertical seam or host resize changes the height to 180. Escape through the documented restoreSeam path puts back {w: 200, h: 150}, discarding the independent height change. The canceled horizontal gesture should put back the width and preserve h: 180. The same whole-value write occurs for a child's placement.size or placement.share.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cancel restores whole records without the captured seam axis
- confidence: sure

## A frozen pane hides a seam as soon as it overlaps one edge
- where: src/layout/sticky.ts:157 (clipUnderBands)
- scenario: In a scrolling horizontal strip, a 4 px wide non-sticky resize seam occupies x=198 through x=202. A full-height frozen pane ends at x=199 after scrolling. The 3 px to the right of the pane are still exposed, but the overlap test treats the pane as covering the full seam width and the helper returns a zero-height handle. The exposed part should remain available for pointer resizing until the pane actually covers it.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: cross-axis intersection treated as full-width occlusion
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 4 findings, files read: 5 -->
