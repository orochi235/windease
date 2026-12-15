## A move overwrites a tab selection made by its own arrival listener
- where: src/store/move/move-node.ts:144 (moveOne), src/store/move/move-nodes.ts:233 (moveNodes)
- scenario: Move a visible pane into a stack configured with show: 'dropped'. A node.moved listener uses setActiveChild to select a different existing tab in that destination. The enclosing move overwrites that selection with the arrival before returning. A listener's selection already takes precedence for stack-command moves and for registration arrivals.
- evidence: read
- severity: medium
- size: function
- cause: missing selection freshness check on the ordinary arrival path
- confidence: sure

## Hiding a moved tab in its arrival listener skips the source stack's fallback
- where: src/store/move/move-node.ts:136 (moveOne), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: A stack with no activeId and fallback: 'next' contains two visible tabs A and B. Move the displayed tab A to another container whose node.moved listener hides it. The movement has already detached A by the time the listener runs. The source never records B as its fallback tab because it checks A's new hidden state. Inserting a new first tab later then changes the displayed tab, although fallback should have selected B.
- evidence: read
- severity: medium
- size: function
- cause: departure visibility sampled after arrival callbacks
- confidence: sure

## Stack fallback ignores the displayed tab when activeId names an unavailable child
- where: src/store/move/settle.ts:192 (fallback), src/store/move/move-nodes.ts:223 (moveNodes)
- scenario: Keep a stack's configured activeId after its tab was removed with fallback unset, then enable fallback: 'next'. The stack displays its first remaining visible tab A. Moving A out should select B explicitly. The store instead treats the missing tab as active, leaves the stale ID in place, and lets a later insertion ahead of B take over the display.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts, src/store/fallback.ts
- size: function
- cause: configured selection used without checking the eligible tabs
- confidence: sure

## Stack fallback skips implicit selection under a strategy alias
- where: src/store/move/settle.ts:193 (fallback), src/store/move/move-nodes.ts:225 (moveNodes)
- scenario: Bind stackStrategy under the strategy ID 'tabs', as the aliased stack in src/layout-node-adapter.preview.test.ts does. With fallback: 'next', no activeId, and visible children A and B, move A out. The store never writes B as activeId because the configured ID is 'tabs'. A later insertion ahead of B takes over the display. The same stack with the literal strategy ID 'stack' retains B.
- evidence: read
- severity: low
- size: function
- cause: implicit selection depends on a literal strategy ID
- confidence: sure

## Auto-unsplit can throw after a move has already transferred the pane
- where: src/store/move/settle.ts:108 (coalesceParent)
- scenario: A move removes one of two children from an autoUnsplit group. Its node.moved listener calls lifecycle.send('destroy') on the group's parent, using the same direct lifecycle API exercised by the arrival-observer tests. The parent record remains in the store. Auto-unsplit tries to move the survivor into that destroyed parent and throws move-destroyed-parent. The original pane is already in the destination and has emitted node.moved, so retrying after the reported failure starts from a different tree.
- evidence: read
- severity: medium
- size: function
- cause: automatic replacement attempts an invalid destination after committing the move
- confidence: sure

## A coalescing policy enabled during a move splits the move and cleanup across history steps
- where: src/store/move/move-node.ts:36 (moveNode)
- scenario: A move begins with autoPrune disabled on its source. A node.moved listener enables autoPrune after the last tab leaves. Settle prunes the now-empty source, but the transaction begins only inside prune, after node.moved. History wired to the documented transaction events can record the moved tab and the resulting prune separately. Enabling the same policy before the move groups both changes into one step.
- evidence: read
- severity: low
- size: function
- cause: transaction admission samples a policy that move listeners can change
- confidence: sure

## A release listener can destroy the destination before the move inserts its children
- where: src/store/move/move-node.ts:92 (moveOne), src/store/move/move-nodes.ts:86 (moveNodes)
- scenario: Move a pane into a live container. A transit listener sees releasing and destroys the destination with lifecycle.send('destroy'), which leaves its record in the store. Both move paths continue to attach the pane to that destroyed container and emit node.moved. The same destination would be rejected by assertMoveTarget if destroyed before the call. The source should retain the pane if the destination dies before either parent link changes.
- evidence: read
- severity: medium
- size: function
- cause: destination lifecycle validated before releasing observers run
- confidence: sure

## A reorder can overwrite placement from a newer reorder issued by a pending listener
- where: src/store/move/reorder.ts:91 (applyReorder)
- scenario: With throttling enabled, reorder A from slot 0 to slot 1 and pass arrivalPlacement.cell. The parent's throttle.pending listener synchronously reorders A back to slot 0 with a different cell, as in the nested-reorder pattern exercised in src/store.structural-observers.test.ts. The outer reorder correctly suppresses its superseded node.reordered event, yet it still writes its older cell over the newer one. The final order and the grid cell then come from different reorders.
- evidence: read
- severity: medium
- size: function
- cause: arrival patch checks membership identity without checking whether the reorder was superseded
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

<!-- done: 8 findings, files read: 11 -->
