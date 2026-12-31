## Removing a nonempty tab can skip the stack's configured fallback
- where: src/store/lifecycle.ts:461 (unregisterSubtree)
- scenario: A stack uses fallback 'next' and a host includeChild predicate that excludes empty group tabs. Its visible order is A, G, B, with G active, a pane inside G, and no focused pane. Unregistering G drains its children before leaveStack captures G's standing. The empty G is classified as excluded, so the configured fallback never selects B. The stack falls back to its default visible tab A and retains G as its configured activeId.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure standing captured after emptying the tab
- confidence: sure

## Returning a pane to its destination inside a departure hook lands it twice
- where: src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: Move A and B from S to T. In S's departure hook for A, move B from T to U and then back to T. The inner return invokes T's land hook for B. The outer batch then checks only B's registration and current parent, and invokes T's land hook with B again. A strategy that appends arriving IDs to state records two copies of B. The same sequence works with a single-pane move and a hook for that pane.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/participants.ts
- size: design
- cause: current parent used as arrival identity
- confidence: sure

## Direct lifecycle destruction loses the geometry of a departing pane
- where: src/store/lifecycle.ts:203 (observeLifecycle)
- scenario: In a measured floating container over a strip, snap a floating panel to a tiled pane's corner with snapToPanes enabled. Destroy the tiled pane with its registered lifecycle machine's send('destroy'). The departure hook receives no pre-destruction layout, so it clears the floating panel's anchor without converting its displayed position into free coordinates. The floating panel jumps to the saved unanchored position. Unregistering the same pane supplies the prior layout and preserves that position.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/store/participants.ts
- size: design
- cause: prior layout saved only by unregisterNode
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

<!-- done: 3 findings, files read: 10 -->
