## Shelf underreports overflow when padding exceeds a narrow viewport
- where: src/layout/shelf.ts:88 (shelfStrategy.layout)
- scenario: A scrolling shelf with 24 px padding is resized to 16 px tall by an outer seam. A 40 px tall item is still placed at y=24 and ends at y=64, but the returned vertical overflow is only 40 px because the inner height was clamped to zero. The item alone extends 48 px beyond the viewport, even before accounting for trailing padding.
- evidence: read
- severity: medium
- size: function
- cause: inner overflow returned after translating placements
- confidence: sure

## Width-sorted shelf packing can cause flowed pagination to split a fitting page
- where: src/layout/shelf.ts:100 (shelfStrategy.layout)
- scenario: Wrap a shelf configured with sort 'width' and overflowMode 'unplaced' in a flowed pager with a 100×100 body. Give it items of sizes 55×10, 40×70, 40×70, 10×10, and 45×10 in that order. The first two fit, but the first four leave the second 40×70 item unplaced because the first tall item shares the 55×10 item's row. The pager probes four, rejects it, and settles on two. With all five the 45×10 item sorts into the first row beside the 55×10 item, and both tall items fit in the second row. All five can fit on one page. The sorted shelf violates the documented prefix assumption the flowed pager uses.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: design
- cause: sorted packing changes earlier rows when the prefix grows
- confidence: sure

## Stack limits drop the tab band when no tab sets a floor on that axis
- where: src/layout/stack.ts:182 (stackStrategy.limits)
- scenario: A stack with a 32 px top tab band and tabs without height hints sits in a vertical strip. Its reported minimum has no height, so the outer strip can resize it below 32 px and shrink the tab band itself. The derived stack minimum is the largest tab floor plus the tab band, so a zero tab floor still leaves a 32 px minimum.
- evidence: read
- severity: medium
- size: line
- cause: checks the child floor before adding the tab band
- confidence: sure

## Stack layout and stack limits disagree over a collapsed tab's floor
- where: src/layout/stack.ts:180 (stackStrategy.limits)
- scenario: A stack holds an empty nested container whose own minSize.h is 80, with a collapse policy returning a 24 px extent for it. The stack layout ignores collapse and places this tab in the regular body, but the limits hook drops its 80 px floor entirely. An outer vertical strip can shrink the body below the tab's minimum. Even a strategy that honored the collapse extent would reserve 24 px rather than zero.
- evidence: read
- severity: medium
- size: line
- cause: collapsed tabs are omitted only in the limits calculation
- confidence: sure

## Canceling a custom seam can erase an unrelated size update
- where: src/layout/seam-bury.ts:254 (restoreSeam)
- scenario: Use the custom seam pattern in CustomSeam.stories.tsx, which captures the whole strip on pointer down and calls restoreSeam on cancellation. While dragging the seam between A and B, a host calls patchPlacement to resize a third pane C on the far side of the row. Escape restores C's size from the press snapshot even if the gesture never wrote C. The built-in handle uses its drag log and leaves writes it did not make alone, which the README says the custom cancellation path also does.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx, README.md
- size: design
- cause: cancellation restores a row snapshot without tracking gesture writes
- confidence: sure

## A newly locked, untouched workspace root can block custom seam cancellation
- where: src/layout/seam-bury.ts:261 (restoreSeam)
- scenario: In a workspace with a fixed sidebar and a flexible main root, a custom horizontal seam captures both roots and drags the sidebar wider. During the drag the host locks main against resizing. Main's hints.size is unchanged, so restoring the gesture needs to write only the sidebar. restoreSeam nevertheless returns false and leaves the sidebar widened, because it checks the main root's changed lock even when it queued no restoration for that root.
- evidence: read
- severity: low
- size: line
- cause: root lock check also runs on unchanged roots
- confidence: sure

## Files read
src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 6 findings, files read: 5 -->
