## A keyboard reorder can advertise one slot and commit another
- where: src/move.ts:220 (resolveMove)
- scenario: With siblings A, B, C, move B right toward C. A registered storeOrderCommit can normalize the proposed order to A, B, C (for example by sorting on a host key). The trial returns B's actual slot 1, but resolution only checks for undefined and reports slot 2. If the owner starts normalizing after resolution, applyMove also accepts the result because its reorder branch omits the settlement check used for reparenting.
- evidence: read
- severity: medium
- size: function
- cause: same-parent move ignores the trial's settled slot
- confidence: sure

## Keyboard move acceptance can use a stale collapse drag
- where: src/move.ts:123 (moveWorld)
- scenario: An empty tray expands while a drag can land on it. A destination canAccept that checks its items' collapse extents can still receive the collapsed tray if the host's last layout predates the drag, even though resolveMove and applyMove check visibility using the supplied activeDrag. Conversely, it can receive the open tray after a drag ends. The pointer acceptance world passes its live drag to the same item projection.
- evidence: read
- severity: medium
- size: function
- cause: activeDrag reaches visibility checks but never the acceptance world
- confidence: sure

## Moving a floated pane into tear-enabled tabs by keyboard skips docking
- where: src/move.ts:276 (applyMove)
- scenario: Tear a tab out of a desktop's stack and then Shift-arrow from the floated pane toward a visible tab in that tear-enabled stack. The keyboard insert changes the parent without the dock hook, leaving the floating placement metadata and temporary preferred size on the returned tab. A pointer insert into the same stack picks dockingFromFor and restores that metadata.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: keyboard insert plan leaves out docking
- confidence: sure

## A saved keyboard transfer can settle in a different container at the same index
- where: src/move.ts:294 (applyMove)
- scenario: Resolve a transfer of B toward C at slot 0 in a right-hand strip. Before applying it, the strip's land hook changes behavior and redirects arrivals to slot 0 of an open third strip. C is still the occupant of the original anchor and both strips permit the move. The saved plan commits B to the third strip because it stores and compares the numeric settlement slot but never the settled parent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: settlement identity omits the parent
- confidence: sure

## Public config reconciliation moves a pager's live grid options where it ignores them
- where: src/reconcile.ts:371 (unscopedConfigPatch)
- scenario: Register pageStrategy(gridStrategy) in the Store, declare { inner: { resizable: true } }, and resize a grid track so live inner.tracks contains the new sizes. A binding calls the exported reconcileContainerConfig(store, id, {}, previous) to withdraw the declaration. The fallback moves the surviving tracks to the outer bag, which the pager never forwards. The same operation with the strategy scope supplied retains inner.tracks, but the helper that obtains that scope is absent from the public barrel.
- evidence: read
- severity: medium
- size: function
- cause: exported reconciler defaults to an unscoped flatten even when the store knows the strategy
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

<!-- done: 5 findings, files read: 8 -->
