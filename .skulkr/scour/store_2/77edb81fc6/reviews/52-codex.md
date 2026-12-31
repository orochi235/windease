## A move dissolves a one-child group even if its departure hook puts the child back
- where: src/store/move/move-node.ts:141 (moveOne)
- scenario: An attached strategy on an autoUnsplit group holding one pane uses its depart hook to move that pane back when the host tries to transfer it. The group ends the hook with its original pane and order, but the outer move unconditionally schedules the group for coalescence. It lifts the pane to the grandparent and destroys the group, even though the group lost no child. The same happens with a one-element moveNodes.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: Coalescence uses the original source list after reentrant departures.
- confidence: sure

## Raw destroy drops the pre-departure geometry that floating panes need
- where: src/store/lifecycle.ts:203 (observeLifecycle)
- scenario: In a hosted floating wrapper over a tiled layout, anchor a floating pane to a tile, then resize or scroll the layout so the anchor resolves at a different position. Sending destroy on the tile's registered lifecycle runs the departure hook with no DepartureLayout. The floating strategy falls back to the old saved anchor position and the floating pane jumps. Unregistering the same tile instead supplies the pre-departure row, letting the strategy detach at the position the pane was drawn.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/container-host/strategy-calls.ts
- size: design
- cause: The pre-transition layout is captured only by the unregister facade.
- confidence: sure

## A float move can place a pane after the source hook destroys it
- where: src/store/move/move-node.ts:146 (moveOne)
- scenario: Float a pane into a hosted floating container. The source's depart hook sends destroy to the pane's lifecycle without unregistering it, a sequence already covered for regular moves in src/store.participants.test.ts. The original pane record still has the destination as its parent, so PLACE_ARRIVAL invokes the float strategy and can write a position and size for the destroyed pane. The destination's departure cleanup already ran once during the hook, leaving the newly written float state behind.
- evidence: read
- severity: medium
- size: line
- cause: The placement guard checks membership and identity but omits lifecycle state.
- confidence: sure

## A pane that returns from its own depart hook can lose its strategy state
- where: src/store/move/move-node.ts:136 (moveOne)
- scenario: A hosted strategy stores its children in container state. Its depart hook removes the leaving pane from the returned state and, for one pane, calls moveNode to put it back. The nested move runs the original source's land hook before the outer depart returns. The outer depart then stores its returned state and erases that landing, leaving the pane in childOrder but absent from strategy state. A batch has the same problem when a pane returns from its own hook, even though it handles a later pane returning from an earlier pane's hook.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/participants.ts, src/container-host/strategy-calls.ts
- size: design
- cause: A returning pane can land while its departure hook is still computing the source state.
- confidence: sure

## Rehome can take a pane from a replacement for the source group
- where: src/store/lifecycle.ts:283 (unregisterNode)
- scenario: During binding teardown, an owned child's depart hook saves a surviving pane by moving it out, unregisters the old source group, registers a new group under the same ID, and puts the survivor in that new group. The outer teardown still recognizes the original pane and matches its parent by ID alone, so it moves it out of the replacement group to the old group's rehome destination. The check that the source group was replaced only runs after this transfer.
- evidence: read
- severity: low
- size: line
- cause: The source registration is checked after rehoming its apparent children.
- confidence: sure

## Focus refuses a surviving pane registered under the departing pane's ID
- where: src/store/focus/succession.ts:20 (isDeparting)
- scenario: A pane's depart hook unregisters the old record and registers its replacement using the same ID, as in src/store.participants.test.ts. If the hook also shows and focuses that replacement, focusNode silently refuses it because the outer removal still lists the old ID as departing. The new record survives the removal and should be eligible for focus.
- evidence: read
- severity: low
- fix: src/store/core.ts, src/store/lifecycle.ts
- size: design
- cause: Departure scopes identify records by ID without their registration identity.
- confidence: sure

## A batch can pass an old strategy's layout to its replacement's depart hook
- where: src/store/move/move-nodes.ts:140 (moveNodes)
- scenario: Move two panes out of a hosted container. The first pane's depart hook switches that container's strategy and initializes the new strategy's state. When the batch processes the second pane it calls the new strategy's depart hook with the old strategy's projected items and options, because the departure layout is cached by host and the host stayed mounted. A wrapper can consequently project the old row using the wrong options, or a custom strategy can throw on those options.
- evidence: read
- severity: low
- fix: src/store/participants.ts, src/container-host/strategy-calls.ts
- size: function
- cause: Captured departure geometry is associated with a host but lacks a strategy installation check.
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/installation.ts
src/store/lifecycle.ts
src/store/locks.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 7 findings, files read: 10 -->
