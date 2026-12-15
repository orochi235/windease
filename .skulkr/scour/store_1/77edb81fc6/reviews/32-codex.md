## A strategy state reset listener can install stale state after a strategy round trip
- where: src/store/container.ts:170 (setContainerState)
- scenario: A switch from stack to grid triggers the grid initializer, which calls setContainerState. The pending reset event invokes a listener that switches grid to strip and back to grid. The initializer resumes and installs its stale state into the newly selected grid strategy because the ID and container installation token both match. State intended for the superseded selection should be discarded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy identity check tracks capability replacement only
- confidence: sure

## Nested strategy switches can deliver strategy changes in reverse order
- where: src/store/container.ts:214 (setStrategy)
- scenario: An early container.strategyChanged listener redirects a switch from stack to grid by calling setStrategy for strip, a case covered by src/store.structural-observers.test.ts. A later listener receives grid → strip before stack → grid, so a mirror that applies each event's destination finishes on grid while the store is on strip.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: reentrant delivery overtakes the current strategy event
- confidence: sure

## Stack fallback ignores the visible tab when the configured active ID is stale
- where: src/store/fallback.ts:12 (stackFallback)
- scenario: A stack keeps `activeId: 'closed'` after that tab leaves without fallback, then the host enables `fallback: 'next'`. With visible tabs a, b and c, the strategy shows a. Hide a and the stack displays b by default, but the store never selects b in config. Reopening a takes the user back to a even though the fallback policy should have selected b. The departure caller and the helper both treat the configured ID as authoritative even when it names no visible tab.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: active tab resolved differently for layout and fallback
- confidence: sure

## Hiding a tab can apply fallback to its new stack even though it was never shown there
- where: src/store/lifecycle.ts:112 (registerSnapshotNode lifecycle observer)
- scenario: In a lifecycle transition listener, move a just-hidden tab from its old stack to slot zero of a stack with `fallback: 'next'` and no explicit active ID. The hide handler uses the new membership but passes the old parent's visible state into fallback, which selects the destination's first visible tab explicitly. If the user then reorders a different visible tab into first place, the destination keeps showing the old first tab. The destination never showed the arriving hidden tab and should retain its implicit selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure evaluated against post-listener membership
- confidence: sure

## A nested transaction can publish a refocus before an older queued blur
- where: src/store/core.ts:224 (transact)
- scenario: A is focused. Register B with its focus machine already focused, so registration queues A's blur and then emits node.registered. A registration listener runs store.transact to return focus to A. The nested transaction replaces the active queue and reports A becoming focused before registration drains A's older blur. A focus transition consumer sees A finish blurred while A actually holds focus.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts, src/store/lifecycle.ts
- size: design
- cause: nested transaction replaces a queue with undelivered focus transitions
- confidence: sure

## A raise transaction can leave succession without focus after its candidate is hidden
- where: src/store/focus/succession.ts:101 (succeedFocus)
- scenario: Hide focused A in a raise-on-focus container ordered A, B, C. Succession picks B, and a transaction.begin listener hides B when the raise transaction starts. focusInner correctly refuses to focus the now-hidden B, but succession reports to: null even though visible C remains. The built-in fallback should reconsider the remaining candidate just as it does after blur listeners invalidate its choice.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: candidate is revalidated after blur but not retried after raise begins
- confidence: sure

## Rehome can destroy JSX children before discovering that its destination has been destroyed
- where: src/store/lifecycle.ts:186 (unregisterNode)
- scenario: Unmount a rehoming Zone with a JSX-owned pane and a store-owned pane. The binding supplies the JSX-owned pane in DESTROY_BEFORE_REHOME. A node.unregistered listener for that pane sends destroy to the rehome target's lifecycle, which leaves its record registered. The subsequent moveNodes call rejects the destroyed target after the JSX pane is already gone. Teardown throws and leaves the unmounted Zone and its store-owned pane registered.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/store/move/move-nodes.ts
- size: design
- cause: destination validation and rehome commit straddle child removal notifications
- confidence: sure

## A wrapper destroyed by its show listener remains in the tree after a failed split or stack
- where: src/store/lifecycle.ts:218 (registerVisibleWrapper)
- scenario: During stackNodes or splitInto, a lifecycle transition listener rejects the new group's visible transition by sending destroy to its lifecycle machine. registerVisibleWrapper has already done its survival check, so the caller proceeds to reorder the wrapper or transfer the enclosing tab selection before the move rejects the destroyed destination. The transaction leaves the destroyed wrapper in the parent's order and may leave the parent's active selection pointing at it.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: provisional wrapper validated before its last observer notification
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts

<!-- done: 8 findings, files read: 8 -->
