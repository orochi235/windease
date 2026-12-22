## Removing a nested grid config can change an unchanged desktop resize setting
- where: src/reconcile.ts:294 (scopedConfigPatch)
- scenario: Use desktopStrategy(gridStrategy) with declared { resizable: false, inner: { cols: 2 } }. Set the live inner grid's resizable to true with updateContainerConfig, then render { resizable: false, cols: 2 }. Flattening spreads the live inner resizable over the desktop option, and the declaration diff skips resizable because the outer declaration already said false. Desktop windows acquire resize handles even though their setting never changed.
- evidence: read
- severity: medium
- size: function
- cause: flattening overwrites an explicitly retained outer shared option
- confidence: sure

## Keyboard drop acceptance loses measurements from a headless layout
- where: src/move.ts:130 (policyWorld)
- scenario: A headless host lays out a source pane with hints.sizing.w set to content and passes its measured width to runStrategyForContainer. Its destination's canAccept uses the incoming natural width to decide whether the pane fits. A keyboard transfer without an explicit naturalSizeOf supplies undefined to canAccept even though the headless layout recorded the width. itemsIn replaces the natural accessor from layoutContextOf, and policyWorld falls back only to an attached host, so the strategy can accept a pane that exceeds its capacity.
- evidence: read
- severity: medium
- size: line
- cause: measurement fallback omits recorded headless inputs
- confidence: sure

## Affordance-only depths collapse into pane layers
- where: src/paint-rank.ts:47 (placedPaint)
- scenario: A custom overlapping layout returns panes at depths 0.5 and 2 and two overlapping click affordances at 1 and 1.5, in that order reversed. Both controls receive depth 0 and the lower control paints last, covering the higher one. Distinct strategy depths should preserve the controls' intended paint and hit order.
- evidence: read
- severity: low
- size: function
- cause: fractional depth mapping only reserves placement levels
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts
src/same-config.ts
src/space.ts

<!-- done: 3 findings, files read: 16 -->
