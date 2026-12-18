## Tilted floating drops invert the position using a size the window ignores
- where: src/layout/warp.ts:1722 (warp, float.place)
- scenario: Use floatNode without an explicit size to move a strip pane with placement.size.h of 240 and preferredSize.h of 120 into warp(floatingStrategy(), [tilt({ tilt: 1 })]). Drop it well inside the container. Warp inverts the top-left at the depth of a 240px pane, but floatingStrategy draws it at 120px because its sizeOf ignores placement.size. Both coordinates can move away from the requested drop point.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts
- size: design
- cause: float inversion guesses dimensions independently of the wrapped strategy
- confidence: sure

## A warped frozen cell spanning rows can overlap an earlier frozen column
- where: src/layout/warp.ts:518 (mappedSticky)
- scenario: In a grid with 100px tracks, freeze a one-row cell in column 0 of the second row and a two-row cell in column 1 starting in the first row. Apply horizontal swell with gain 2, reach 100, and the pointer at the first column's center. When scrolled far enough for both cells to stick, column 0 grows wider than 100px, but column 1 keeps its 100px inset because its first cross-axis lane has no predecessor. The frozen cells overlap in the second row instead of stacking.
- evidence: read
- severity: medium
- size: function
- cause: sticky offset looks up only the first lane of a spanning pane
- confidence: sure

## Swell makes grid span resizing snap before the drawn edge reaches the midpoint
- where: src/layout/warp.ts:1051 (swell, invertAffordance)
- scenario: In a uniform 100px grid, keep a horizontal swell with gain 2 centered on a cell while dragging its vertical span handle. The cell's drawn bottom moves 150px when its flat height grows by one 100px row, because swell doubles height about the cell center. The inverse passes through the vertical pixel travel, so the grid rounds up after just over 50px instead of just over 75px.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis resize inverse accounts for offset but ignores extent change
- confidence: sure

## Placement lookup returns a flat rect for a pane withheld by a pass
- where: src/layout/warp.ts:1334 (unwarpedPlacement)
- scenario: Compose a custom visibility pass that removes a pane from placements and reports it as unplaced. When the host checks a placement proposal for that pane against the current layout, both drawn map lookups return undefined, so their equality makes unwarpedPlacement return the base rect. The host can treat a proposal matching that old extent as a hold even though the pane has no rendered extent.
- evidence: read
- severity: low
- size: line
- cause: missing placements compare equal in the frame identity check
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 4 findings, files read: 3 -->
