## A channel rectangle acquires a pane attachment when another rectangle names it as a parent
- where: src/layout/warp/map-result.ts:230 (mapResult)
- scenario: A custom strategy emits an independent marker rectangle for a placed child and a badge whose enclosing key names the marker. Tilt the result. Adding the badge makes the marker project at the pane's depth instead of its own depth, even though the marker has no enclosing declaration. The badge should follow the marker without changing how the marker itself projects.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: channel parents are treated as pane attachments
- confidence: sure

## A second deformation can stack phantom frozen tracks into another row
- where: src/layout/warp/map-result.ts:423 (mappedSticky)
- scenario: Freeze the first two columns of a two-row grid with 100 px tracks. An initial tilt that draws the far row at 75% and the near row at full size leaves the second-column insets at 75 and 100 respectively. With another tilt, mappedSticky treats those insets as different tracks. At 75 it borrows the far row's second-column cell into the near row because it overlaps only 25 px of the first-column cell. The near second-column inset at 100 then uses that borrowed cell's scale for part of its shift. It should stack directly after the twice-projected near first-column cell.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: deformed inset used as logical track identity
- confidence: sure

## Tilted south resize changes the pointer's offset from the edge
- where: src/layout/warp/tilt.ts:195 (tilt)
- scenario: Press a few pixels inside the south edge of a tilted desktop window, then drag downward. AffordanceHandle records a fixed drawn edgeGrabOffset and uses it on subsequent pointer events. Tilt uses the translation inverse, which keeps a flat distance from the edge constant and therefore scales the drawn offset as the window's depth changes. The edge moves away from the recorded offset and can keep adjusting on subsequent events at the same pointer position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize offset interpreted as a translation grab
- confidence: sure

## Swelled title drags snap a padded grab onto the pane edge
- where: src/layout/warp/swell.ts:223 (swell)
- scenario: Enable desktop title dragging under horizontal swell and press the default padded hit area just to the left of a window's title band. AffordanceHandle computes a negative x grab ratio from the drawn pane. Start dragging vertically with no horizontal pointer movement. Swell clamps the ratio to zero and solves for the left edge under the pointer, moving the window horizontally instead of retaining the offset at which it was grabbed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag grab fractions outside the pane are clamped
- confidence: sure

## Shared channel frames can attach to a pane belonging to a different channel declaration
- where: src/layout/warp/map-result.ts:243 (mapResult)
- scenario: A custom layout emits two pane-attached shared bands with distinct channel keys but the same flat rectangle, one owned by a far pane and one by a near pane. An unplaced child carries the far band's channels, like an inactive tab carrying its stack's band. Tilt indexes the two owners by rectangle geometry alone. If the near pane is visited last, the unplaced child's far band follows the near pane and separates from the placed copy of the far band.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared-frame owner key omits the channel declaration
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 5 findings, files read: 5 -->
