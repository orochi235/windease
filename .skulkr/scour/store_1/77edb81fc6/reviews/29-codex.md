## Switching strategies twice synchronously can suppress the state reset event
- where: src/store/container.ts:149 (setStrategy)
- scenario: A container uses strategy A with persisted state. A strategyChanged listener responds to A → B by switching B → C. The inner switch sees undefined state and stages no reset. The outer switch suppresses its reset because the current strategy is C, so observers of stateChanged never hear that A's state was cleared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred reset tied to the intermediate strategy ID
- confidence: sure

## Moves can place live panes under a destroyed container
- where: src/store/move/move-node.ts:58 (moveOne), src/store/move/move-nodes.ts:28 (moveNodes)
- scenario: A host destroys a container through its exposed lifecycle machine, leaving the record registered as in src/store.structural-observers.test.ts. Moving a visible pane from another container into that record succeeds. The pane now has a terminal parent that cannot be shown again. Registering a child directly under that same parent is rejected.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: destination validation checks capability but omits terminal lifecycle state
- confidence: sure

## A hidden first pane prevents a visible batch arrival from activating its tab
- where: src/store/move/move-nodes.ts:196 (moveNodes)
- scenario: Move two panes into a stack with show: 'dropped', where the first pane in source order is hidden and the second is visible. Only the first arrival is offered to showArrival, which skips it. The previous tab stays selected even though the second pane arrived and is eligible to show.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selects the first crossing node before checking its visibility
- confidence: sure

## A tab closed by its activation listener is unregistered without a registration event
- where: src/store/lifecycle.ts:130 (registerSnapshotNode)
- scenario: Register a pane into an already populated stack with show: 'dropped'. A container.configChanged listener rejects the newly selected tab by calling unregisterNode for that ID. The removal emits node.unregistered, then the outer registration skips node.registered because the record is gone. A listener that maintains registered nodes from the two events gets a removal without its matching registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synchronous arrival notification runs before registration is announced
- confidence: sure

## A reentrant focus raise emits its focus transition after the transaction closes
- where: src/store/focus/focus.ts:209 (withFocusNotifications)
- scenario: A node.transitioned listener redirects focus to a pane that has siblings above it in a desktop container with raise: 'focus'. The nested focusNode call emits transaction.begin, node.reordered and transaction.end synchronously. Its focus transition stays in the outer notification queue and arrives after transaction.end. A history or event consumer bracketing mutations on the transaction pair observes the reorder inside the transaction and the focus change outside it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus notification queue outlives reentrant raise transaction
- confidence: sure

## A successor made unusable by a blur listener leaves focus empty despite an available pane
- where: src/store/focus/succession.ts:72 (succeedFocus)
- scenario: A successor policy selects visible pane B when focused pane A is hidden. A's blur listener hides B, with visible pane C still available. The code revalidates B and discards it, but skips the built-in choice because the policy originally selected an ID. It emits a null successor even though the policy did not refuse and C can receive focus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback after revalidation runs only for an initially deferred choice
- confidence: sure

## Claim and move listeners see a source pin pointing outside the source order
- where: src/store/move/move-node.ts:113 (moveOne), src/store/move/move-nodes.ts:138 (moveNodes)
- scenario: The source contains A followed by B, and B is pinned at index 1. Moving A to another container installs the source order [B] before emitting claiming and node.moved. Both callbacks can read B's truth pin as 1 even though B is already at index 0 and slot 1 no longer exists. The source is repaired only after the move events.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: source pin repair follows the synchronous move notifications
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
