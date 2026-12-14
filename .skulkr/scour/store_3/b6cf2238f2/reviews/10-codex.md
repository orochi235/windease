## Stacking onto an unpinned grid child can discard its assigned cell
- where: src/store/wrap.ts:179 (stackNodes)
- scenario: Put two visible children in a grid, assign the first child a specific cell with patchPlacement, then stack the second onto the first. The wrapper is appended with the target's cell, but its reorder into the first slot clears that cell. The stack flows into the grid instead of occupying the cell it inherited. splitInto preserves the cell on the corresponding reorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial wrapper placement uses a reorder that releases the cell
- confidence: sure

## A registration listener can leave a partially built stack or split behind
- where: src/store/wrap.ts:163 (stackNodes)
- scenario: Subscribe to node.registered and apply lock.move to the source when its new group is registered, for example when an app switches a pane to read-only as the layout changes. The preflight has already passed. The wrapper is registered and shown, and for an unrelated source with edge end the target is already moved into it, before moveNode rejects the source. The transaction leaves the incomplete wrapper and target move in place.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: mutable move permissions between wrap preflight and the two child moves
- confidence: sure

## A newly stacked descendant can be hidden behind the enclosing target tab
- where: src/store/wrap.ts:176 (stackNodes)
- scenario: Stack a pane onto its current parent, an ordinary container with no automatic pruning or unsplit, using new stack config { show: 'dropped' }. The wrapper seeds activeId to the dragged pane, then the descendant-safe move order lands the pane before its former parent. The second arrival selects the former parent and hides the pane just dragged, contrary to the new stack's intended selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper fill is treated as two independent dropped-tab arrivals
- confidence: sure

## A pinned descendant can reverse the requested split edge
- where: src/store/wrap.ts:281 (moveIntoWrapper)
- scenario: Pin a pane in a group with automatic cleanup disabled, then split it onto that group with edge: 'end'. The helper moves the pane first to keep its target alive. Its carried pin holds index 0 in the wrapper, so moving the former parent in at index 0 routes around the pin and puts the parent second. The later unpin leaves the order reversed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the source's old parent pin participates in wrapper insertion
- confidence: sure

## A turn-completion listener cannot flush the final angle immediately
- where: src/store/turn.ts:104 (commitTurn)
- scenario: Use a throttled store, publish the last intermediate frame, and call flushNow from the node.hintsChanged listener for the completed turn. The completion already changed truth but has not marked the node dirty, so flushNow returns with getNode still reporting the intermediate angle. The final angle is queued only after the listener returns.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: final-frame dirty marking follows the synchronous commit event
- confidence: sure

## New wrappers can pull a target back to the parent it just left
- where: src/store/wrap.ts:232 (splitInto)
- scenario: Start a stack or split targeting a child of a strip. In a transaction.begin listener for that operation, move the target to another strip, as the existing-stack observer test does with tabs. The new-wrapper path still creates the group using the previous parent, order and placement, then moves the target out of its new strip into the stale slot. The existing-stack path detects the departed target and refuses the operation before writing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new-wrapper paths retain preflight topology across the begin event
- confidence: sure

## Files read
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
