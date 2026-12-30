## Tilt inverts a gapped grid row divider at the wrong depth
- where: src/layout/warp/tilt.ts:269 (invertAffordance)
- scenario: Compose tilt 2 with a horizontal lift-only swell, and keep its pointer outside the lift radius so swell splits the row handles without moving them. In a 400px-high grid with a 100px first row and an 80px row gap, the first row handle is drawn at project(100) plus 40 times the scale at 100. Drag it to the position a 140px first row would produce. The inverse measures that displacement from project(140), as though the original gap midpoint were the projected edge, and requests about 137px instead of 140px. The handle should follow the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: seam inversion projects the flat midpoint while rendering attaches it to a pane edge
- confidence: sure

## Swell uses the old gap width when dragging a split grid column divider
- where: src/layout/warp/swell.ts:317 (invertAffordance)
- scenario: Use tilt followed by horizontal swell with gain 2 and reach 100. Put a single full-height row in a grid with 100px pixel columns and an 80px gap. Hold the swell pointer at x=100 while dragging the first column handle. Tilt splits the handle into row segments and the full-height pane itself sits at the fixed near edge. For a resize from 100px to 140px, the first pane's swell scale changes from 1.5 to about 1.586, so the drawn half-gap changes from 60px to about 63.4px. Dragging to the handle position for a 140px column subtracts the old 60px gap in the inverse and writes about 142px. The handle should land at the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: inverse freezes the gap while rendering scales it with the resized owner
- confidence: sure

## A moving pass eagerly measures every strip seam's bounds
- where: src/layout/warp/map-result.ts:64 (mapBuryTravel), src/layout/warp/map-result.ts:110 (warpSeam)
- scenario: Attach swell to a resizable strip with no overshoot action and move the pointer across it. A headless layout or drop preview can consume just the placements. The flat strip deliberately defers each seam's bounds until read, but the pass reads them before checking for bury, then copies the enumerable bounds through carryFields. This probes both resize endpoints per seam and repeats whole-row sizing work on each hover layout, even when the caller never asks for a bound.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts
- size: function
- cause: eager property reads discard lazy seam bounds
- confidence: sure

## Swell replaces the grid divider control on the first touch movement
- where: src/layout/warp/swell.ts:156 (swell), src/layout/warp/map-result.ts:543 (splitGridSeams)
- scenario: Render an affordance-enabled tracked grid with horizontal swell and the documented pointer input. Press a row divider with a finger before any hover. The pointer observer ignores touch enter, so the press belongs to the unsplit track-y control. The first touch move supplies a pointer and replaces that control with track-y column segment IDs. React keys the handles by those IDs, so the pressed element unmounts during the resize and the same press cannot continue on a segment. A keyboard-focused divider loses focus through the same ID transition when a mouse enters.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts, src/react/affordances.tsx
- size: design
- cause: segmented handle identity depends on the transient pointer
- confidence: sure

## Tilt draws a hidden pane's reveal handle on the wrong side of its slot
- where: src/layout/warp/map-result.ts:156 (mapResult)
- scenario: Use a 400×400 horizontal strip with tilt 2, crossAlign 'start', zero gap, neighbor resizing, and overshoot 'hide'. Use three 100px square panes and hide the middle one. The remaining leading pane ends at flat x=100 and its resize seam follows the pane to x=160. The hidden pane's reveal handle starts at flat x=102. Since its child has no placement, the pass projects the full-height handle in its own frame, leaving it at x=102. It should sit just past the drawn resize seam where the hidden pane would open, as the README describes.
- evidence: read
- severity: low
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal handles have no visible pane anchor
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 5 findings, files read: 5 -->
