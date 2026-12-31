## Stepped admission can skip the last valid step before a zero-width pane
- where: src/layout/strip/drag/admission.ts:69 (admittedTarget)
- scenario: In a 120px unplaced neighbor strip with step 10, give A a stored width of 100px, B a share of 1 and a preferred width of 10px, and C a stored width of 11px. A and B render at 100px and 20px, with C withheld. Drag A's seam right. A at 110px and B at 10px keep the same row, but the 120px endpoint's just-before-zero probe fails admission and leaves the search interval just short of 120px. Its midpoint is just below 110px and rounds down to 100px, so the search reports no available travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: midpoint rounded toward the held endpoint before checking for interior steps
- confidence: sure

## Shrinking the middle pane can grow an earlier pane while the seam stays still
- where: src/layout/strip/drag/admission.ts:177 (redistributeResize)
- scenario: Fill a 200px start-justified strip with panes whose preferred widths are 50px, 100px and 50px. Give the first pane a 100px maximum and the last pane a 50px maximum. Drag the seam after the middle pane 20px left. Writing the middle width makes the first pane absorb the difference, so the seam stays at 150px. The corrective redistribution also gives the 20px to the first pane because the last is capped. The seam should end at 130px, with unused space after the last pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: redistribution sends unabsorbed shrinkage to panes before the seam
- confidence: sure

## Adding a maximum can increase the travel of an overlap seam
- where: src/layout/strip/bounds.ts:18 (resizeCeiling)
- scenario: In a 220px overlap strip with two 100px stored panes, dragging the first seam right stops at 220px when the first pane has no maximum. Add a 300px maximum to the first pane and the same drag can now move its seam to 300px, beyond the viewport. A maximum above the existing limit should leave that limit in place.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a finite item maximum replaces the viewport ceiling
- confidence: sure

## Shrinking a positive share below its cap permanently fixes it in pixels
- where: src/layout/strip/drag/stored.ts:111 (toStored)
- scenario: Give two panes equal shares and a 100px cap in a 400px strip, then drag the first seam 20px left. The first pane lands at 80px because the share repair falls back to storing an 80px width. On narrowing the strip to 160px it still holds 80px and the second pane gets 80px. The documented share behavior is that a positive resized share continues to take a proportion of the available width. In this configuration normalizing the shares to fill the row makes the requested slack impossible to represent, so preserving both the landed width and the responsive sizing needs a change to the share representation or its contract.
- evidence: read
- severity: medium
- fix: src/layout/resize.ts, docs/concepts.md
- size: design
- cause: pixel fallback erases the active proportional sizing mode
- confidence: sure

## Resize mode documentation promises writes to only one pane
- where: src/layout/strip/config.ts:27 (StripConfig.resizeMode)
- scenario: Resize the first of two fixed 100px panes by dragging 20px right in a 200px default strip. The nominal 120px write would squeeze both panes, so the strategy explicitly proposes 120px and 80px. A host using placement controls for both panes receives a change for the second pane too, despite the option's promise that only the dragged child is written.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option documentation omits sibling placement writes
- confidence: sure

## A centered stepped seam can snap past the nearest reachable position
- where: src/layout/strip/drag/dispatch.ts:129 (dispatchStrip)
- scenario: In a 205px centered strip with step 10 and two fixed 100px panes, the seam is at x = 102.5px. Move the pointer 3px right. The drag inverts the free-space geometry to 5.5px of pane growth and rounds that to 10px. After the other pane absorbs 5px, the seam lands at x = 110px, 4.5px from the pointer. The current seam is only 3px away and should win the snap.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: rounding pane widths across the change in seam speed when slack runs out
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
