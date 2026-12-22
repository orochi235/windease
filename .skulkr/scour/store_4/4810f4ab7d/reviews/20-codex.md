## A destroyed survivor can make an otherwise valid wrap fail admission
- where: src/store/wrap.ts:473 (wrapKeepsTarget)
- scenario: A nested autoUnsplit container T has two registered children, live pane A and pane B whose lifecycle was sent destroy directly. Split A onto T. The guard refuses because it predicts that removing A would dissolve T. coalesceParent explicitly skips an unsplit when the remaining child is destroyed, so T would remain available to move into the new wrapper.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: function
- cause: departure guard omits the survivor lifecycle check
- confidence: sure

## Store map traversal skips nodes appended before the iterator is exhausted
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: On an unthrottled store, obtain store.nodes.keys(), consume its first key, then register another root and continue the iterator. The new root appears in the same map and its size but the iterator never yields it. A live ReadonlyMap iterator should see entries appended before exhaustion.
- evidence: read
- severity: low
- fix: src/store/write.ts
- size: design
- cause: traversal snapshots keys at iterator creation
- confidence: sure

## A trial misses visibility changes when a hidden node is replaced by an already-visible node
- where: src/store/view.ts:224 (TrialTruth.changesShown)
- scenario: A strategy hook unregisters a hidden sibling and registers a replacement at the same ID and slot whose lifecycle became visible before registration. The old lifecycle changes from hidden to destroyed and the new lifecycle does not transition while attached. The trial view shows the replacement, but changesShown returns false. A landing preview can therefore keep the original rendered seam when the child order is unchanged and the replacement now occupies a rendered slot before the seam.
- evidence: read
- severity: low
- fix: src/store/trial.ts, src/store/view.ts
- size: function
- cause: visibility delta considers only journaled machine transitions
- confidence: sure

## Files read

src/store/trial.bench.ts
src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 6 -->
