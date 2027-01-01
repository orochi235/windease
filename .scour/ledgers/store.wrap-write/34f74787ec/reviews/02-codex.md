## A split drop with a source wrapper still rejects a resize-locked source
- where: src/store/wrap.ts:297 (assertSplitAllowed)
- scenario: Configure the destination with `drop.wrap` and drag a pane that has a fixed `placement.size` and `lock.resize` into a split. The intent check in `src/dnd/DragEngine/accept/intent.ts` exempts the source when it gets its own wrapper, but the store rejects the split for the locked size. The source should keep its size inside its wrapper and the split should commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapped source takes the same extent validation and clearing path as a direct split pane
- confidence: sure

## An unthrottled node iterator misses registrations made before its next read
- where: src/store/write.ts:295 (TruthNodeMap.#iterate)
- scenario: Take `store.truth.nodes.keys()`, register a pane, and then consume the iterator. The pane is present in the map before the first read but is never yielded. Consumers of the exposed live `ReadonlyMap` can miss panes registered during traversal as well.
- evidence: read
- severity: low
- fix:
- size: design
- cause: iterator snapshots all keys when created
- confidence: sure

## Stacking can erase a new floating position written by a landing hook
- where: src/store/wrap.ts:161 (stackNodes)
- scenario: Float a pane in a container using `floatingStrategy`, then call `store.stackNodes` to join an existing stack whose attached `land` hook sends the arriving pane back with `floatNode` at a new position. The nested float restores the pane and writes its new `at` entry, then the outer stack operation runs the original dock release against the updated state and deletes that new entry. The returned pane should keep the position the landing hook chose.
- evidence: read
- severity: medium
- fix: src/tear/departure.ts
- size: function
- cause: dock release checks strategy identity but ignores the pane's new visit to the source
- confidence: sure

## Files read

src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 3 -->
