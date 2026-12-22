## Appending a floating pane to an existing stack skips docking for cross-parent moves
- where: src/store/wrap.ts:129 (stackNodes)
- scenario: Float a pane with floatNode in a floating zone, then call store.stackNodes on it and a tab in an existing stack in another zone. The existing-stack branch limits float lookup to same-parent moves, so moveNode carries the floating placement and the temporary preferred size into the stack and leaves the original float strategy's state unreleased. The new-wrapper path docks that same pane, and the drag path explicitly docks it when appending to an existing stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: same-parent condition excludes cross-parent docking
- confidence: sure

## Wrapping a descendant can wrongly refuse when the other child is destroyed
- where: src/store/wrap.ts:489 (wrapKeepsTarget)
- scenario: Register an autoUnsplit group with two children and send destroy to one child's live lifecycle machine, leaving its record in childOrder. Call splitInto with the other child as source and the group as the target. The guard predicts that the source departure will dissolve the target and throws wrap-coalesces-source-parent. coalesceParent explicitly skips promotion of a destroyed survivor, so this departure cannot dissolve the group.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsplit prediction omits the survivor lifecycle check
- confidence: sure

## Live node map iterators skip entries appended before traversal finishes
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: Save the iterator from store.truth.nodes.keys(), consume its first key, then register another node before advancing it to completion. The new ID is absent from the remaining traversal because the iterator captured all keys at creation. The public map's standard iteration behavior visits entries appended before exhaustion. The same regression affects entries, values, and forEach.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rollback-safe traversal snapshots the key set eagerly
- confidence: sure

## Files read

src/store/trial.bench.ts
src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 6 -->
