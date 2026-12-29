## A cascade destroys a descendant that acquired a destroy lock during the cascade
- where: src/store/lifecycle.ts:374 (unregisterSubtree)
- scenario: Unregister a group with panes A and B. A's strategy departure hook calls setLock(B, { destroy: true }). B passed the initial preflight, so the loop destroys it with its new lock in effect. The cascade should refuse and roll back the hook's write and A's removal, as an unforced unregister does for a locked descendant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destroy locks are checked before callbacks can change them
- confidence: sure

## A move can prune a newly registered container that reused its source ID
- where: src/store/move/move-node.ts:125 (moveOne)
- scenario: Move the last pane out of a non-root container. Its departure hook unregisters the old source and registers a new, empty autoPrune group with the same ID, intending to populate it next. The old move settles by source ID and deletes the replacement as if a child had just left it. The replacement should remain registered. moveNodes has the same failure at its settle call.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: source cleanup is keyed by ID alone across departure hooks
- confidence: sure

## Rehome takes panes back from a destination chosen by an earlier teardown hook
- where: src/store/lifecycle.ts:242 (unregisterNode)
- scenario: Unmount a Zone with rehome, one JSX-owned child, and an imperatively registered pane. The owned child's departure hook moves the loose pane to another surviving zone. The outer rehome still transfers it from that new zone into the declared rehome destination. If the hook unregisters the loose pane instead, the stale move throws and rolls back the entire teardown. Only the original children still in the departing zone should be transferred.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct child IDs are captured before nested teardown and reused after its hooks
- confidence: sure

## Reorder accepts a child under a destroyed parent that move refuses
- where: src/store/move/reorder.ts:45 (reorderInParent)
- scenario: Send destroy to a container's lifecycle machine while its children are still registered. reorderInParent on a live child still changes that destroyed container's order and can clear the child's grid cell, while moveNode and moveNodes targeting the same parent reject the placement as unavailable. The direct reorder should honor the same destination lifecycle check.
- evidence: read
- severity: low
- fix:
- size: line
- cause: destination validation omits the parent's lifecycle
- confidence: sure

## A cascade can leave the destination of its own relocated group unsettled
- where: src/store/lifecycle.ts:383 (unregisterSubtree)
- scenario: Unregister a nested group. While one of its child departure hooks runs, the hook moves the still-live group into an empty, non-root autoPrune container. The cascade detaches the group from that new parent, but reports the old parent as its removal parent and only coalesces the old parent. The destination stays empty instead of being pruned. The removal must either refuse relocation of the group committed to destruction or settle the slot it actually removes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal keeps the initial parent across hooks that can reparent the group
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

<!-- done: 5 findings, files read: 8 -->
