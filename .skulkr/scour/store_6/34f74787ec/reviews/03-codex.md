## Wrapped split admission and execution disagree about a resize-locked source
- where: src/store/wrap.ts:298 (assertSplitAllowed)
- scenario: Drag a pane with a fixed placement size and lock.resize into a split target configured with drop.wrap for a different strategy. The intent check exempts the source from the locked-extent check, but the store rejects it. The source actually goes through the outer strip with the extent-clearing arrival patch before it enters its own wrapper. The intent gate and the operation should agree on whether the wrapped source needs an extent write.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: function
- cause: admission overlooks the intermediate move into the strip
- confidence: sure

## A departure hook can move the new wrapper out of the target slot and the wrap still commits
- where: src/store/wrap.ts:496 (assertWrapIntact)
- scenario: Split a pane onto a child in another container. In the source container's depart hook, look up the departing pane's new parent and move that new split group into a third container. Both original panes can still finish moving into the same live wrapper, so the integrity checks pass. Slot restoration then silently skips the relocated wrapper and splitInto succeeds with the target pane removed from its original row. The wrap should roll back when its wrapper no longer occupies the destination parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper identity checked without destination membership
- confidence: sure

## The public node map drops registrations made after an iterator is opened
- where: src/store/write.ts:296 (TruthNodeMap.#iterate)
- scenario: Save store.truth.nodes.keys(), register a new root, then consume the iterator. The new root is in truth and would be visited by a live Map iterator, even if next() has already yielded an earlier root. This iterator silently omits it because it copied the keys when created. The same discrepancy applies to values, entries, and iteration over the unthrottled store's published map.
- evidence: read
- severity: low
- fix:
- size: design
- cause: static key snapshot exposed as a live map iterator
- confidence: sure

## Files read

src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 3 -->
