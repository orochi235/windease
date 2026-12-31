## A cascade can destroy a pane that a focus-handoff callback moved out
- where: src/store/lifecycle.ts:447 (unregisterSubtree)
- scenario: A group being unregistered contains focused pane A. Focus passes to a sibling outside the group and raises it in a floating container. A controlled placement callback invoked by that raise moves A to another root. The cascade checked A's ancestry before the handoff, then detaches A from its new parent and destroys it. A pane moved out of the subtree during the cascade should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestry checked before a synchronous callback
- confidence: sure

## A cascade can destroy a pane locked by the focus-handoff callback
- where: src/store/lifecycle.ts:446 (unregisterSubtree)
- scenario: Unregister a group with focused child A and no destroy locks. The successor outside the group raises in a floating container, and a controlled placement callback takes a destroy lock on A. The cascade already checked A's lock and deletes it anyway. A destroy refusal acquired before detaching A should roll back the unregister, as it does when a previous child's departure hook takes the lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destroy lock checked before a synchronous callback
- confidence: sure

## Unregister can leave an ancestor remembering a removed pane
- where: src/store/lifecycle.ts:524 (detachAndRemove)
- scenario: Root R remembers a previously focused pane A inside group G. After blurring A, unregister it. G's departure hook unregisters G itself. A is already absent from G's child order, so the nested removal does not visit A, and A's later cleanup cannot follow G to R. R retains A as its last focused descendant. Registering a new visible pane with ID A elsewhere under R makes that new pane look like R's remembered focus even though it has never held focus.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts
- size: function
- cause: remembered-focus cleanup follows ancestry after hooks can remove it
- confidence: sure

## A removal can skip fallback in the stack its focus-handoff callback moves the pane into
- where: src/store/lifecycle.ts:461 (unregisterSubtree)
- scenario: Unregister focused tab A. Its successor raises in a floating container, and a controlled placement callback moves A to the end of a different stack with tabs X, Y, Z and config `{ show: 'dropped', fallback: 'prev' }`. The move selects A there. Unregister then detaches A from the new stack without running that stack's fallback. Its config still names A and it displays X instead of Z.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack handoff uses the parent from before the focus callback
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

<!-- done: 4 findings, files read: 10 -->
