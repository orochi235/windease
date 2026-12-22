## Wrapping two siblings can remove the destination parent and lose the target slot
- where: src/store/wrap.ts:392 (moveIntoWrapper)
- scenario: Create an ordinary auto-unsplitting strip with two panes A and B under a root, then call splitInto(A, B, { id, axis, edge }). The wrapper is inserted alongside A and B. Moving the second pane leaves only the wrapper in the strip, so settlement unsplits the original strip and promotes the wrapper to the root. That promotion replaces the wrapper's inherited B placement with the old strip's placement, and slot.restore cannot restore B's slot or pin because the wrapper already left the parent. splitInto promises to keep the new strip in B's parent at B's slot. The new-stack path uses the same helper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination coalescence guard omits two-sibling replacement
- confidence: sure

## Live node map traversal skips registrations made during iteration
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: Iterate store.truth.nodes with forEach and register a companion node while visiting the first node. The companion is present in the live map before the callback returns, but the traversal never visits it. A Map visits entries added before traversal finishes. Likewise, an iterator obtained before a registration omits the new node even if its first next() runs after registration, because the ID list is captured when the iterator is created.
- evidence: read
- severity: low
- fix:
- size: design
- cause: iterator snapshots IDs at creation to survive rollback
- confidence: sure

## Files read

src/store/trial.bench.ts
src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 6 -->
