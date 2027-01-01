## A capped share can turn two proportional panes into fixed pixels after a neighbor drag
- where: src/layout/strip/drag/stored.ts:90 (toStored)
- scenario: In a 350px neighbor row, give A, B, C and D share 1 and cap C at 50px. They render at 100, 100, 50 and 100. Drag the A/B seam 20px right. The normalization repair counts C's entire weight even though C is capped, so both new shares miss their targets and the fallback writes A and B as 120px and 80px. They stop scaling with the row. Shares of 1.2 and 0.8 alongside C and D's existing shares yield exactly the requested layout and preserve proportional sizing.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: normalization treats capped shares as unconstrained weights
- confidence: sure

## A centered seam moves only half the drag when its locked neighbor is pinned
- where: src/layout/strip/drag/admission.ts:161 (redistributeResize)
- scenario: Center two panes with preferred widths of 100px in a 200px strip and set lock.resize on the second pane. Drag the seam 20px left. The nominal layout gives the locked pane the freed 20px, so the drag assumes centering will add no offset. The eventual write holds the locked pane at 100px, leaving 20px of slack. The seam ends at x=90 rather than x=80. Widths of 60px and 100px would put it at x=80.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: travel is calculated before incorporating the locked-pane hold
- confidence: sure

## Growing a share in a full scroll strip shrinks a measured sibling
- where: src/layout/strip/drag/admission.ts:170 (redistributeResize)
- scenario: In a 200px scroll strip, let the first pane hold share 1 and the second request content sizing with a 100px measurement. Both render at 100px. Drag the first seam 50px right. The nominal share still renders at 100px, so the fallback takes 50px from the measured pane and writes a fixed 50px size for it. The measured pane should keep its 100px width and the strip should scroll to accommodate the requested growth.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/drag/stored.ts
- size: function
- cause: full scroll rows use the squeeze redistribution fallback
- confidence: sure

## Shrinking a full strip can grow a pane before the seam and leave the seam stationary
- where: src/layout/strip/drag/travel.ts:53 (shareOut)
- scenario: In a 300px start-aligned strip, leave A to fill and set B and C to 100px, with C capped at 100px. Drag the seam after B 20px left. A first takes the slack in the nominal layout. Redistribution then tries C, finds it capped, and gives those 20px to A again. A becomes 120px and B 80px, so the seam stays at x=200. A should hold at 100px and the seam should move to x=180, leaving the unused space at the end.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts, src/layout/strip/drag/admission.ts
- size: function
- cause: redistribution gives unused shrink space to panes before the seam
- confidence: sure

## Reaching the end-aligned overlap limit can zero a pane that still fits
- where: src/layout/strip/drag/travel.ts:86 (extentForTravel)
- scenario: Set overlap and end justification in a 250px strip with three fixed 100px panes and no gap. The seam after the second pane starts at x=175. Drag it 25px left. A second-pane width of 50px removes the overlap and places the seam at x=150. Widths below 50px leave the seam at x=150 because end justification shifts the row right. The inversion returns its zero-width search limit, so the second pane disappears even though it could keep 50px at the requested position.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: endpoint inversion picks the far end of a flat travel interval
- confidence: sure

## A stepped centered seam can snap to the farther position
- where: src/layout/strip/drag/dispatch.ts:113 (dispatchStrip)
- scenario: Center two fixed 100px panes in a 230px strip with step 20. Drag the seam from x=115 to x=131. The continuous target width is 131px, which rounds to 140px and places the seam at x=140. A width of 120px places the seam at x=125, which is closer to the pointer. The conversion changes slope as the row fills, so rounding the inverse width does not always pick the nearest seam.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: width rounding ignores the change in seam travel at full width
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 6 findings, files read: 7 -->
