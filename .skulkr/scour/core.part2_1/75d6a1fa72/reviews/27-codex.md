## Flattening a wrapped config silently drops a live grid fit rule
- where: src/reconcile.ts:435 (scopedConfigPatch)
- scenario: A floating strategy wraps a grid. The host declared `{ inner: { cols: 3 } }` and later used `updateContainerConfig` to add `drop: { cell: true, fit: 'refuse' }` to the live inner bag. While nested, the wrapped grid refuses a `ContainerHost.cellAt` query for a two-column pane over the last column. The host redeclares the same column count as `{ cols: 3 }`. The patch deletes `inner` and filters out the live drop rule, so the same query can now accept the last column with a clamped span. The declaration only changed the shape of `cols`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening filters out reserved keys before checking whether their live values can be preserved
- confidence: sure

## A delayed keyboard move can cross a focus scope that no longer admits its target
- where: src/move.ts:124 (moveTargetIsShown)
- scenario: A headless host uses the documented resolve/apply split to show a pending transfer from pane A to pane B. Before applying it, the host opens a modal or otherwise narrows its focus scope, so the same geometry source now returns false from `isInFocusScope(B)` while the rectangles, lifecycle states, and orders are unchanged. A fresh navigation refuses B. Applying the old plan still uses B as the destination occupant because the live check tests lifecycle and layout visibility and never consults the host's current focus scope.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: apply-time target validation omits the geometry focus-scope predicate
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
<!-- done: 2 findings, files read: 8 -->
