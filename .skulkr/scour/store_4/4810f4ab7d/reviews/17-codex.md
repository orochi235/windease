## Live node-map traversal omits nodes added before the traversal finishes
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: A host starts iterating store.nodes on an unthrottled store to reconcile panels. After processing the first panel it registers another panel, then resumes the iterator. The new panel is skipped because its ID was absent when the iterator was created. A live Map iterator visits appended entries before it finishes. The same omission occurs when a store.nodes.forEach callback registers a panel.
- evidence: read
- severity: low
- size: design
- cause: iterator snapshots membership to survive rollback
- confidence: sure

## Wrapping a group around its former child is refused when the group's only other child is destroyed
- where: src/store/wrap.ts:488 (wrapKeepsTarget)
- scenario: A group G with autoUnsplit holds live panel A and panel B. Destroy B with its lifecycle machine while leaving the record registered, as exercised in src/store.lifecycle-departures.test.ts. Call splitInto(A, G, ...) or stackNodes(A, G, ...) with G under an unlocked strip. The guard predicts G will dissolve when A leaves and throws wrap-coalesces-source-parent. The actual autoUnsplit check in coalesceParent skips a destroyed sole survivor, so G remains available to move.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: wrap preflight omits survivor lifecycle check
- confidence: sure

## Stacking across floating containers can leave the source floating outside the tab stack
- where: src/store/wrap.ts:130 (stackNodes)
- scenario: With two hosted floatingStrategy(stackStrategy) containers, float a pane in the first using floatNode, then call store.stackNodes onto a tiled tab in the second. The existing-stack path prepares dock metadata only for a same-parent move. The cross-parent move carries floating: true into the destination, where the floating layer keeps the pane out of the tabs and selectArrival skips it. The pane should join the target tab stack as it does when stacked onto a tab within its own parent.
- evidence: read
- severity: medium
- size: function
- cause: existing-stack dock preparation is limited to same-parent moves
- confidence: sure

## Files read

src/store/trial.bench.ts
src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 6 -->
