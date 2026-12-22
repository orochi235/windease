## Fractional paint depths can reverse overlapping controls
- where: src/paint-rank.ts:35 (placedPaint)
- scenario: A custom strategy emits panes at depths 0.5 and 2 and two overlapping click regions at depths 1.5 and 1, listed in that order. The helper maps both regions to depth 0, and the React affordance adapter gives them that same CSS layer. DOM order puts the depth-1 region on top, so a click can trigger the control the strategy placed behind the other.
- evidence: read
- severity: medium
- size: function
- cause: integer levels are allocated only for pane depths
- confidence: sure

## Keyboard admission loses measurements from a headless layout
- where: src/move.ts:130 (policyWorld)
- scenario: A headless host uses runStrategyForContainer with natural sizes for its content-sized panes, then uses resolveMove to move a floating pane into another floatingStrategy container. Navigation can use the recorded headless layout, but admission receives the pane without its natural size unless the caller supplies a second measurement source through naturalSizeOf. With no fixed or preferred size, the floating strategy rejects the move even though the host has given the pane a usable measured extent. The same gap affects applyMove.
- evidence: read
- severity: medium
- size: function
- cause: admission falls back only to measurements from a mounted focus host
- confidence: sure

## Removing nested options can delete an independent outer option
- where: src/reconcile.ts:295 (scopedConfigPatch)
- scenario: Use desktopStrategy(stripStrategy) with a declaration of { inner: { overflowMode: 'scroll' } }. Set desktop's outer overflowMode to 'clip' imperatively while retaining the nested declaration, then remove the nested declaration. The reconciler flattens the previous inner overflowMode into its baseline, treats that key as a removed outer declaration, and deletes the live outer 'clip' setting. Windows can now produce scroll overflow even though the host never released its desktop setting.
- evidence: read
- severity: medium
- size: function
- cause: flattened prior declarations erase ownership of shared keys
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
