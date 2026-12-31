## Redistribute seams advertise endpoints that would admit a withheld pane
- where: src/layout/strip/bounds.ts:47 (boundsFor)
- scenario: In a 300px unplaced strip with stored widths 100, 100, and 150px, only the first two panes fit. The first seam reports a 0px minimum, but moving it to 0 would admit the third pane. Dispatch stops just above 50px, including when Home requests the advertised minimum. Bounds should report the nearest reachable endpoint under the same admission rule.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/admission.ts
- size: function
- cause: bounds skip admission checks for redistribute
- confidence: sure

## A capped third-party share can turn both sides of a splitter into fixed pixels
- where: src/layout/strip/drag/stored.ts:93 (toStored)
- scenario: In a 400px neighbor strip, give A, B, C, and D a share of 1 each and cap D at 40px. They render at 120, 120, 120, and 40px. Drag the first seam right 30px. The initial fractions miss because C and D keep their weights. The repair counts D's full weight even though D stays capped, producing weights 1.875 and 1.125 that also miss. Both writes fall back to pixels, so widening the container leaves A and B at 150px and 90px instead of scaling them. Weights 1.25 and 0.75 give the requested extents and keep the row proportional.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: share repair includes capped siblings in the normalization pool
- confidence: sure

## Redistributing from before a seam can resize panes while the seam stays still
- where: src/layout/strip/drag/dispatch.ts:177 (dispatchStrip)
- scenario: A start-aligned 300px strip has three 100px panes, with C at its 100px minimum. Drag the B/C seam right 50px. The ceiling lets B grow, the nominal write squeezes A and B, and redistribution takes all 50px from A because C cannot shrink. The resulting 50, 150, and 100px widths leave the B/C seam at x=200 while moving the untouched A/B seam to x=50. The B/C seam should stop at x=200 without resizing panes.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: extent transferred across the same side of the seam counts as travel
- confidence: sure

## A full end-aligned overlap strip ignores leftward seam drags
- where: src/layout/strip/drag/dispatch.ts:123 (dispatchStrip)
- scenario: Put two 100px fixed panes in a 200px strip with justify: 'end' and overflowMode: 'overlap'. The seam at x=100 reports a minimum of 0. Dragging it left 20px uses the overlap solver, which varies only the first pane's width. End alignment keeps that simulated seam at x=100 for every smaller width, so dispatch writes nothing. The second pane can absorb the 20px and let the seam move to x=80, as the bounds promise.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: overlap dispatch bypasses redistribution for a full end-aligned row
- confidence: sure

## The documented zero default disappears after a pane gets a stored width
- where: src/layout/strip/config.ts:10 (StripConfig.defaultItemSize)
- scenario: Lay out two hintless panes in a 300px strip with fill: false and no defaultItemSize. Both start at 0px as documented. Give A a stored size of 100px through patchPlacement or a seam drag. The hint-sized path turns off and B becomes a fill pane at 200px, even though B still has no preferred size. Explicitly configuring defaultItemSize: 0 keeps B at 0px. The implicit and explicit defaults should agree, or the configuration docs should identify when an omitted default leaves a fill pane.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: line
- cause: omitted default is checked differently after a size is stored
- confidence: sure

## Neighbor admission can jump over an interval that ordinary drags cannot cross
- where: src/layout/strip/drag/admission.ts:37 (admittedTarget)
- scenario: In a 300px neighbor strip with unplaced overflow, A stores 100px, B has share 1 and preferred width 150px, and C stores 100px. A and B render at 100 and 200px. Small rightward moves stop with A at 150px because admission still charges B its preferred 150px. End jumps A to 300px because B becomes an explicit 0px pane at that exact target, and both panes are admitted again. The reported endpoint and continuous drag should agree on the reachable range, without skipping an interval in which the neighbor would disappear.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts, src/layout/strip/placed.ts
- size: design
- cause: endpoint check assumes the admission range is contiguous
- confidence: sure

## Stepped overlap drags can choose the farther of two seam positions
- where: src/layout/strip/drag/travel.ts:73 (overlapTarget)
- scenario: Use three fixed 100px panes in a 250px overlap strip with step 20. The second seam starts at x=175. Aim at x=147.6. The continuous inverse requests a middle width of 47.6px, which dispatch rounds to 40px and places the seam at x=140. A 60px width places it at x=155, which is closer to the pointer. The configured step should snap to the nearest reachable seam position.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: snapping uses width distance across a change in overlap spacing
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 7 findings, files read: 7 -->
