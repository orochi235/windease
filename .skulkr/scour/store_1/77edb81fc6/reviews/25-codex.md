## Redirecting a strategy change can suppress its state-reset event
- where: src/store/container.ts:149 (setStrategy)
- scenario: A container starts on strip with saved state. A synchronous strategyChanged listener redirects grid to stack before grid initializes state. The strip state is cleared, but the nested switch sees undefined and schedules no reset, and the outer reset skips its event because stack is now current. A stateChanged subscriber never hears that the saved state was cleared.
- evidence: read
- severity: medium
- size: function
- cause: strategy reset delivery depends on the intermediate strategy still being current
- confidence: sure

## An in-flight state write can survive replacement of its container
- where: src/store/container.ts:114 (setContainerState)
- scenario: A strategyChanged listener initializes the new strategy's state. The pending reset is reported first, and its stateChanged listener removes the empty container and promotes the same node again with the same strategy ID. The original setter writes its initialization into the replacement container because the node's lifecycle and the strategy ID both still match.
- evidence: read
- severity: low
- size: function
- cause: lifecycle and strategy ID don't identify a container installation
- confidence: sure

## Nested focus transactions can end before their focus events
- where: src/store/focus/focus.ts:194 (observeFocus)
- scenario: A node.transitioned listener redirects a newly focused pane inside store.transact with a label. Both focus transitions happen in truth while the nested transaction is open, but their events join the outer focus notification queue and arrive after transaction.end. A history listener that brackets event-driven pushes with the documented transaction events receives the redirected focus changes outside their transaction.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/core.ts
- size: design
- cause: focus notifications drain after nested transaction boundaries
- confidence: sure

## A hidden first arrival prevents a batch from activating a visible tab
- where: src/store/move/move-nodes.ts:196 (moveNodes)
- scenario: Send two panes in source order to a stack configured with show: 'dropped'. The first pane is hidden and the second is visible. The batch tries only the first pane, which showArrival skips, so the stack stays on its old tab. A visible arrival should be eligible for activation even when an earlier arrival is hidden.
- evidence: read
- severity: medium
- size: line
- cause: the batch selects an arrival before checking whether it can be shown
- confidence: sure

## Moves expose stale pin indices in the source container
- where: src/store/move/move-node.ts:95 (moveOne)
- scenario: The source order is [A, B, C], with C pinned at index 2. Move A to another container and read the source from a claiming or node.moved listener. The order is already [B, C], but C still reports pin 2, which is outside the order. The batch path exposes the same mismatch. Both paths settle target pins before observers run and defer source pins until after the move notifications.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: source order is changed before its dependent pin slots are repaired
- confidence: sure

## Moves can strand panes under a destroyed destination
- where: src/store/move/move-node.ts:59 (moveOne)
- scenario: Destroy a container through its lifecycle machine and leave its record registered, a sequence covered by the store's structural observer tests. Both moveNode and moveNodes accept that record as a destination, although registerNode rejects adding a child there. Rehoming into that destination also succeeds. The transferred pane can no longer render there, and serialize skips the destroyed destination and its entire subtree.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts, src/store/lifecycle.ts
- size: function
- cause: move and rehome destination validation omits terminal lifecycle state
- confidence: sure

## A raise discovered during blur starts history after focus has already changed
- where: src/store/focus/focus.ts:37 (focusNode)
- scenario: A is focused and B is already last in a raise-on-focus container. A's blur listener raises A, placing B behind it. Focusing B blurs A and runs that reorder before opening the raise transaction, then focuses and raises B inside it. A snapshot taken at transaction.begin has no focused pane, so undoing the focus-and-raise step cannot restore focus to A.
- evidence: read
- severity: medium
- size: function
- cause: the initial blur happens outside the transaction when no raise was predicted
- confidence: sure

## A directly destroyed arrival can replace a stack's active tab
- where: src/store/move/move-node.ts:132 (moveOne)
- scenario: A host's synchronous node.moved listener ends the incoming pane's lifecycle with lifecycle.send('destroy'). This leaves the destroyed record registered. Arrival processing then picks it as activeId in a show: 'dropped' stack because showArrival only excludes hidden records. If the previously active tab was the second of two surviving tabs, the stack falls back to the first instead of keeping the prior selection. The same problem affects the batch path.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: line
- cause: arrival visibility guard omits destroyed nodes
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
