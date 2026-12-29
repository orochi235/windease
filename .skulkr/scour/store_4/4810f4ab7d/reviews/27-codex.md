## A cyclic drop dependency can be cached as current after its input changes
- where: src/store/trial.ts:47 (trialInputCurrent)
- scenario: Two targets' collapse policies consult each other's drag.accepts answers, as supported by AcceptVerdicts. A's cached verdict depends on B and a measured width. B's depends on A. Resize the pane used by A. When one trial reads A and then B, A's validation first descends into B, whose recursive read of A provisionally succeeds through AcceptVerdicts.current's cycle guard. This memoizes true for B before A checks the changed width and returns false. The later read of B in the same trial gets that provisional true as a final result, so AcceptVerdicts queues A for refresh but skips B despite its stale dependency.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/verdicts.ts
- size: design
- cause: memoizing a dependency result that relied on an unresolved cycle
- confidence: sure

## Sibling listeners' separate transactions share a single label and undo step
- where: src/store/transaction.ts:206 (commit)
- scenario: Register two transaction.end listeners on an initial operation. Both react only to its label. One calls store.transact to update pane A with label "rename" and the other calls store.transact to update pane B with label "annotate". closePair has already closed the initial bracket. The first listener reserves the next bracket but its begin is still queued when the second listener runs. The second commit sees that reservation and drops its own bracket, so observers get one "rename" pair and no "annotate" pair. Neither listener runs inside the other's callback or in response to its events.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a reserved pair is treated as an already open pair
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 2 findings, files read: 4 -->
