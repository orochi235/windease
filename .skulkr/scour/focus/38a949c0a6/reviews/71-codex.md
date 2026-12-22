## A reorder can go silent when a peer hides in the same transaction
- where: src/focus/announcer.ts:231 (announceReorder)
- scenario: Put three visible panes A, B, C in a flow container, focus B, and bind a headless announcer. In one transaction reorder B ahead of A and then hide A. B goes from position 2 of 3 to position 1 of 2, but the old-order projection also excludes A using its committed lifecycle. Both projections say position 1 of 2, so the focused pane's explicit reorder produces no announcement.
- evidence: read
- severity: medium
- fix: src/focus/announced-order.ts, src/showing.ts
- size: design
- cause: historical order uses committed child lifecycle
- confidence: sure

## Directional navigation can start from a pane hidden by the published layout
- where: src/focus/resolve.ts:128 (builtinResolve)
- scenario: Switch the page of a pager containing the focused pane, keeping the model focus and the previous frame's geometry until redraw. A right intent from that pane can select a pane on the new page using the old origin rectangle. Destination eligibility checks the published arrangement, but the source check only tests lifecycle and ancestry identity. A pane on a withheld page should not serve as the origin of a geometric move.
- evidence: read
- severity: medium
- size: line
- cause: source eligibility omits published layout visibility
- confidence: likely

## A move back to its original slot loses the original layout settings
- where: src/focus/announcer.ts:180 (bindAnnouncer)
- scenario: Focus the middle pane in a strip showing three panes. In one transaction move it to another container, limit the original strip to two items, then move the pane back to its original index. The round-trip check uses the new capacity for both arrangements and suppresses the announcement even though the focused pane went from position 2 of 3 to position 2 of 2.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: move origin retains order and placements without the source arrangement
- confidence: sure

## Partial geometry currency disables the announcement fallback for every pane
- where: src/focus/revealed.ts:77 (undrawnGeometry)
- scenario: A headless host implements the optional isCurrent method for frames it can identify and returns undefined elsewhere, as GeometrySource permits. Move an editor into an inactive stack tab, then activate that tab in the same transaction. With an unknown frame for the destination tab and its last geometry still marked unplaced, supplying the partial method disables the tracked config-change projection; the move is silent. The same geometry without the optional method announces the move.
- evidence: read
- severity: medium
- size: function
- cause: any currency method replaces the fallback even when its result is unknown
- confidence: sure

## Reorder announcements trust a measurement known to predate both layouts
- where: src/focus/announced-order.ts:67 (reorderedPeers)
- scenario: A strip pane had zero width in the last drawn frame. Expand it in the model, then reorder the focused pane before the expanded frame is drawn. Both arrangements compared for the reorder include the expanded pane, and the geometry source can flag its old measurement as stale. The unconditional believe flag still lets the old zero-width measurement exclude the pane from the announced count.
- evidence: read
- severity: medium
- size: function
- cause: shared membership is treated as proof that geometry describes one of the two arrangements
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 12 -->
