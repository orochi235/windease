## A strategy swap can clear state without emitting its state change
- where: src/store/container.ts:119 (setStrategy)
- scenario: A container has nonempty strip resize state. A synchronous strategyChanged handler redirects a switch to grid to stack instead. The nested swap sees undefined state and emits no stateChanged, and the outer swap suppresses its event because grid is no longer current. A stateChanged subscriber never learns that the resize state was cleared.
- evidence: read
- severity: low
- size: function
- cause: state-clear notification is conditional on the intermediate strategy surviving callbacks
- confidence: sure

## A raw focus handoff can report a focus transition after the target was unregistered
- where: src/store/focus/focus.ts:181 (observeFocus)
- scenario: A is focused and a host sends focus directly to B's registered machine. While adoptFocus blurs A, A's machine subscriber synchronously unregisters B. B is removed and its machine is blurred, but the queued store event for B becoming focused is delivered after node.unregistered. A listener tracking focus from store events can end up with a removed node as the focused one.
- evidence: read
- severity: medium
- size: function
- cause: focus transition delivery is deferred past callbacks that can unregister its node
- confidence: sure

## Registration accepts a parent whose lifecycle has already ended
- where: src/store/lifecycle.ts:60 (registerSnapshotNode)
- scenario: A host sends destroy to a still-registered container's lifecycle and later registers a new child with that container's id. Registration succeeds and links the child under a container that cannot be shown again. Full-store serialization omits that subtree, so the new child disappears on save and reload. Reject the registration before linking it.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: parent validation checks existence and container capability but ignores terminal lifecycle
- confidence: sure

## Destroy listeners see a child whose two parent links disagree
- where: src/store/lifecycle.ts:284 (detachAndRemove)
- scenario: Subscribe to the lifecycle transition of a registered pane, then unregister it. During the synchronous destroy notification getNodeTruth still finds the pane and getParentTruth still returns its former parent, but getChildrenTruth on that parent no longer contains the pane. An observer that walks both links sees a broken tree. Notify with the old links intact or after both links have been removed.
- evidence: read
- severity: low
- size: function
- cause: parent order is edited before synchronous destruction observers run
- confidence: sure

## A single move reports the arriving pane with its old pin index
- where: src/store/move/move-node.ts:124 (moveOne)
- scenario: Move a pane pinned at index 0 into a pin-enabled destination at index 1. A node.moved listener reads toIndex 1 and getPinnedIndex 0 because settle repairs the pin after the event. An equivalent one-node moveNodes call repairs the pin before its move event. Both paths should report the committed destination pin to synchronous listeners.
- evidence: read
- severity: medium
- size: function
- cause: single-move pin repair runs after arrival notification
- confidence: sure

## Hiding a moved tab in its arrival listener still makes it active
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: A show: 'dropped' stack has visible tabs A and B with B selected. A node.moved listener hides incoming tab C. The move then writes C as active anyway, so the strategy falls back to A and takes the user away from B. Keep B selected when C has already been hidden.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: arrival activation ignores lifecycle changes made by move observers
- confidence: sure

## Batch arrivals can report an index that a placement listener has already changed
- where: src/store/move/move-nodes.ts:133 (moveNodes)
- scenario: Move two panes into a destination with an arrivalPlacement size. A node.placementChanged listener uses setChildOrder to sort the destination. The batch emits node.moved with indices from the order saved before those placement callbacks, even though getChildrenTruth already shows the new order. Read the current order when reporting each arrival.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: destination indices are captured before synchronous placement notifications
- confidence: sure

## Whole-order replacement emits stale reorder events after a listener replaces its order
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Change [A, B, C] to [B, C, A]. In B's reorder listener restore [A, B, C], guarded to run once. The outer call continues emitting events that report C and A at the superseded positions after the nested call has reported their restored positions. Stop emitting positions from the superseded order.
- evidence: read
- severity: medium
- size: function
- cause: reorder notification loop does not check whether its committed order is still current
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
