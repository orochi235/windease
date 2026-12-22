## A rotated inline fragment accepts pointers outside its drawn rectangle
- where: src/view-dom.ts:394 (pointInElementBox)
- scenario: Observe a wrapping inline HTML element inside a 45-degree rotated ancestor and move the pointer into an empty corner of one fragment's screen bounding box. The absolute transform coefficients make the fragment size equations singular, so the hit test accepts the entire bounding box and the container host maps the pointer into the observed element even though it misses the fragment. The hit test should accept only the drawn fragment.
- evidence: read
- severity: low
- size: design
- cause: singular size recovery falls back to the bounding box
- confidence: sure

## Two sidebars each make up the full deficit when their shared center has a maximum
- where: src/workspace.ts:363 (workspaceSizing)
- scenario: In a fixed 800 px row with a flexible center capped at 400 px, measure widths of 200, 400, and 200. Declare seams that size the left and right roots, then set both saved widths to 100 before the next measure. The shared calculation preserves both 100 px requests, then each seam independently assumes the other will draw at 100 and raises its own sidebar to 300 px. The workspace returns 300 px for both sidebars, leaving 200 px for the center, although raising the sidebars to a combined 400 px is enough to respect the center cap.
- evidence: read
- severity: medium
- size: design
- cause: shared budget enforces the center floor but applies its ceiling independently at each seam
- confidence: sure

## Stacked sidebars are charged twice against the shared width of their neighbor
- where: src/workspace.ts:311 (workspaceSizing)
- scenario: A host puts two 100 px-wide roots in a left column, one above the other, beside a 300 px-wide root spanning both rows. It declares one horizontal seam per row and sizes each left root, using the widest sidebar to set the column width. With a 200 px minimum on the spanning root, setting both sidebar widths to 200 px fits exactly. The shared sizing calculation instead adds both widths into one budget, treating them as if they occupied consecutive horizontal space, and renders both sidebars at 150 px.
- evidence: read
- severity: medium
- size: design
- cause: grouping by flexible root and axis discards cross-axis separation
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 3 findings, files read: 5 -->
