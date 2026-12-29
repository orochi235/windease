## Bow can throw while laying out a large run
- where: src/layout/warp/bow.ts:40 (bow)
- scenario: A data-driven strip or grid supplies 150,000 placed cards to a nonzero bow. Spreading every center into Math.min and Math.max can exceed the JavaScript engine's argument limit and abort layout. This extrema calculation needs only a single pass over the placements.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded function argument spread
- confidence: sure

## Warp drops the live hover field when positioning an arriving floating pane
- where: src/layout/warp/compose.ts:487 (warp)
- scenario: Tear a tab onto a pointer-tracking desktop wrapped in swell with gain 2 and reach 100. The placement inverse has no pointer, so swell returns the requested corner unchanged. The same pane is immediately drawn with the host pointer active. For example, with the pointer and requested corner at x=100, a 100×50px pane and horizontal swell with lift 20, the pane's center sees focus 0.5 and its top moves up 22.5px. A tear is supposed to put the drawn corner at the cursor.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts
- size: design
- cause: live pointer missing from float placement context
- confidence: sure

## Warp can discard an explicit overflow report when the numbers match the previous report
- where: src/layout/warp/compose.ts:106 (reportsOverflow)
- scenario: A base reports 40px right overflow. A moving custom pass moves a pane farther right and explicitly returns a fresh overflow report of 40px, keeping the scroll extent capped. Warp treats the report as inherited because its values match, then adds the pane's new reach on top, defeating the pass's explicitly reported extent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality of values substituted for overflow ownership
- confidence: sure

## Warp can give a nested floating handle a snap target from a different layer
- where: src/layout/warp/compose.ts:611 (warp)
- scenario: Wrap a desktop containing a floating icon layer in tilt. Use snap fill on the icon layer and drag a floating icon across a tiled icon underneath an ordinary desktop window. The outer warp nominates the higher-ranked desktop window from the combined placement map. The icon layer only has its own tiled panes and rejects that id, so it misses the tile under the pointer even though its own snap test has a valid target.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: design
- cause: snap candidates taken from all wrapper placements
- confidence: sure

## Warp gives the visibility query a pointer in a different frame from layout
- where: src/layout/warp/compose.ts:473 (warp)
- scenario: Wrap a flowed pager with tilt and give it an inner strategy whose fit depends on the pointer, such as a pointer-sensitive custom layout. The pager computes which children are shown twice, once through layout with the inverse-projected pointer and once through shownChildren with the original pointer. A child can be reported visible on one page while the matching drawn page withholds it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visibility forwarding skips pointer inversion
- confidence: sure

## A pointer-tracking swell makes a desktop east resize overshoot the cursor
- where: src/layout/warp/invert.ts:228 (invertEvent)
- scenario: In a pointer-tracking desktop warped by horizontal swell with gain 2 and reach 100, grab a window's east edge at x=100 and move to x=120. The fresh handle for the still-unresized window is at x=82 under the x=120 field. desktopGrip supplies that fresh handle as the previous point, but invertEvent inverts it using the old x=100 field, yielding about x=91 instead of the flat x=100. This makes desktop resize infer about 29px of growth instead of 20px, leaving the new edge drawn around x=137.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current-frame grip inverted with previous hover field
- confidence: sure

## An empty tilted grid cell can stop accepting drops when the grid is paged
- where: src/layout/warp/compose.ts:509 (gridRowPoint)
- scenario: In a 400×400 viewport, put a 2-column grid with 100×100 cells and one pane in the first cell under tilt 1. At the default horizon and vanishing x, the empty second cell's drawn row contains (170,45). A directly wrapped grid inverts through the row frame and selects that cell. With an assigned page wrapper and bar 0 between warp and grid, the row lookup is skipped and the global inverse puts y above row 0, so the same drop is refused.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts
- size: design
- cause: grid row inversion keyed to direct hook identity
- confidence: sure

## A page wrapper disables warped strip resize and bury endpoint correction
- where: src/layout/warp/compose.ts:390 (correctStripResize), src/layout/warp/compose.ts:303 (compose)
- scenario: Put a horizontal neighbor-resizing strip with crossAlign start inside an assigned pager with bar 0, then tilt the pager. With an aspect-1 pane before the seam, its height and perspective scale change as it grows. The seam therefore misses the pointer when the first inverse is treated as the final resize. With overshoot hide, the approach to the floor is also measured at the pane's old scale. Both corrections work when warp wraps the same strip directly.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts, src/layout/forward.ts
- size: design
- cause: geometry correction keyed to direct strip dispatcher identity
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 8 findings, files read: 3 -->
