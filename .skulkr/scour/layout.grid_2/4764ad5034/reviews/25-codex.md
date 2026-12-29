## Right-aligned fixed columns can make an advertised span handle immovable by pointer
- where: src/layout/grid/resize.ts:180 (dispatchGrid)
- scenario: Put one pane in a 300px-wide grid with `cols: 3`, `cell: { w: 50 }`, `justify: 'end'` and `resizable: true`. Its horizontal resize handle advertises spans 1 through 3. Every span ends at x=300 because alignment shifts the pane's start as its width changes. Horizontal handles supply no press snap, so every candidate ties with the current span at every pointer position and dragging never changes it. The pointer handle should let the caller resize the pane as the keyboard does.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts
- size: function
- cause: span selection uses a stationary edge
- confidence: sure

## Moving a locked pane between equal share rows can falsely block another pane's horizontal resize
- where: src/layout/grid/resize.ts:73 (spanLimits)
- scenario: In a grid with `cols: 2`, `tracks.rows: [{ share: 1 }]`, height 100px and zero gaps, place five unit panes A through E and resize-lock D. A can grow to two columns while keeping all five panes and all three equal-height rows. D moves from row 1 to row 2 with the same allocated height, but subtracting each row's start from its end gives 33.333333333333336 and 33.33333333333333. The strict comparison treats that as a resize and suppresses A's horizontal handle.
- evidence: read
- severity: medium
- size: line
- cause: exact equality on derived pixel extents
- confidence: sure

## A fixed-height overlapping grid scans nearly every row prefix before rendering the first screen
- where: src/layout/grid/geometry.ts:217 (fitRows)
- scenario: Lay out 10,000 cards in one column with `cell: { h: 24 }`, `gap: -4`, `overflowMode: 'unplaced'` and a 600px viewport. The first 29 rows fit, but the negative-gap branch tries every prefix from 9,999 down to 29. Each probe filters the full tiling and scans items for the row floor, so a single layout does quadratic work and stalls the UI. With uniform fixed-height rows and no collapse, each additional row increases the occupied extent by 20px, so the fitting prefix can be found without scanning all larger prefixes.
- evidence: read
- severity: medium
- size: function
- cause: signed gaps disable prefix search even for monotone fixed rows
- confidence: sure

## Files read

src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts
src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts

<!-- done: 3 findings, files read: 7 -->
