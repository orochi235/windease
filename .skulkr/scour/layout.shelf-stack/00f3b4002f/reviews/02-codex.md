## A bounded shelf rejects an item that fits rotated in the current row
- where: src/layout/shelf.ts:77 (shelfStrategy.layout)
- scenario: In a 100×60 bin with rotation enabled and no gap, pack a 60×40 item followed by a 60×30 item. The second fits at (60, 0) as 30×60. The current-row selection discards that orientation because it raises the 40px row and the item cannot fit below the first row, so it goes to unplaced despite fitting within both edges.
- evidence: read
- severity: medium
- fix: src/layout/shelf.ts
- size: function
- cause: no fallback for a rotated fit that raises the current row
- confidence: sure

## Split preview ignores the panes' minimum sizes
- where: src/layout/split-preview.ts:26 (splitPreviewPlacements)
- scenario: Drag a pane with a 200px minimum width onto the left edge of another pane in a 300px slot, using the default strip split. The preview gives both panes 150px because it passes only their IDs. The committed strip sees the preserved minimum and gives the dragged pane at least 200px, so the seam moves at drop.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: synthetic preview items omit the layout inputs preserved by splitInto
- confidence: sure

## A split preview can leave the target at full size underneath the source
- where: src/layout/split-preview.ts:37 (splitPreviewPlacements)
- scenario: Preview a start-edge split whose new strip config sets maxItems to 1. The strip places only the dragged pane. The helper returns that one placement as a successful preview, so ContainerHost overlays it on the unchanged target slot. The committed group withholds the target instead.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: function
- cause: partial split result omits the IDs the inner layout withheld
- confidence: sure

## Stacked tab bars extend outside their reserved band
- where: src/layout/stack.ts:86 (stackBands)
- scenario: Resize a bottom-tab stack with four 30px title bars to 80px tall. The band clamps to 80px, but the third bar covers y=60 through y=90 and the fourth starts at y=90. The reported bar rects should stay inside the band so a host using them in a clipped container can draw the tabs within that band.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: band thickness is clamped independently of bar positions and sizes
- confidence: sure

## Sparse frozen cells make exposed sections of a grid seam disappear
- where: src/layout/sticky.ts:38 (frozenBands)
- scenario: Freeze only the first and fifth cells in a column of five 50px rows. Scroll horizontally until a nonsticky column seam sits at the x position of the frozen cells. The bounding rectangle spans all five rows and clipUnderBand removes the seam from the three middle rows even though those rows contain no frozen cells.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: design
- cause: a bounding rectangle fills gaps between frozen cells
- confidence: sure

## A seam hide undoes independent size changes to untouched siblings
- where: src/layout/seam-bury.ts:195 (commitBury)
- scenario: In a fixed-pixel strip, drag the seam between A and B to arm a hide, while a host update changes the width of sibling C. With sufficient room the neighbor drag never writes C. On release commitBury sees that C differs from the row-wide capture and restores C's old width along with the sizes the drag changed.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: every changed capture entry is treated as a write from the seam gesture
- confidence: sure

## A rejected hide can leave the seam's sizes restored anyway
- where: src/layout/seam-bury.ts:184 (commitBury)
- scenario: A custom seam arms a hide, then the host sets the victim's hide lock before release. Calling the exported commitBury with the capture restores the affected sizes first and then throws LockedError from hideNode. The rejected action should leave the sizes where the gesture put them.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: the hide preconditions are checked after mutating sizes in a non-rollback transaction
- confidence: sure

## Split preview drops the target slot's stacking order
- where: src/layout/split-preview.ts:35 (splitPreviewPlacements)
- scenario: Enable a split drop over the overlapping windows in a desktop container. Aim at an exposed edge of a window that layers above another window. Both preview panes get z=0 so the overlapping sibling can cover them during hover. The committed group occupies the target's upper slot.
- evidence: read
- severity: medium
- fix: src/layout/split-preview.ts
- size: line
- cause: translation into the parent coordinate space resets z
- confidence: sure

## An armed seam remains armed after both ends become pinned
- where: src/layout/seam-bury.ts:85 (trackBury)
- scenario: Push against one strip pane's floor until the seam arms, then shrink the viewport until both panes sit at their floors. Continue pushing in the same direction with both bounds pinned. trackBury preserves the old overshoot above threshold and still offers the victim, so release can destroy it even though both ends now report a container too small for the floors.
- evidence: read
- severity: low
- fix: src/layout/seam-bury.ts
- size: line
- cause: the dual-clamp rule stops accumulation but never clears an existing arm
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 9 findings, files read: 6 -->
