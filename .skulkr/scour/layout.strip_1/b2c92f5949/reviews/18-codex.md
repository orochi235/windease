## A left drag stops at the full-row boundary of an end-aligned overlap strip
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: Use a 220px strip with two fixed 100px panes, justify 'end', and overflowMode 'overlap'. A single 40px left drag grows the following pane to 120px and stops after moving the seam 20px. Release there and drag another 20px and the seam moves again, ending with widths 80px and 140px. The same pointer travel should cross the full-row boundary in one event.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: overlap strips bypass the path that joins slack consumption and width exchange
- confidence: sure

## A stepped overlap drag changes pane width at a stationary endpoint
- where: src/layout/strip/drag/travel.ts:133 (overlapResizeTarget)
- scenario: Use a 200px overlap strip with fixed widths 100px, 155px, and 20px and step 10. The middle pane's seam already sits at x=200 and has atMax set. ArrowRight still stores 160px for the middle pane while the seam stays at x=200. At this stop the pane should keep its width. Both candidate extents 150px and 160px give x=200, and the tie chooses 160px even though keeping 155px gives the same position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a snapped extent wins a tie against the current extent on a flat seam path
- confidence: sure

## A zero preferred width masks the measured box of a turned pane
- where: src/layout/strip/extent.ts:34 (drawnBox)
- scenario: In a vertical strip use a pane with sizing.h 'content', preferredSize { w: 0, h: 90 }, turn 90, and a measured natural box { w: 100, h: 40 }. A following pane starts at y=40 because drawnBox selects the zero preferred width and discards the box, leaving naturalAxis to use the unrotated measured height. The same zero-width placeholder used by vertical strip callers should leave the measured width available, so the turn reserves 100px of height and the sibling starts at y=100.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an absent preferred dimension is tested as nullish instead of positive on the non-content axis
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 3 findings, files read: 7 -->
