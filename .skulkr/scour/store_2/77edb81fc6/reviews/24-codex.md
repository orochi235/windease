## Arrival activation overwrites a tab selected by a claiming listener
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: Move a visible pane into a stack with `show: 'dropped'` and two existing tabs. A `node.transitioned` listener selects the other existing tab when the arriving pane enters `claiming`. Both move paths capture the selection guard after that write, so they activate the arrival anyway. The same selection made by a `node.moved` listener is preserved.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: selection guard starts after arrival callbacks
- confidence: sure

## Reasserting a pinned pane's slot drops later reorder events
- where: src/store/move/order.ts:22 (emitOrderChanges)
- scenario: With order `[A, B, C, D]` and A pinned at 0, call `setChildOrder(parent, [A, D, C, B])`. In the reorder event for D, call `reorderInParent(A, 0)` to reassert the pin. That call installs a fresh array with the same order and emits no reorder of its own. The outer loop stops on the array identity check, so B's move from 1 to 3 is never reported even though it holds.
- evidence: read
- severity: low
- fix: src/store/move/reorder.ts
- size: function
- cause: a no-op pinned reorder replaces the order array
- confidence: sure

## Rehome teardown can destroy an owned pane and then fail to evacuate its siblings
- where: src/store/lifecycle.ts:217 (unregisterNode)
- scenario: Unmount a React zone with `rehome`, a JSX-owned child, and a pane dragged in from elsewhere. The binding supplies the owned child through `DESTROY_BEFORE_REHOME`. If the dragged-in pane's releasing listener destroys the rehome target through its lifecycle machine, `moveNodes` throws after the owned child has already been destroyed. The source zone and dragged-in pane survive the failed unmount, and the removed child cannot be restored by the transaction.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/transit.ts
- size: design
- cause: irreversible removal precedes release callbacks that can invalidate rehome
- confidence: sure

## A successor policy can leave focus on a pane it moves into a hidden container
- where: src/store/focus/succession.ts:81 (succeedFocus)
- scenario: Hide a group whose child holds focus. The successor policy moves that child into a different, already hidden group and returns the ID of an available visible pane. The early return sees that the focused child left the original group and skips succession, leaving focus in the hidden destination. The corresponding path after a blur callback checks whether the moved pane can actually be shown before restoring it.
- evidence: read
- severity: medium
- size: function
- cause: leaving the original scope is treated as proof of visibility
- confidence: sure

## A wrapper's arrival overrides an explicit reassertion of its parent's selected tab
- where: src/store/lifecycle.ts:284 (registerVisibleWrapper)
- scenario: A stack with `show: 'dropped'` displays A. Split two other panes to create a wrapper in that stack, and reassert A with `setActiveChild` from the wrapper's registration listener. The delayed arrival activation checks only whether the value of `activeId` changed, so it selects the wrapper even though the host explicitly selected A during the operation.
- evidence: read
- severity: medium
- size: line
- cause: the guard compares the selected ID rather than tracking selection writes
- confidence: sure

## An automatic unsplit can throw after the requested removal has already succeeded
- where: src/store/lifecycle.ts:237 (unregisterNode)
- scenario: A visible root has an `autoUnsplit` group containing A and B. Unregister A. During the automatic promotion of B, its transit release subscriber destroys the root through its lifecycle machine. The nested move rejects the now-destroyed destination and coalescing propagates the exception. A has already been deleted, so the caller sees a failed removal with A gone. Single and batch moves out of the same kind of group also invoke coalescing after committing the transfer.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: an invalidated automatic promotion propagates through the committed operation
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts

<!-- done: 6 findings, files read: 7 -->
