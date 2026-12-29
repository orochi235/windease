## Keyboard transfers report the pin-routed slot as the requested index
- where: src/move.ts:338 (applyMove)
- scenario: Use a controlled destination ordered [P, Q], with P pinned at 0, and arrow into P from another container. The planned landing is 1 and the navigation anchor is 0. The callback receives insertIndex 1, even though ChildOrderChange defines this as the requested index before pin routing and the corresponding pointer insert reports 0. The settled order already conveys the routed position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: routed index passed to the controlled commit
- confidence: sure

## A failed headless layout replaces the strategy used by later focus and admission checks
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: Draw a headless container successfully, then try a replacement implementation under the same strategy ID whose layout throws. Catch the exception and keep displaying the last successful layout. The failed call has already noted the replacement and its inputs, so later focus and drop checks can use the failed strategy's visibility or admission rules against the still-displayed layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout inputs recorded before a successful draw
- confidence: sure

## Flattening wrapper options can revive settings that were inactive in nested mode
- where: src/reconcile.ts:331 (scopedConfigPatch)
- scenario: A desktop wrapping a grid starts with live config { cols: 6, inner: { gap: 8 } } and a declaration of { inner: { gap: 8 } }. The grid only reads the inner bag, so cols: 6 is dormant. Change the declaration to { gap: 8 }. The code removes inner and keeps the dormant flat cols, which now changes the grid to six columns even though only the gap moved scopes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening leaves dormant keys in the live merge target
- confidence: sure

## Keyboard moves reject a destination opened by the active drag
- where: src/move.ts:124 (moveTargetIsShown)
- scenario: Use the editor, empty focusable tray and search row from src/focus/navigable.test.ts with a tray that expands from 0px to 80px during a drag. Arrow Right from the editor resolves to the open tray. Shift+Right resolves to the same tray internally, then returns null because its live visibility check omits the drag and judges the tray at 0px. The same omission affects the source check and saved-plan validation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live visibility checks use the resting layout
- confidence: sure

## A keyboard transfer can leave the focused pane invisible in its new stack
- where: src/move.ts:338 (applyMove)
- scenario: Focus a pane next to a stack whose config explicitly selects tab B with activeId and leaves show unset. Shift+Arrow toward B moves the focused pane into the stack, but B stays selected and the incoming pane becomes unplaced. The store still points focus at the moved pane, so the keyboard user loses its visible focus target instead of having focus ride along as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transfer does not validate or preserve post-move focus visibility
- confidence: sure

## An unrelated fractional pane depth can bury a shared resize handle
- where: src/paint-rank.ts:42 (placedPaint)
- scenario: A custom strategy in a plain Container places a pane at z=1 and emits a shared seam at z=0 whose padded hit box overlaps the pane. With integer depths the affordance renderer gives the seam layer 1, so it paints after the pane and receives presses. Add a disjoint pane at z=0.5 and the normalized depths put the seam at 0 and the overlapping pane at 2. The pane now intercepts presses on the same portion of the unchanged hit box.
- evidence: read
- severity: low
- fix: src/react/affordance-hit.ts, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: fractional normalization uses raw control layers instead of their effective paint layers
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts

<!-- done: 6 findings, files read: 9 -->
