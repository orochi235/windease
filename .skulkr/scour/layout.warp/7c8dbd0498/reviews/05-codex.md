## A strip seam can partially commit a resize before throwing on a locked sibling
- where: src/layout/strip.ts:711 (storeWrites)
- scenario: In a 300px neighbor strip, three panes have preferred widths of 80px, 80px, and 80px, and the third has lock.resize. Drag the first seam right by 20px. The host checks only the first two panes in affects. Switching those panes to explicit sizes would make the third fill 140px, so pinRest adds a write for it. The first two writes succeed and the third throws LockedError, leaving the row partially edited. The operation should preserve the locked pane or refuse the gesture before writing anything.
- evidence: read
- severity: high
- fix:
- size: function
- cause: locks checked against nominal targets rather than the complete write set
- confidence: sure

## Extent-based exclusion can squeeze panes that should be withheld
- where: src/layout/strip.ts:1094 (placedOf)
- scenario: In a 100px unplaced strip, A and B each prefer 80px, and C requests 120px through placement.size. Selection treats A and B as automatic because C states pixels, keeps both, and excludes C. Sizing the retained pair then switches back to preferred sizes and squeezes both to 50px. Only one 80px pane fits at full preferred extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection and sizing choose different sizing modes
- confidence: sure

## A resize can store a new share without moving a capped pane
- where: src/layout/strip.ts:741 (toStored)
- scenario: In a 300px strip, A and B have equal shares and max widths of 100px. Both render at 100px with 100px unused. Drag A's trailing seam 20px left. Strip stores A's requested 80px as a fraction of 300px, but the all-share allocator redistributes the available 300px and caps both panes at 100px again. The seam stays still despite advertising room to shrink.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: conversion assumes a fixed fraction while allocation normalizes shares to fill
- confidence: sure

## A scrolling pane can render outside its advertised resize range
- where: src/layout/strip.ts:356 (rawBoundsFor)
- scenario: In a 100px scrolling strip, set the first pane to 150px and the second to 100px, with no size hints, and leave resizeMode at its default. The first seam advertises valueNow 150 and valueMax 100. The dispatch path expressly allows the first pane to remain at 150px and shrink from there. The accessible range should include the actual current value and agree with the dispatch ceiling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds use the viewport budget while scroll dispatch also considers the rendered size
- confidence: sure

## A turned pane jumps to full cross-axis size at the end of an animation to zero
- where: src/layout/strip.ts:541 (crossOf)
- scenario: In a 300px-tall horizontal strip with crossAlign center, give a card preferredSize 120×80 and animate hints.turn from 15 degrees to 0 with store.turnTo. Immediately before the final tick its cross extent approaches 80px. At exactly 0 it fills all 300px and moves from the middle to the top, even though it still declares a turn and its upright shape is 120×80.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the test for rotation metadata also controls whether the item has a shape
- confidence: sure

## Tilt can draw a turned child outside its projected footprint
- where: src/layout/warp.ts:307 (tilt)
- scenario: Wrap a horizontal crossAlign start strip in tilt with tilt 1. Give its far-edge card preferredSize 120×80 and turn 90. Tilt shrinks the card's 80×120 reserved footprint while retaining the original 120×80 turn drawing dimensions. React draws the card at those dimensions around the new center, so it extends outside the reported rect and can overlap siblings. The drawing dimensions need to follow the same scale as the footprint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deformation changes the outer rect but preserves stale embedded drawing dimensions
- confidence: sure

## Nested warps invert gestures using a hover point from the wrong coordinate space
- where: src/layout/warp.ts:596 (invertEvent)
- scenario: Compose warp(warp(stripStrategy, [swell({ gain: 2 })]), [tilt({ tilt: 1 })]) around a horizontal strip and grab its seam near the top, away from the vanishing point. During layout, the outer wrapper unprojects the hover position before the inner swell uses it. During dispatch the outer wrapper converts the gesture payload but leaves event.layoutPointer in screen space. The inner swell then inverts around a different x than it drew around, so the base gets the wrong resize delta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture payload is transformed while its layout pointer is forwarded unchanged
- confidence: sure

## A quarter-turned card can be withheld when it exactly fits
- where: src/layout/turn.ts:21 (turnedExtent)
- scenario: In a 90px-wide horizontal strip with overflowMode unplaced and no gap, place a 10px item followed by a card with preferredSize 200×80 and turn 90. The standard cosine of π/2 leaves a residual, so the rotated width becomes 80.00000000000001px. placedOf compares the sum strictly with 90 and withholds the card even though its exact footprint fits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cardinal rotations use a trigonometric approximation at an exact fit boundary
- confidence: sure

## Hidden panes can lose their reveal handles at a narrow slot
- where: src/layout/strip.ts:657 (revealHandles)
- scenario: In a 100px horizontal neighbor strip with justify end and overshoot hide, leave a 40px first pane and an 8px last pane visible, with four hidden panes between them. The last pane starts at x=92. The four reveal handles start at x=94, 98, 102, and 106, so the last two handles lie beyond the viewport. The host should get a visible handle for each hidden pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: consecutive reveals are spaced without bounding them to their visible slot
- confidence: sure

## Files read

src/layout/strip.ts
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts
<!-- done: 9 findings, files read: 4 -->
