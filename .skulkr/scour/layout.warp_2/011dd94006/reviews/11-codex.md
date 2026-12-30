## Warping a resizable strip eagerly computes every seam's drag limits
- where: src/layout/warp/map-result.ts:64 (mapBuryTravel)
- scenario: Lay out a resizable strip with the README's swell pass and a live pointer, for a drop preview or a host that draws no affordances. The flat strip defers each seam's bounds until requested, but Warp reads them even on seams with no bury action, then eagerly copies them through carryFields. Each bounds calculation probes the whole row in both directions, so merely warping the preview adds at least quadratic work as the pane count grows. A preview that never reads the bounds should keep them lazy.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/warp/compose.ts
- size: function
- cause: unconditional access and eager copying of lazy bounds
- confidence: sure

## A centered grid's swelled row divider overshoots the pointer
- where: src/layout/warp/swell.ts:329 (invertAffordance)
- scenario: Wrap a resizable grid with two 100px rows in a 400px viewport, align: 'center', gap: 0, and horizontal swell with gain: 2. Drag the first row divider down 12px with the pointer over the center of its column. The first row's center stays fixed as it grows, so the drawn divider moves at twice the flat divider's speed. The inverse divides by 1.5 and requests 8 flat pixels, so the drawn divider moves 16px instead of 12px.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts
- size: function
- cause: cross-axis inverse assumes the owner's opposite edge stays fixed
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 2 findings, files read: 5 -->
