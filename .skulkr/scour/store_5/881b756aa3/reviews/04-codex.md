## Splitting clears a resize-locked pane's fill setting
- where: src/store/wrap.ts:271 (assertSplitAllowed)
- scenario: Put a pane with placement `{ fill: true }` and `lock.resize: true` in a strip, then call `splitInto` on it with an unlocked second pane. With no explicit size or share, the resize guard passes and the forced arrival patch clears fill. The split should refuse to change the locked sizing setting.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: resize guard omits fill
- confidence: sure

## Truth map traversal skips nodes registered during iteration
- where: src/store/write.ts:214 (TruthNodeMap.#iterate)
- scenario: Take `store.truth.nodes.values()`, consume one node, then register a second node before exhausting the iterator. The second node is skipped even though it was appended to the exposed ReadonlyMap before traversal finished. The same happens when registering a node after obtaining the iterator but before its first next call.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: iterator snapshots keys on creation
- confidence: sure

## A forced end-edge split can dissolve the target container
- where: src/store/wrap.ts:301 (splitInto)
- scenario: Put an auto-unsplitting group G with children A and B under an arrange-locked zone. Call `splitInto(A, G, { id: W, axis: 'x', edge: 'end', force: true })` without strict sizing. The departure check permits the operation because the zone's arrange lock protects G. The move then puts G under the unlocked W before taking A out, so auto-unsplit lifts B and destroys G. The new strip should contain G and A, and G should retain B, as asserted by the end-edge case in src/store.split-into.test.ts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: descendant move ordering depends on strict sizing
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 4 -->
