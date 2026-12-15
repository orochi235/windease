## Replacing strategy state from a strategy-change listener hides the reset event
- where: src/store/container.ts:122 (setStrategy)
- scenario: A container has saved state for strategy A. A container.strategyChanged listener initializes strategy B with setContainerState. State listeners receive undefined → B's state but never receive A's state → undefined, even though the store applied both transitions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reset notification depends on state after synchronous listeners run
- confidence: sure

## Nested hides announce the same focus departure twice
- where: src/store/focus/succession.ts:55 (succeedFocus)
- scenario: A focused pane is hidden. Its successor policy hides the pane's still-visible parent to collapse the whole group, then defers to the built-in. Hiding the parent synchronously transfers focus out and emits focus.successor. The original handoff resumes and emits another focus.successor for the same pane, so the announcer reports its departure twice.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pending handoff is not retired when the policy has already completed another handoff
- confidence: sure

## A throttle listener sees a child detached before its destroy transition
- where: src/store/lifecycle.ts:285 (detachAndRemove)
- scenario: In a throttled store, flush a visible child and parent, then unregister the child. A throttle.pending listener on the parent sees an order without the child while the child is still visible and getParentTruth(child) still returns that parent. A synchronous subtree save at that point already drops the live child.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: parent dirty mark emits before teardown completes both sides of the relationship
- confidence: sure

## Throttle listeners observe broken parent links during a move
- where: src/store/move/move-node.ts:94 (moveOne)
- scenario: Flush a throttled store and move a pane between two containers. A throttle.pending listener for the source sees the pane missing from the source order before its parent link changes. In moveNodes it can also see the destination order after its resident members have been removed for reinsertion. A synchronous serialize from these listeners can omit the moving pane.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: order and membership replacements announce pending records before completing the relink
- confidence: sure

## Move events can report a slot already superseded by a placement listener
- where: src/store/move/move-node.ts:116 (moveOne)
- scenario: Move a grid pane with placement.cell to another container. A placementChanged listener restores a controlled destination order with setChildOrder, putting the pane in a different slot. The later node.moved reports the old slot while the destination already lists the pane at the new slot. moveNodes likewise caches the order before placement callbacks and can emit stale move or same-parent reorder indices.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: destination indices are captured before synchronous placement and pin observers
- confidence: sure

## A reorder can publish the new order with the old grid cell
- where: src/store/move/reorder.ts:78 (applyReorder)
- scenario: In a throttled grid, reorder a pane out of a fixed cell. The parent is marked to bypass dwell while the cell clear is published separately. A stagger wave, or a pending focus dwell on the pane, can expose the new order while the pane still occupies its old cell. A same-parent moveNodes can do the same when the pane was clean at the initial join and only becomes dirty when its cell is cleared.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: order and dependent placement are not joined after both are staged
- confidence: sure

## Bulk reorder reports superseded changes after a listener restores controlled order
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Call setChildOrder to reverse three siblings. The first node.reordered listener restores the controlled order with another setChildOrder. The outer call resumes and still reports the remaining indices from the reversed order, even though truth has already returned to the original order.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reorder event loop does not recheck the live order after a synchronous listener
- confidence: sure

## A single move announces a pin in the wrong destination slot
- where: src/store/move/move-node.ts:121 (moveOne)
- scenario: Move a pane pinned at index 0 into index 1 of a container with another pane already pinned at index 0. In node.moved the arriving pane is in slot 1 but getPinnedIndex still returns 0 for both panes. A listener persisting the move records conflicting pins. moveNodes clamps the destination pins before delivering the corresponding event.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: single-node move announces arrival before destination pin repair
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
