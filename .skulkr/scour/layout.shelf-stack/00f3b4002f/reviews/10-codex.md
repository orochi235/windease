## Bounded shelf rotation raises the current row even when an upright wrap fits
- where: src/layout/shelf.ts:81 (shelfStrategy.layout)
- scenario: Pack a 60×30 tile followed by a 55×35 tile into a 100×100 bin with rotation enabled and no gap. The second tile cannot fit upright beside the first. It can fit upright in a new row at y=30, but the bounded-only fallback turns it and raises the first row to 55 before checking the new row. The documented shelf rule wraps when neither orientation fits under the current row and upright placement requires a new row, with a raised turned placement as the only-fit fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded rotation fallback runs before the new-row fit check
- confidence: sure

## A seam hide can partially restore sizes before a new hide lock makes it throw
- where: src/layout/seam-bury.ts:222 (commitBury)
- scenario: Arm an overshoot hide after resizing two strip panes. A synchronous transaction.begin listener sets lock.hide on the victim when the seam-hide transaction opens. The victim was checked before the listener ran, so the transaction restores the captured sizes and then hideNode throws LockedError, leaving the victim visible with the restored sizes. The refusal should occur before restoring any sizes. Store structural observer tests already exercise lock changes from transaction.begin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hide and restoration preflight precedes synchronous transaction observers
- confidence: sure

## A placement observer can leave a seam hide half committed
- where: src/layout/seam-bury.ts:224 (commitBury)
- scenario: Hide a strip pane after both it and its neighbor were resized. A synchronous node.placementChanged observer reacts to the first restoration by setting lock.resize on the second pane, as placement observers already do in src/container-host.placement-control.test.ts. The second write throws LockedError after the first size changed and the victim never hides. The restorations and hide need a commit path that cannot fail midway when observers react to the first write.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/store/patches.ts
- size: design
- cause: restoration writes publish individually between permission checks and hide
- confidence: sure

## Split previews replace a custom strategy's null initial state with undefined
- where: src/layout/split-preview.ts:42 (splitPreviewPlacements)
- scenario: Register a custom strip strategy whose state starts at null and whose layout uses null to select the default split ratio. The normal ContainerHost compute path passes null through. Hovering a structural split passes undefined to the same layout, so it can choose a different ratio or throw while reading state even though the committed group renders. The split preview should pass the initializer's value through.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback discards an explicit strategy state
- confidence: sure

## The public frozen-band helpers clip seams through gaps between sticky cells
- where: src/layout/sticky.ts:53 (frozenBands)
- scenario: In a three-row grid with 40px rows, mark the first-column cells in rows one and three sticky on x, leaving the middle row ordinary. At scroll zero, the documented non-DOM combination of frozenBands and clipUnderBand treats the full 120px column as covered and collapses an x-resize seam in the middle row if it intersects that column. The React renderer checks individual rectangles and leaves the middle-row seam visible and usable.
- evidence: read
- severity: medium
- fix: src/index.ts, README.md
- size: design
- cause: a bounding rectangle loses gaps between sticky placements
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
