## Removing a container can report a lock change after the node is gone
- where: src/store/container.ts:168 (removeContainer)
- scenario: Give an empty container only `lock.accept`, then unregister it from a `container.removed` listener. The removed capability clears the last lock, leaving `next.lock` undefined. After unregistering, the guard compares the missing record's optional-chained lock to that same undefined and emits `node.lockChanged` after `node.unregistered`. An event-driven lock index can recreate an entry for the deleted ID.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing record indistinguishable from missing lock
- confidence: sure

## A cascade can report a successor it is about to destroy
- where: src/store/focus/succession.ts:56 (succeedFocus)
- scenario: Focus a pane in a group with another focusable pane, then unregister the group. A blur handler can focus the second pane, such as a host that normally restores focus to a sibling. Succession reports the second pane as the successor. The cascade deletes that pane too and clears focus even when an eligible pane survives outside the group.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: listener-selected focus skips departure-scope validation
- confidence: sure

## A flush requested by a focus transition listener leaves focus unpublished
- where: src/store/focus/focus.ts:165 (observeFocus)
- scenario: With throttling enabled, flush registration for a visible, blurred root pane. Subscribe to `node.transitioned` and call `flushNow()` on a focus transition. The pane is marked dirty only after the listener returns. The flush leaves both the published pane and the published focus index on the old state, and the newly dirty record still waits for normal publication.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: focus event precedes dirty marking of the focus record
- confidence: sure

## Raw lifecycle destruction never reaches the throttled view
- where: src/store/lifecycle.ts:84 (registerSnapshotNode lifecycle subscription)
- scenario: Register and show a pane in a throttled Store, flush it, and call `pane.lifecycle.send('destroy')`, the raw transition exercised before unregister in the structural-observers tests. Calling `flushNow()` while the pane remains registered leaves its published lifecycle visible indefinitely. Truth is destroyed, and the same call is visible immediately in a Store without throttling.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: subscription suppresses all destroy transitions including independent machine sends
- confidence: sure

## A batch move can report a reorder already performed by its begin listener
- where: src/store/move/move-nodes.ts:90 (moveNodes)
- scenario: With order `[a, b, c]`, call `moveNodes([b], parent, 0)`. A `transaction.begin` listener uses `setChildOrder(parent, [b, a, c])` to sync the host's order, emitting the reorder for b. The outer move still uses b's cached source index 1 and emits a second reorder from 1 to 0, though b was already at 0 when the move body began.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: order and indices captured before synchronous begin listeners
- confidence: sure

## A claiming transition exposes an orphan to synchronous truth readers
- where: src/store/move/move-node.ts:104 (moveOne)
- scenario: Move a pane across two containers and serialize the store from the transit `claiming` event. The pane still names the source but its ID is already removed from the source order, and it is absent from the destination order. The snapshot fails hydrate's bidirectional-link validation. Explicit flush deferral under throttling does not protect the truth read used by serialization. The same gap exists in the batch move.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: synchronous claiming notification between source detachment and destination attachment
- confidence: sure

## A placement listener can leave an indexed reorder announcing the wrong slot
- where: src/store/move/reorder.ts:67 (reorderInParent)
- scenario: In a grid ordered `[a, b, c]`, give a a cell and reorder it to index 2. A `node.placementChanged` listener reacting to cell removal restores the controlled order to `[a, b, c]` with `setChildOrder`. The outer reorder then announces a move to index 2 after the restoring reorder events have already run. A consumer applying the events in delivery order ends with the wrong slot.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: final index cached across a synchronous placement notification
- confidence: sure

## A batch reorder reports a pinned child before its pin follows it
- where: src/store/move/move-nodes.ts:170 (moveNodes)
- scenario: Pin a at index 0 in order `[a, b, c]` and call `moveNodes([a], parent, 2)`. The `node.reordered` listener sees a at 2 in the order and a pin index of 0. The batch updates the pin only in settlement, while `reorderInParent(a, 2)` updates it before reporting that same reorder.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: batch reorder events precede pin reconciliation
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 8 findings, files read: 10 -->
