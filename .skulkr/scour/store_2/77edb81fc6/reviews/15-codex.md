## A destination pin event exposes invalid source pins during a move
- where: src/store/move/move-node.ts:112 (moveOne)
- scenario: Move a child pinned at index 0 into a destination where it lands at index 1, leaving a sibling pinned at the end of the source. A synchronous node.pinnedChanged listener for the arrival sees the source's shortened childOrder with the sibling's old, now out-of-range pin. The batch path has the same ordering. The move should install both parents' pin repairs before notifying either parent's observers.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts, src/store/pins.ts
- size: design
- cause: destination pin notifications precede source pin repair
- confidence: sure

## Stack fallback ignores the displayed tab when activeId is stale
- where: src/store/move/settle.ts:192 (fallback)
- scenario: A stack has tabs A, B, C and activeId still names a previously closed tab. Configure fallback: 'prev', then move A out. The layout displayed A because the configured ID did not match a visible tab. The store skips fallback and leaves the stale ID in place. It should explicitly select B, the next visible neighbor, so subsequent order changes do not change the selected tab. The batch path also treats the stale ID as the active tab.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/fallback.ts
- size: function
- cause: configured ID is treated as a valid selection without checking visibility and membership
- confidence: sure

## A releasing listener can make the move land under a destroyed parent
- where: src/store/move/move-node.ts:92 (moveOne)
- scenario: Subscribe to a pane's transit and call destination.lifecycle.send('destroy') when the pane starts releasing. Direct lifecycle destruction leaves the destination registered, as covered by src/store.structural-observers.test.ts. Both moveNode and moveNodes validate destination eligibility before that callback, then attach the pane to the destroyed destination and emit node.moved. They should refuse the invalid destination before changing parent links and return the source pane's transit to idle.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: destination lifecycle is validated before the last pre-commit callback
- confidence: sure

## Automatic unsplit can throw after the triggering move has committed
- where: src/store/move/settle.ts:104 (coalesceParent)
- scenario: A root contains an autoUnsplit group with panes A and B. The root's lifecycle is sent destroy directly, leaving its registered subtree in place. Move A to a different live root. A's parent links and move event are already committed when coalesceParent attempts to promote B into the destroyed root. The nested moveNodes throws move-destroyed-parent and the outer move reports failure with A already moved. The coalescer should leave the group intact when its parent cannot receive the survivor.
- evidence: read
- severity: medium
- size: line
- cause: automatic coalescing does not check the promotion destination's lifecycle
- confidence: sure

## Files read

src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts

<!-- done: 4 findings, files read: 11 -->
