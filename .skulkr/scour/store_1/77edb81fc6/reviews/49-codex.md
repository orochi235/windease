## A policy can queue public store events even though policy side effects are refused
- where: src/store/events.ts:269 (StoreEmitter emission)
- scenario: Give a store a successor policy that calls `store.events.emit('node.unregistered', { id: otherPane })` and then returns undefined. Hide the focused pane. The fabricated unregistration joins the real hide transaction and reaches listeners at commit even though the other pane is still registered. With a ContainerHost watching, its change handler also treats that ID as unregistered and drops its measurement and placement control. The policy emission should be refused like a policy call to request close.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: function
- cause: policy guard checks only the close-request event name
- confidence: sure

## Activating a floating child can switch the tiled stack to a different tab
- where: src/store/container.ts:203 (setActiveChild)
- scenario: Host floatingStrategy(stackStrategy) with tiled tabs A and B in that order, B active, and a separate floating child C. Call setActiveChild(parent, C). C is already floating and is excluded from the stack's inputs, so writing C into the inner activeId silently selects A by the stack's first-tab fallback. Selecting C should leave the tiled selection alone or refuse the selection explicitly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: validates direct membership without checking the effective stack's child filter
- confidence: sure

## A flow raise can give a pane a lower rank than a hidden sibling
- where: src/store/focus/focus.ts:108 (raisedRank)
- scenario: Raise C above A and B in a flow container, then hide C. With A below B, raise A, then show C. A receives rank 1 from B's rank 0, tying C's existing rank 1. As C is later in childOrder, it paints over A. For a raise that actually updates rank, the documented new rank is one above the highest sibling's. A raise of an already top visible pane can still be a no-op.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uses the top visible pane for both the no-op decision and the rank ceiling
- confidence: sure

## Unregistering the top flow pane unnecessarily raises its successor
- where: src/store/focus/focus.ts:139 (raiseIn)
- scenario: In a flow container with raise set to focus and two visible panes A and B in that order, focus B and unregister it. Succession focuses A before B is detached. The flow branch still considers B visible and writes a new rank to A, emitting node.placementChanged even though A already paints above every pane that survives. The focus raise should ignore the departing pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flow branch ignores the focus departure projection
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
<!-- done: 4 findings, files read: 8 -->
