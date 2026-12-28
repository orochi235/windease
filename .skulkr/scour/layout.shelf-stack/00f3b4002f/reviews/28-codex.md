## Locking an untouched workspace root blocks custom seam cancellation
- where: src/layout/seam-bury.ts:259 (restoreSeam)
- scenario: A custom workspace seam host captures the seam, resizes its root, and then sets a resize lock on a captured sibling whose hints.size did not change. On cancel restoreSeam returns false and leaves the resized root at its dragged size. The sibling needs no write, so its lock should not block restoration of the changed root.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: line
- cause: root lock check runs without a size change
- confidence: sure

## A controlled cancel can restore a pane that another placement owner just moved
- where: src/layout/seam-bury.ts:268 (restoreSeam)
- scenario: A custom seam host captures a strip, resizes A and B, and calls restoreSeam with a synchronous placement writer. A's placement owner moves B to another strip during A's restoration. A writer that calls store.patchPlacement then restores B's old size in its new strip. restoreSeam promises to leave a moved pane alone. Placement owners may mutate the store inside the transaction, so the preflight check does not cover this sequence.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: pane identity and membership checked before invoking writers
- confidence: sure

## Shelf overflow uses the wrong origin when padding consumes the viewport
- where: src/layout/shelf.ts:88 (shelfStrategy.layout)
- scenario: A shelf with a 30px-wide viewport and 20px padding packs a 40px-wide card in scroll mode. Its inner width clamps to 0, it reports 40px of overflow, and the React host grows the box to 70px. The card ends at x=60 after the placement is translated, and preserving 20px of trailing padding requires an 80px box. The overflow returned by the inner pass is no longer the overflow of the padded result once the inner size clamps.
- evidence: read
- severity: low
- fix: src/layout/shelf.ts
- size: function
- cause: inner overflow reused after a clamped inset
- confidence: sure

## A stack loses its tab-band minimum when no child declares a floor on that axis
- where: src/layout/stack.ts:182 (stackStrategy.limits)
- scenario: A stack in a vertical split has three 24px stacked title bars and tabs with no minSize.h. Dragging the outer seam can shrink the stack below 72px, squeezing its title bars and consuming the full body. The stack derives no height floor because each tab's content floor is zero. The derived-limits contract calls for the largest tab floor plus the tab band, which here is 72px.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: line
- cause: tab band gated on a positive content floor
- confidence: sure

## An empty container tab loses its minimum even though stack still draws it full-size
- where: src/layout/stack.ts:180 (stackStrategy.limits)
- scenario: A store uses a collapse policy returning { extent: 20 } for empty containers. An empty panel with a container and minSize.h of 120 remains the active tab in a stack. Stack layout ignores the collapse request and draws its ordinary body, as the LayoutItem contract allows. The limits query drops that tab's 120px minimum anyway, so the enclosing seam can shrink the drawn tab below its floor.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: line
- cause: limits honor collapse while layout ignores it
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 5 -->
