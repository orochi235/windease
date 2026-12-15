## A nested strategy switch can swallow the state reset event
- where: src/store/container.ts:151 (setStrategy)
- scenario: A container has state under strategy A. A listener for the A-to-B strategy change immediately redirects to C. A's state has been cleared, but the nested switch sees undefined and queues no reset, then the outer reset sees C and suppresses its event. A state observer never hears that the value it cached was removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reset delivery depends on the final strategy id
- confidence: sure

## Reopening a pane during its focus blur still transfers focus away
- where: src/store/focus/succession.ts:66 (succeedFocus)
- scenario: Focus A with B visible beside it. When A's focus transition to blurred fires, a listener calls showNode(A), for example after a synchronous close confirmation refuses the hide. The code checks whether A is still hidden before blurAll but never checks again after that callback. It selects B even though A is visible again and the hide was reversed.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: departure state is revalidated before the blur callback only
- confidence: sure

## Unregister observers can read a child order with mismatched pins
- where: src/store/lifecycle.ts:268 (unregisterSubtree)
- scenario: A parent holds [A, B, C], with B pinned at 1. Unregister A. During A's destroyed transition the parent order already reads [B, C], while getPinnedIndex(B) still returns 1. The pin repair runs only after the transition and removal, so a synchronous observer sees B at index 0 in the same state that advertises its pin at index 1.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: child detachment is observable before source pin repair
- confidence: sure

## Moves can place live children under a destroyed container
- where: src/store/move/move-node.ts:55 (moveOne)
- scenario: A caller destroys a destination with destination.lifecycle.send('destroy'), leaving its record in the store. Moving a visible pane from another container into that destination succeeds because the destination still has a container capability. The pane disappears from layout and from serialize(store), which omits the destroyed subtree. Registration already rejects the same destroyed parent, and a move should also refuse before detaching the pane.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/lifecycle.ts
- size: function
- cause: destination validation ignores terminal lifecycle state
- confidence: sure

## Claim observers see stale pin indexes in the source container
- where: src/store/move/move-node.ts:113 (moveOne)
- scenario: With source order [A, B, C] and B pinned at 1, move A across parents. A's claiming and moved observers read source order [B, C] with B still reporting a pin at 1. The destination pins are repaired before those events, but the source repair waits until settle, so the two sides of the same move expose different guarantees.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: source pin repair is deferred past the move notifications
- confidence: sure

## A hidden first arrival prevents a batch from activating any tab
- where: src/store/move/move-nodes.ts:196 (moveNodes)
- scenario: A source contains hidden A followed by visible B. Move both into a stack with show: 'dropped' and an existing active tab. The batch offers only A to showArrival, which skips it because it is hidden. The old tab stays active even though B arrived and could be shown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrival selection runs before filtering for eligibility
- confidence: sure

## A destroyed arrival can replace a stack's active tab
- where: src/store/move/move-node.ts:132 (moveOne)
- scenario: Move A into a stack with show: 'dropped' and active tab C, where B is the first live child. A node.moved listener calls A's lifecycle.send('destroy'). The later arrival hook still writes A as active because it checks for hidden only. A cannot render, so the stack displays B instead of preserving C.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: line
- cause: arrival eligibility accepts terminal lifecycle state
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

<!-- done: 7 findings, files read: 10 -->
