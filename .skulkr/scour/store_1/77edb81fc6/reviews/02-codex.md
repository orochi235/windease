## Focus succession can throw after hiding a node
- where: src/store/focus/succession.ts:40 (succeedFocus)
- scenario: Focus tab A, then hide it with B as its next visible sibling. A synchronous blur listener closes B when A blurs. The successor was resolved before that listener ran, so focusNode(B) throws NodeNotFoundError after A has been hidden. Destroying A follows the same path and can abort the removal after changing focus and closing B. Succession should choose from the live tree after the blur or honor any focus the listener established.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successor selected before synchronous blur observers
- confidence: sure

## An interrupted focus request still raises the abandoned target
- where: src/store/focus/focus.ts:30 (focusNode)
- scenario: In a desktop with raise: 'focus', a synchronous listener forwards focus from B to C on B's focused transition, following the pattern tested in src/store.test.ts. The nested operation focuses and raises C, then the outer request raises B above C. If the listener closes or moves B instead, the old raise passes a nonmember to placeRespectingPins and throws after the focus mutation. Raises should use the final focus and live parent path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: precomputed raises run after focus was redirected
- confidence: sure

## Focus succession accepts a visible leaf in a hidden branch
- where: src/store/focus/succession.ts:36 (succeedFocus)
- scenario: A successor policy returns a visible panel inside a different hidden group when the focused tab closes. isFocusable checks the panel's own lifecycle only, so the store accepts the choice and focuses a panel the grouping prevents from rendering. The unusable policy answer should defer to the built-in choice. The same visibility check can admit a remembered panel inside a hidden group.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: focus eligibility ignores ancestor visibility
- confidence: sure

## A synchronous move observer can leave a node in two containers
- where: src/store/move/move-node.ts:61 (moveNode)
- scenario: Move a panel from A to B. A listener for the panel's releasing transition redirects it to C with moveNode. The nested move puts it in C and changes its membership, but the original move resumes with its saved source A and inserts it into B as well. Both child orders retain the panel while membership points only to B. The in-flight move must prevent or safely serialize a second move of that panel.
- evidence: read
- severity: high
- fix: src/store/move/move-nodes.ts
- size: design
- cause: synchronous transit observers can reenter an in-flight move
- confidence: sure

## A batch can put a deleted tab in the destination's child order
- where: src/store/move/move-nodes.ts:100 (moveNodes)
- scenario: Move two tabs from A to B and let a releasing listener close one tab through unregisterNode. moveNodes still splices its saved ordered array into B after unregisterNode deletes the record. B then contains an ID absent from the store. The batch must reject or account for structural changes to its participants before publishing the target order.
- evidence: read
- severity: high
- fix: src/store/move/move-node.ts, src/store/lifecycle.ts
- size: design
- cause: batch continues with saved participants after synchronous mutation
- confidence: sure

## A child registered by a stack's registration listener takes over its declared active tab
- where: src/store/lifecycle.ts:71 (registerSnapshotNode)
- scenario: Register a stack configured with show: 'dropped' and activeId B. A node.registered listener creates child A while handling the stack registration, then B is registered later in the same synchronous task. A is treated as a drop because the stack is only marked as populating after its registration event returns, and B's registration then leaves A active. Both children are part of initial population, so the declared B should stay active.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: population marker installed after registration observers
- confidence: sure

## Focusing another panel leaves an empty-ID panel focused
- where: src/store/focus/focus.ts:95 (focusInner)
- scenario: Register a focusable panel with asNodeId(''), which is the supported ID form exercised in src/move.test.ts, and focus it, then focus panel B. The empty focusedId skips the blur guard, leaving both focus machines focused. blurAll also skips the empty ID, so hiding that panel can leave focus on it. Treat null as the absence of focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: truthiness checks conflate a valid ID with no focus
- confidence: sure

## Empty-ID ancestors skip stack fallback and automatic cleanup
- where: src/store/lifecycle.ts:145 (hideNode)
- scenario: Use asNodeId('') for a stack with visible tabs A, B and C, activeId B, and fallback: 'next'. Hide B. The fallback branch is skipped, leaving activeId B and displaying A instead of C. Unregistering under the same parent ID also skips pin repair and coalescing, so a pin can refer to an index outside childOrder after a sibling leaves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parent ID checked by truthiness
- confidence: sure

## The batch insertion splits a run even when an adjacent slot pair exists
- where: src/store/move/move-nodes.ts:138 (moveNodes)
- scenario: In child order [A, B, C, D, P, E], pin P at index 4 and call moveNodes([A, B], parent, 3). The helper lands A and B at 3 and 5, splitting them around P, even though 2 and 3 are adjacent and available. The public moveNodes contract calls for a run on consecutive slots.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: pin routing tries noncontiguous free slots before earlier contiguous slots
- confidence: sure

## A direct child-order change can leave a warmed layout stale until publication
- where: src/store/move/reorder.ts:114 (setChildOrder)
- scenario: Read a ContainerHost layout for an unpinned strip containing A then B, call setChildOrder with B then A, and immediately read the host again. The order setter emits no synchronous event, so the host's invalidation path only sees it on a later store subscription tick and returns the old positions in the meantime. reorderInParent synchronously invalidates the same host through node.reordered.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/container-host/wire.ts
- size: function
- cause: bulk reorder omits a synchronous change event
- confidence: sure

## An async transaction callback closes its history step before its work finishes
- where: src/store/core.ts:119 (transact)
- scenario: A host uses the documented history event pair and passes an async callback to transact to patch metadata before awaiting a save and patch placement after the save. TypeScript accepts the async callback as () => void. transaction.end fires at the first await, so later mutations escape the history step and an async rejection never reports threw. The API should reject async callbacks in its type or support their completion explicitly.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: void callback type accepts promises that the implementation discards
- confidence: sure

## A cascade can leave an orphan registered by a removal listener
- where: src/store/lifecycle.ts:183 (unregisterNodeInner)
- scenario: Destroy a group with one editor tab. A node.unregistered listener that inserts a placeholder when the final editor closes registers it under the still-present group. The cascade uses the descendant list captured before the listener, so it deletes the group and leaves the placeholder in the store pointing to a missing parent. The removal must prevent children from being registered into its departing subtree or account for those children before deleting the parent.
- evidence: read
- severity: high
- fix:
- size: design
- cause: cascade observers can add children after descendant collection
- confidence: sure

## Turning pinning off can unpin a child after it has left the container
- where: src/store/container.ts:175 (setAllowsPinning)
- scenario: Disable pinning in A. A container.allowsPinningChanged listener moves pinned tab P from A to a pin-enabled B while adapting the layout. The move carries P's pin and adjusts it to the destination slot, then the original operation clears it using A's old child order. The policy change should finish clearing A's pins before observers act on it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: policy event fires before pin cleanup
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

<!-- done: 13 findings, files read: 10 -->
