## Flattening a shared config key can discard its new outer declaration
- where: src/reconcile.ts:389 (scopedConfigPatch)
- scenario: Start with desktop wrapping grid and declare `{ inner: { overflowMode: 'scroll' } }`. Update the live inner mode to `'unplaced'` through `updateContainerConfig`, then render `{ overflowMode: 'scroll' }`. Grid's declaration is unchanged, so its live `'unplaced'` should survive, while desktop should receive the newly declared `'scroll'`. The outer patch computes `'scroll'`, but reconciliation discards it because neither the previous declaration nor the live outer bag owned the key. Desktop receives the grid's `'unplaced'` setting and falls back to its default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer scope ownership excludes newly declared shared keys
- confidence: sure

## Moving a shared option back into an explicit inner bag resets its live edit
- where: src/reconcile.ts:358 (scopedConfigPatch)
- scenario: With desktop wrapping grid, start with declared `{ resizable: true, inner: { resizable: false } }` and set the live outer `resizable` to false. Render `{ resizable: true }`. This leaves the live outer value false and writes the flat declaration's true to the grid's retained inner bag, as covered by src/reconcile.test.ts. Now set the live inner value to false and render `{ resizable: true, inner: { resizable: true } }`. The grid declaration is still true, so the live edit should survive the change of shape. The baseline drops that declaration because the live value differs, and reconciliation writes true over it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live value equality substitutes for tracking which scope received a declaration
- confidence: sure

## Applying a keyboard plan drops the active drag supplied through geometry
- where: src/move.ts:302 (applyMove)
- scenario: A headless host supplies the active drag through `geometry.activeDrag` and calls `resolveMove` followed immediately by `applyMove(store, plan)`, as in the moving guide. Move toward a focusable sibling container held open by `collapse({ dragTo: 32 })` only during that drag, with no attached host storing the drag. Resolution sees the open sibling and returns a reorder, but apply checks the sibling with no drag and discards the plan even though the drag and tree did not change. The same plan succeeds if the caller manually passes the geometry reader again in apply's options.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: resolution accepts an implicit drag reader that commit cannot recover
- confidence: likely

## Reconciling an opaque top-level config turns it into a plain object
- where: src/reconcile.ts:238 (reconcileOptions)
- scenario: A custom strategy reads `options.resizable` from an options class with a prototype getter, like the class exercised for nested options in src/reconcile.test.ts. A host passes an instance as the whole config at registration, which preserves the instance. When the host supplies a replacement instance, reconciliation treats both instances as mergeable bags and diffs only their enumerable own keys. The store's merge spreads the old instance into a plain object, so the prototype getter disappears and the strategy gets undefined instead of the new value.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: function
- cause: record detection treats opaque option instances as merge-patch bags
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

<!-- done: 4 findings, files read: 8 -->
