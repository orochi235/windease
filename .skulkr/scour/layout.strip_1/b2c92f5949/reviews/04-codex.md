## A neighbor drag replaces valid proportional sizes with fixed pixels when an untouched share is capped
- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: In a 650px neighbor strip, A, B, C and D each request share 0.5, and C has maxSize.w = 50. They render at 200, 200, 50 and 200px. Drag A's seam 50px right. Both repair passes miscalculate the normalization from C's weight, then write 250px and 150px to A and B. Their extents stay fixed on subsequent viewport growth, although shares 0.625 and 0.375 would produce the requested extents and preserve proportional resizing.
- evidence: read
- severity: medium
- fix: src/layout/resize.ts
- size: function
- cause: weight repair counts the full weight of a capped pane
- confidence: sure

## An end-aligned overlap seam can collapse a pane in one pointer move
- where: src/layout/strip/drag/travel.ts:87 (extentForTravel)
- scenario: With end justification and overlap, place two 100px panes in a 180px viewport. The seam starts at x=100 and moves to x=80 when the first pane shrinks to 80px. Every smaller extent down to zero leaves the seam at x=80 because the row then aligns to the right. A 20px leftward move stores 80px, but a 21px move stores 0px because the inversion returns its entire extent limit on the flat segment. The pane should stop shrinking when its width ceases to move the seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inverse returns the far edge of a flat travel segment
- confidence: sure

## A leftward redistribute drag can resize two panes while leaving the seam stationary
- where: src/layout/strip/drag/admission.ts:181 (redistributeResize)
- scenario: Use a 300px start-aligned strip with A automatic, B fixed at 100px, and C fixed and capped at 100px. Drag the seam after B left by 20px. The nominal layout grows A to 120px, so the seam still sits at x=200. The fallback detects the missed movement, but C cannot grow and shareOut assigns the same 20px to A. The store now fixes A at 120px and B at 80px, and the seam remains at x=200. Holding A at 100px and leaving 20px unused at the end would move the seam to x=180.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: shrink fallback gives space to panes before the seam even when slack can remain at the end
- confidence: sure

## The defaultItemSize documentation promises leftover space to panes that render at zero
- where: src/layout/strip/config.ts:15 (StripConfig.defaultItemSize)
- scenario: Use a 300px strip with overflowMode 'unplaced', one pane at placement.size.w = 100, and a second pane without a size or hints. Omit fill and defaultItemSize. The documented fallback says the second pane divides the remaining space in a row with stored sizes, but unplaced mode uses hintedAxis for that pane and gives it 0px. A reader following the option documentation expects a visible 200px pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option documentation omits unplaced mode's hint-based fallback
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 4 findings, files read: 7 -->
