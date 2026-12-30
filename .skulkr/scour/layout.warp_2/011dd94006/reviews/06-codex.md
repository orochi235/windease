## Tilt projects pane-attached channel rectangles at a separate depth
- where: src/layout/warp/tilt.ts:192 (tilt.apply)
- scenario: A custom strategy declares a badge rectangle with `enclosing: { pane: true }`, on the same channel ID as its placed pane, as documented in the README. In a 400 px high container with tilt 1, a 100 px tall pane starting at y=100 uses scale 2/3, while a 20 px tall badge starting at the same y uses scale 10/17. The badge drifts away from its offset inside the pane instead of inheriting the pane frame. Swell uses the pane frame for the same declaration.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: pane attachment is opt-in and tilt leaves it disabled
- confidence: sure

## Hovering a warped resizable strip computes every seam's lazy bounds
- where: src/layout/warp/map-result.ts:64 (mapBuryTravel and warpSeam)
- scenario: Use the documented cursor-driven swell over a resizable strip and render only the panes, without affordances. Each pointer update reruns layout. The flat strip creates a lazy bounds getter for its ordinary seams, but warp reads every getter even when there is no bury gesture. The subsequent carryFields spread also reads the getter. Each seam computes limits in both directions over the row, so the pass incurs at least quadratic work in the number of panes on pointer updates even though the host never asks for any bounds.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/warp/compose.ts
- size: function
- cause: eager bounds reads while mapping affordances
- confidence: sure

## A frozen grid heading disables perspective depth for unrelated cells
- where: src/layout/warp/tilt.ts:191 (tilt.apply)
- scenario: Tilt a grid with overlapping rows, such as a grid with a negative gap, and add a sticky heading outside the overlap. Grid gives the heading a nonzero z to keep it over scrolling content. Tilt treats that one value as an explicit order for the entire grid and leaves all ordinary cells at z=0. Those overlapping cells then lose the depth ordering they had before the heading became sticky. Sticky cells already retain their own layer in mapResult, so ordinary cells can still receive their perspective depth.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sticky layer mistaken for a pre-ranked result
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
