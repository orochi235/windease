## Rehome can leave the actual former parent empty without pruning it
- where: src/store/lifecycle.ts:251 (unregisterNode)
- scenario: Remove group G from P with `rehome: archive`. While its panes land in archive, the archive strategy's `land` hook uses its supplied store to move the now-empty G into an empty-capable container Q with `autoPrune: true`. The outer unregister removes G from Q but settles only the original parent P. Q stays registered with no children even though removal of its last child should prune it.
- evidence: read
- severity: medium
- size: function
- cause: coalescence uses the parent captured before the rehome hooks
- confidence: sure

## A nested rehome can invalidate the outer rehome's child list
- where: src/store/lifecycle.ts:236 (unregisterNode)
- scenario: Unmount a Zone with `rehome`, a nested Zone with its own `rehome`, and a direct imperatively created pane A. The inner Zone's panes land first. That destination strategy's `land` hook uses its supplied store to move A into another container. The outer rehome still includes A in its pre-hook list and pulls it out of the other container into the archive. A already left the outer Zone and should stay at the destination selected by the hook.
- evidence: read
- severity: medium
- size: function
- cause: precomputed children are reused after nested landing hooks can reparent them
- confidence: sure

## A redirected pane receives float placement for a container it already left
- where: src/store/move/move-node.ts:130 (moveOne)
- scenario: Float pane A out of a two-pane auto-unsplitting group into a floating container. The surviving pane is promoted into the group's parent. That parent's attached strategy uses its `land` hook to move A from the floating container to a third container. When the outer move resumes, its identity check passes because A is still the same node. The float callback patches A in the third container and can record A in the floating container's state even though it has already left.
- evidence: read
- severity: medium
- size: line
- cause: arrival placement checks node identity without verifying destination membership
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

<!-- done: 3 findings, files read: 8 -->
