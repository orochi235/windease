## A reveal grip on a frozen pane deforms with a different pane
- where: src/layout/warp/map-result.ts:183 (mapResult)
- scenario: In a horizontal scrolling strip using neighbor resize and overshoot hide, hide the middle pane between a short nonsticky pane A and a full-height sticky pane B. With zero gap, the grip sits inside the start of B, just past the preceding resize seam. The strip freezes that grip with B but sets REVEAL_ANCHOR to A. Under tilt, Warp uses A's smaller scale and different depth for the grip, so the frozen grip can be drawn away from B's slot instead of tracking the pane that holds it.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal projection and sticky placement use different owners
- confidence: sure

## Reordering explicitly placed grid cells changes where their tilted divider is drawn
- where: src/layout/warp/map-result.ts:347 (gridBandOwner)
- scenario: Put a two-row pane in column 0 and individual 100px-high panes in column 1, with two 100px columns, zero gap, a 400px-high viewport, vanishX 200 and tilt 1. The top segment of the divider is equally distant from both adjacent edges with equal cross overlap. If the spanning pane comes first, its right edge puts the divider at x≈133.33. If the top-right pane comes first, its left edge puts it at x≈142.86. With explicit cells the panes stay in the same drawn positions, so reordering the items should leave the divider in the same place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tied band owners are resolved by child iteration order
- confidence: sure

## Reordering coincident frozen tracks changes the offset of the next frozen track
- where: src/layout/warp/map-result.ts:515 (mappedSticky)
- scenario: Explicitly place three sticky cells in one row in pixel columns [20, 100, 100] with a -30px gap. The first two columns both start and stick at x=0 because the grid clamps a negative track advance. Apply horizontal swell with gain 2 and the cursor at x=0. The two cells now grow by different amounts. Swapping their input order changes which growth the third cell's sticky inset inherits, even though the explicitly placed cells and their drawn rects are unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlapping sticky groups overwrite the same lane in input order
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
