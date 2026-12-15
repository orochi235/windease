## A focus transition listener cannot flush the focus change it just received
- where: src/store/focus/focus.ts:164 (observeFocus)
- scenario: In a throttled store, publish a visible blurred panel, then focus it. A `node.transitioned` listener calls `flushNow()` on the focus event to synchronize a keyboard gesture. The panel has no dirty entry yet, so the flush leaves its published machine blurred and `focusedId` null. The focus transition should be available when the explicit flush returns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus event emitted before marking the transitioned record dirty
- confidence: sure

## A pending listener can publish cleared pins with the old pinning policy
- where: src/store/container.ts:221 (setAllowsPinning)
- scenario: Publish a container with two pinned children under a throttle. A `throttle.pending` listener flushes when the first child's pin becomes pending. Calling `setAllowsPinning(parent, false)` publishes that child's cleared pin before the second child and the parent have been marked or joined. Publication subscribers can observe half of the policy change even though truth has already applied the whole change.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts, src/throttle/publisher/mark.ts
- size: function
- cause: synchronous pending notification before the publication group is complete
- confidence: sure

## A focus handoff stops when the first candidate disappears during blur
- where: src/store/focus/succession.ts:45 (succeedFocus)
- scenario: A, B and C are visible focusable siblings in order with A focused. A synchronous blur listener hides B, for example when leaving a pane also closes its companion. Calling `hideNode(A)` chooses B before blurring, rejects B after the listener runs, and emits a null successor although C is still visible and eligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate invalidation without recomputing the fallback
- confidence: sure

## A direct lifecycle destroy leaves a dead node registered and focused
- where: src/store/lifecycle.ts:84 (registerSnapshotNode)
- scenario: On a visible focused panel, send the documented terminal event through `panel.lifecycle.send('destroy')`. The machine accepts it but the store observer ignores it, leaving the terminal panel in the parent's child order and keeping its id focused. It cannot be shown again, and the same id cannot be registered until manually unregistered. The public machine and store need to agree on who owns destruction.
- evidence: read
- severity: medium
- fix: src/node.ts, src/machines/lifecycle.ts
- size: design
- cause: all destroy transitions are treated as internal unregister transitions
- confidence: sure

## Moving a tab uses the source order from before release callbacks
- where: src/store/move/move-node.ts:144 (moveOne)
- scenario: An active A in stack order [A, B, C] moves out of a stack with `fallback: 'next'`. A synchronous releasing listener uses `setChildOrder` to put C immediately after A, producing [A, C, B] before A is removed. The move selects B using the old order and reports the old source index if the listener also moved A. Fallback and the move event should describe the arrangement from which A actually departed.
- evidence: read
- severity: low
- fix: src/store/move/move-nodes.ts
- size: function
- cause: source order captured before synchronous transit callbacks
- confidence: sure

## A batch move can overwrite a newer ordering made at transaction start
- where: src/store/move/move-nodes.ts:85 (moveNodes)
- scenario: Move A and B from the same parent into a dock. A `transaction.begin` listener responding to the dock command sorts the source with `setChildOrder`, placing B before A. The move still inserts A before B and reports the old source indexes. The operation should use the committed source order at the point it removes the run or refuse the intervening reorder.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source ordering and event indexes snapshotted before the transaction begins
- confidence: sure

## A direct reorder can publish a new child order while its pin still names the old slot
- where: src/store/move/reorder.ts:66 (reorderInParent)
- scenario: Publish pinned A at index 0 beside B in a throttled store. Hide A under lifecycle dwell, then reorder A to index 1. The reorder explicitly bypasses the parent's gate but marks the changed pin through the child's existing dwell and never joins their publication entries. During the gate the published order is [B, A] while A still advertises pin 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent and changed pin are published independently
- confidence: sure

## A reorder can write a negative pin into a different parent
- where: src/store/move/reorder.ts:67 (reorderInParent)
- scenario: With a throttle and a clean source parent, reorder a pinned panel. A synchronous `throttle.pending` listener on the source moves that panel into another pin-enabled container. After the listener returns, the outer reorder looks for the panel in its old parent, gets -1 and assigns that value as the panel's pin in its new parent. The destination's pin should remain at the slot negotiated by the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: old parent reused after a synchronous callback can reparent the child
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
