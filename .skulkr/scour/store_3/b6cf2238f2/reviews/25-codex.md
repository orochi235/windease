## Reordering a pinned child can leave its old grid cell in place
- where: src/store/move/reorder.ts:91 (applyReorder)
- scenario: A pinned, celled child A moves from index 0 to 1 in [A, B, C, D]. A node.pinnedChanged listener swaps C and D with setChildOrder, keeping A at 1. That replaces the order array, so the outer reorder skips clearing A's cell and applying any arrival placement. The grid still places A by its old cell even though the requested order change survived.
- evidence: read
- severity: medium
- size: function
- cause: placement edits depend on order array identity after pin observers run
- confidence: sure

## Automatic unsplit can throw after the triggering move has committed
- where: src/store/move/settle.ts:116 (coalesceParent)
- scenario: Move A out of an autoUnsplit group containing A and B. When the automatic unsplit starts releasing survivor B, B's transit subscriber destroys the grandparent through its lifecycle machine. The inner move rejects the destroyed destination, and coalesceParent lets that error escape after A has already moved. The original move should complete, leaving the now-impossible promotion undone.
- evidence: read
- severity: medium
- size: function
- cause: a refused automatic promotion propagates as a failure of the completed removal
- confidence: sure

## A stack wrapped by floating loses its configured departure fallback
- where: src/store/move/settle.ts:214 (fallback)
- scenario: Use floatingStrategy(stackStrategy) with three tiled tabs A, B, C and config.inner set to { activeId: B, fallback: 'next' }. Hide or remove B. The wrapper passes the nested config to stack layout, but settlement reads only the outer bag. A is displayed as the default tab instead of C, the requested next neighbor.
- evidence: read
- severity: medium
- fix: src/store/fallback.ts, src/focus/strategy-visibility.ts
- size: design
- cause: fallback uses the container's outer config instead of the effective stack options and item set
- confidence: sure

## A pane destroyed during release still moves and claims its destination
- where: src/store/move/transit.ts:23 (releaseForMove)
- scenario: A pane observes its own releasing transition and calls its lifecycle machine's send('destroy'). The pane record remains registered. releaseForMove only revalidates the destination, so moveNode and moveNodes still attach the destroyed pane to the new parent and report a successful move. A destroyed pane should stay out of the destination order.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: release validation omits the source lifecycle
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
