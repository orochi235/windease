## Moves can attach live panes to a destroyed container
- where: src/store/move/move-node.ts:55 (moveOne), src/store/move/move-nodes.ts:29 (moveNodes)
- scenario: Destroy a target container through its public lifecycle machine, which leaves its record in the store until unregister. Moving a visible pane from another root into that target succeeds and strands the pane under a terminal container. Registration into the same target refuses, and moves should also reject it before changing either parent.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: destination validation checks capability but skips lifecycle
- confidence: sure

## A hidden first arrival prevents a visible batch from activating a destination tab
- where: src/store/move/move-nodes.ts:196 (moveNodes)
- scenario: Move two siblings in source order into a stack with an existing active tab and show set to dropped. The first moved sibling is hidden and the second is visible. The only showArrival call is for the hidden sibling, so the old active tab stays selected and neither arrival is shown. Moving the visible sibling alone activates it. The batch should choose its first eligible arrival.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first crossing member selected before checking arrival eligibility
- confidence: sure

## Switching strategies twice from a listener loses the original state reset event
- where: src/store/container.ts:150 (setStrategy)
- scenario: A container with strategy A holds state S. A strategyChanged listener redirects a switch to B immediately to strategy C. The first switch clears S, the second has no state to reset, and the first reset callback suppresses itself because the live strategy is now C. A stateChanged subscriber never receives S to undefined even though the state was discarded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deferred reset report tied to the intermediate strategy ID
- confidence: sure

## A throttled reorder can publish the new order with the old grid cell
- where: src/store/move/reorder.ts:79 (applyReorder)
- scenario: In a throttled store with stagger batch 1, reorder an unpinned grid child that has a placement.cell. The parent and child are separately marked dirty. The parent can publish its new order one wave before the child publishes the cell removal, so the rendered grid still puts the child in its old cell for that wave. The two records should publish together.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: publication hold defers explicit flushes but does not group reorder and placement records
- confidence: sure

## Claiming and moved listeners see stale source pin slots
- where: src/store/move/move-node.ts:108 (moveOne), src/store/move/move-nodes.ts:133 (moveNodes)
- scenario: A source has three children in order A, B, C, with C pinned at 2. Move A to another container. A claiming or node.moved listener sees source childOrder B, C while C still reports pinned at 2, a slot that no longer exists. These notifications should see the pin clamped to 1 along with the completed move.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: destination pins settle before claiming while source pins settle after move reports
- confidence: sure

## A claiming listener's destination cell is erased by the rest of the move
- where: src/store/move/move-node.ts:116 (moveOne), src/store/move/move-nodes.ts:148 (moveNodes)
- scenario: A host listens for the claiming transition and calls patchPlacement with a destination grid cell for the arriving pane. Both parent links already point to the destination, but the following releaseCell deletes the cell the listener just installed. The automatic clear should remove the carried source cell and preserve the listener's destination assignment, as indexed reorder preserves a replacement cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell cleanup runs after claiming and does not distinguish old and new cell values
- confidence: sure

## Batch reorder events can combine an outer starting index with a listener's later order
- where: src/store/move/move-nodes.ts:155 (moveNodes)
- scenario: With A, B, C, D in one container, moveNodes([A, B], parent, 2) installs C, D, A, B. The first node.reordered listener changes the order to C, D, B, A with setChildOrder. After the nested operation reports B moving from 3 to 2, the outer operation reports B moving from 1 to 2, a transition that neither edit performed. The original batch should report its own order version, or stop reporting it once replaced, as setChildOrder does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event loop combines captured source indices with a live order reread
- confidence: sure

## Reentrant focus transitions can reach listeners after their transaction ends
- where: src/store/focus/focus.ts:208 (withFocusNotifications)
- scenario: A node.transitioned listener for A gaining focus calls store.transact(() => store.focusNode(B), 'redirect'). The transaction emits begin and end while the focus handoff notices are still queued behind A's notice. A history subscriber that uses the transaction events to group focus mutation events sees A's blur and B's focus outside the transaction that made them.
- evidence: read
- severity: low
- fix: src/store/core.ts
- size: design
- cause: the outer focus notification queue outlives nested transaction boundaries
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
