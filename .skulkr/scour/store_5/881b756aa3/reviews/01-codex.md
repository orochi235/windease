## Iterating the live node map skips newly registered nodes and can visit replacements out of order
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: A host starts iterating `store.truth.nodes` in registration order and consumes A from a map ordered A, B, C. Before resuming it unregisters B and registers a new node with B's id, then registers D. The live map is now ordered A, C, B, D, but the iterator visits replacement B before C and misses D entirely. A live ReadonlyMap traversal should advance through the current insertion order and see the new tail entries. The eager key snapshot is shared by keys, values, entries, and forEach.
- evidence: read
- severity: low
- fix:
- size: design
- cause: snapshot keys combined with live values
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 1 findings, files read: 4 -->
