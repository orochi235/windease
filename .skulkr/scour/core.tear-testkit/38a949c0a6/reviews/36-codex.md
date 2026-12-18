## A detached float strategy can clean up panes owned by a newly mounted tiling strategy
- where: src/tear.ts:154 (floatContext)
- scenario: Float a pane with a host whose registry maps a custom strategy ID to desktop, then destroy that host and mount a host mapping the same ID to a tiling strategy. Stack or split the pane under that host. The host's strategy has no float hook, so the loop skips it and the previous desktop hook still claims the pane, clears its x/y and restores its old preferred size as it enters the wrapper. The current tiling strategy owns the row and should leave that float cleanup inactive.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: saved hook validity tracks the store's strategy ID installation but ignores the mounted registry's resolution
- confidence: sure

## Wrapping a tiled child can invoke the strategy's float release hook
- where: src/tear.ts:570 (placeFloatSlot)
- scenario: A mounted custom strategy tiles some children and keeps a position map for the rest. It supplies `floats` to distinguish the two layers, `release` that requires a position for the floating child it is releasing, and no `renameChild`. Stack two tiled panes. `prepareFloatSlot` calls `placeFloatSlot` before checking `floats`, and `placeFloatSlot` calls `release` on the tiled target. The stack throws even though the target has no floating position to release. `wrapDock` already skips this cleanup for a tiled child.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: release precedes floating-layer classification
- confidence: sure

## Float placement can mix the chosen destination view with another view's measurements
- where: src/tear.ts:378 (projectFloatDestination)
- scenario: Attach two measured ContainerHosts to the same destination with different registries for its strategy ID and different natural widths for a resident pane. Call `floatNode` with the first host's strategy, with a custom `place` that positions the arrival beside the measured resident. The matching host supplies the viewport and child filter, but `naturalSizeFromHosts` takes the width from the newer, nonmatching host. The arrival is positioned using geometry from two views instead of the selected strategy's measured row.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: line
- cause: destination natural lookup ignores the selected host
- confidence: sure

## Imperative float placement drops the viewport and measurements of a headless layout
- where: src/tear.ts:125 (floatViewport), src/tear.ts:372 (projectFloatDestination), src/tear.ts:414 (evaluateFloatPlacement)
- scenario: Use `runStrategyForContainer` to draw a headless destination with a warped desktop strategy and a known viewport, then call `floatNode` at a point in the drawn container using the documented `at` and `size` fields. `runStrategyForContainer` records the viewport, but `floatViewport` looks only at mounted hosts and previous float calls. The warp hook receives no container, skips inverse mapping, and the next layout draws the pane away from the requested point. A custom hook reading natural sizes likewise loses the recorded source and destination measurements because these projections replace the layout context's natural reader with host-only lookups.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: float input selection bypasses the recorded headless layout inputs
- confidence: sure

## Files read
src/tear.ts

<!-- done: 4 findings, files read: 1 -->
