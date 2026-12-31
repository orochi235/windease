## A float still writes placement after a departure hook destroys the arriving pane
- where: src/store/move/move-node.ts:146 (moveOne)
- scenario: A float moves a tab into a floatingStrategy container and the source strategy's depart hook calls the tab's lifecycle machine with 'destroy'. The destroyed record still has the floating container as its parent, so the move calls the float placement callback and writes the pane's placement and the container's stored position for it after destruction. The callback should run only for a live arrival.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: arrival identity check omits lifecycle state
- confidence: sure

## Focus succession excludes an auto-prune parent that a departure hook saves
- where: src/store/lifecycle.ts:435 (unregisterSubtree)
- scenario: A focused pane is the sole child of a visible, focusable autoPrune panel. The successor policy returns the parent, and the pane's depart hook takes a destroy lock on that parent. The handoff rejects the policy choice before the hook runs because it projects the parent as removed. Coalescence then honors the lock and leaves the parent visible, but focus has already gone elsewhere or been cleared. The surviving panel should be eligible as the policy's successor.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/store/move/settle.ts
- size: design
- cause: focus handoff uses a coalescence projection before the departure hook settles the tree
- confidence: sure

## Canceling an old drag can overwrite a new strategy's state
- where: src/store/installation.ts:26 (captureContainerInstallation)
- scenario: A headless host captures a seam and dispatches a drag with a DragLog against a custom strategy whose numeric state changes from 1 to 2. The app swaps the container's strategy and initializes its new state to 2, then calls restoreSeam with the old log. The old installation check still passes because the container has the same lifecycle, and the state equality check in cancellation restores 1 over the new strategy's state. The new strategy should keep its initialized value.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: drag state ownership follows the container across strategy replacement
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

<!-- done: 3 findings, files read: 10 -->
