## A transaction started by a raw focus subscriber reports newer focus transitions first
- where: src/store/core.ts:238 (transact)
- scenario: With A focused and visible B and C blurred, subscribe to A's focus machine and, when it blurs, run `store.transact(() => store.focusNode(C))`. Send `focus` to B's machine. B's focus and A's blur are queued before A's machine subscriber runs, but their queue has not begun draining. The nested transaction replaces that queue and emits B's blur and C's focus first. The older B focus event then arrives last, so a listener following B sees it become focused after it has already blurred.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: transactions only drain the existing focus queue if it is already being delivered
- confidence: sure

## A destroyed pane can reclaim focus from its successor
- where: src/store/focus/focus.ts:218 (adoptFocus)
- scenario: Focus visible pane A, then destroy it through `A.lifecycle.send('destroy')`, as exercised in `src/store.structural-observers.test.ts`. The store moves focus to B and retains A's destroyed record. A later `store.focusNode(A.id)` or raw `A.focus.send('focus')` blurs B and gives focus to the destroyed record. B should keep focus.
- evidence: read
- severity: medium
- size: function
- cause: focus eligibility only excludes departures while they are in progress
- confidence: sure

## Replacing a stack's config during a move loses the observer's selection reset
- where: src/store/container.ts:105 (stageContainerConfig)
- scenario: Stack A and B with B active, then use `stackNodes` to add visible C to that existing stack. In the `node.moved` listener for C, call `updateContainerConfig(stack, null)` to reset the stack to defaults. The stack initially falls back to its first child, but the move still selects C after the listener. Resetting with `{ activeId: undefined }` instead preserves the observer's choice. Both writes clear the selection and should supersede the pending automatic activation.
- evidence: read
- severity: low
- size: line
- cause: arrival selection tracking only detects patches with an activeId key
- confidence: sure

## A flow raise writes the wrong rank when all siblings have negative ranks
- where: src/store/focus/focus.ts:114 (raisedRank)
- scenario: Give two children in a flow container ranks -3 and -2, then raise the first. The documented rule writes one above the highest sibling, which is -1. The store writes 1 because the reduction starts at 0 even though both children have explicit ranks. The resulting placement and its change event carry the wrong rank.
- evidence: read
- severity: low
- size: line
- cause: implicit zero rank is included even when every child has an explicit rank
- confidence: sure

## Two hosts apply one arrival to the same strategy state twice
- where: src/store/events.ts:189 (reportMovesSettled)
- scenario: Mount two `ContainerHost` instances for the same store container, for example a primary view and a preview. Use a strategy whose `land` returns state with an arrival count increased by `ids.length`. Moving one child into the container invokes both hosts' completion subscriptions. The second host reads the first host's committed state and counts the same child again. The store should apply the arrival once to its shared strategy state.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/container-host/strategy-calls.ts
- size: design
- cause: every attached host handles a store-wide arrival as a state writer
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 5 -->
