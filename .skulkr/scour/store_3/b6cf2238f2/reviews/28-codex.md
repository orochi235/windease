## Release observers can lock a move out and the transfer still commits
- where: src/store/move/transit.ts:23 (releaseForMove)
- scenario: Subscribe to node.transitioned and set the destination's accept lock when the first source enters releasing. Both moveNode and moveNodes still transfer the source into the locked container. The post-release validation checks the destination's capabilities and lifecycle only. It should reject the move before changing either child order and return the transit machines to idle.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: release validation omits live permission checks
- confidence: sure

## A reorder that resolves to the existing order republishes the parent
- where: src/store/move/reorder.ts:84 (applyReorder)
- scenario: With child order [a, b], pin b at 1, then ask to reorder a to 1. The pin routes a back to 0, but the reorder replaces the parent record and schedules a store notification anyway. A store subscriber that reapplies this desired order on notification keeps scheduling another notification even after the order has stabilized.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: order is staged before checking the resolved permutation
- confidence: sure

## Container view exposes the new order while a throttled reorder is still withheld
- where: src/store/reads.ts:45 (getContainerView)
- scenario: Configure a focus dwell, focus a celled grid child, then reorder it so its cell is cleared. The reorder links the parent order and child placement for publication. If an unrelated node publishes first, a subscriber reading getContainerView(parent).childOrder and getNode(child).membership.placement sees the new order with the old cell. A view of the published tree should expose the old order until the linked records publish together.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/split.ts, src/reconcile.ts, src/react/presets/shell/PresetShell.tsx, src/react/dnd/useStack.ts
- size: design
- cause: container view selects truth alongside published selectors
- confidence: sure

## A rejected transfer can leave its source transit claiming
- where: src/store/move/transit.ts:26 (releaseForMove)
- scenario: In a releasing listener, advance the source's public transit machine with beginClaim and destroy the destination through its lifecycle machine. The destination recheck rejects the move and leaves the source under its original parent, but the failure cleanup skips its claiming transit. A rejected transfer should leave the source idle.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: abort cleanup only settles the releasing state
- confidence: sure

## Files read

src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 4 findings, files read: 7 -->
