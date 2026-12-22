## Truth map iteration skips nodes registered during traversal
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: In a store without throttling, iterate store.truth.nodes and, while visiting an existing node, register another node using store.registerNode. The iterator never visits the new node because it copied the keys at creation. A Map iterator visits entries appended before it is exhausted. For the same reason, deleting and re-registering an unvisited ID yields the replacement in its old position instead of at the end.
- evidence: read
- severity: low
- fix:
- size: design
- cause: snapshot keys exposed as live Map iteration
- confidence: sure

## A drop trial that prunes one group rebuilds the entire node map during rollback
- where: src/store/write.ts:243 (NodeRanks.settle)
- scenario: Hover a stack or split drop that moves the only tab out of an auto-pruning group, while the same store contains many unrelated nodes in other roots. Reversing the speculative removal restores the group's rank and sets the stale flag. The undo callback then copies and sorts every node, clears the live map and reinserts every entry. Adding unrelated roots therefore increases the cost of each uncached hover trial even though the drop writes the same small set of records. The drop-projection design calls for undo work proportional to the touched subtree.
- evidence: read
- severity: low
- fix: src/store/store.ts
- size: design
- cause: physical map-order rebuild after speculative deletion
- confidence: sure

## Files read

src/store/trial.bench.ts
src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 6 -->
