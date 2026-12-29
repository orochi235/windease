## Rehome teardown can leave its actual parent uncoalesced
- where: src/store/lifecycle.ts:252 (unregisterNode)
- scenario: Rehome a group's children while the destination's land hook moves the now-empty group into another container configured with autoPrune. The outer unregister removes the group from that new parent, but settles the parent captured before rehome. The new parent stays registered with no children.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: parent captured before reentrant rehome hooks
- confidence: sure

## Move cleanup can dissolve a replacement source container that lost no children
- where: src/store/move/move-node.ts:124 (moveOne)
- scenario: Move the last pane from a nested group. Its strategy's depart hook unregisters the emptied group and registers a new autoUnsplit group under the same ID with one child. The remainder of the move calls settle with the old ID, and the new group dissolves although none of its children left. The batch path has the same problem at src/store/move/move-nodes.ts:192 and can also send later departure calls to the replacement source.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: source cleanup keyed only by node ID across strategy hooks
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 2 findings, files read: 8 -->
