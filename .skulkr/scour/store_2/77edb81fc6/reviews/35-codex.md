## Unregister skips coalescence in the parent that actually loses a rehomed group
- where: src/store/lifecycle.ts:252 (unregisterNode)
- scenario: Rehome a group's panes into another container. Its departure hook moves the now-empty group into an autoPrune container where the group is the only child. The outer unregister removes the group from that new parent but only tries to coalesce the parent captured before rehome, leaving the new parent empty and registered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent captured before rehome hooks can reparent the group
- confidence: sure

## A move can auto-prune a new source container registered by its departure hook
- where: src/store/move/move-node.ts:125 (moveOne), src/store/move/move-nodes.ts:195 (moveNodes)
- scenario: Move the last pane out of a nested source. Its strategy departure hook unregisters that empty source and registers a new empty autoPrune container under the same ID. Settlement prunes the new container even though it has just been registered and has never lost a child.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: settlement tracks source IDs across hooks without checking record identity
- confidence: sure

## A pane returned by an earlier batch hook can retain duplicate source state
- where: src/store/move/move-nodes.ts:183 (moveNodes)
- scenario: Batch-move A and B out of a source whose strategy removes a pane from its held list on depart and appends it on land, as in src/store.participants.test.ts. In A's depart hook, move B back to the source. The source's land hook runs for B while its original held entry is still present, and the outer batch skips B's depart because B is back. With A's hook returning its original state after the nested move, the source can retain both entries for B.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: batch departure hooks run after all structural moves, interleaved with reentrant arrivals
- confidence: sure

## Floating arrival placement can be applied after a departure hook redirects the pane
- where: src/store/move/move-node.ts:132 (moveOne)
- scenario: Call floatNode to tear a pane into a floating container. Its old stack's departure hook moves that same pane onward into a different container. The pane still has the same lifecycle, so the original move calls PLACE_ARRIVAL and writes floating placement to a pane that now belongs elsewhere, and can write a stale entry to the original destination's float state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: arrival callback checks record identity without checking current parent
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

<!-- done: 4 findings, files read: 8 -->
