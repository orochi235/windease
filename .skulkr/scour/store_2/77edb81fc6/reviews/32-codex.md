## Pending tab selection writes store state outside the store write module
- where: src/store/lifecycle.ts:55 (rememberArrival)
- scenario: Register a mounted tab excluded by a strategy wrapper and then show it after the wrapper begins including it. The pending selection is installed and consumed through direct WeakMap writes rather than the required write.ts identity path. The local journal entry handles rollback, but the write bypasses the mutation bookkeeping performed by writeIdentity.
- evidence: read
- severity: low
- fix: src/store/write.ts
- size: function
- cause: private identity writer duplicates journal logic
- confidence: sure

## Batch moves leave a selected mounted tab ID behind in the source stack
- where: src/store/move/move-nodes.ts:211 (moveNodes)
- scenario: In a populated stack with show: 'dropped' and fallback: 'next', register a new tab without showing it yet. Registration names it as activeId. Move that tab out with moveNodes while the stack has visible siblings. The batch's active-tab check excludes the mounted tab, so fallback never runs and the source retains the departed ID. moveNode handles this same selected-but-unshown departure through departureSelection and rewrites activeId to the fallback tab.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: batch fallback prefilter ignores selected unshown tabs
- confidence: sure

## Rehome can coalesce an enclosing binding before its deferred teardown
- where: src/store/lifecycle.ts:250 (unregisterNode)
- scenario: An unmounting binding A has autoPrune and rehomes its last child. Its enclosing binding P has rehome, autoUnsplit and one other pane B. The binding supplies DEFER_PARENT_COALESCENCE so P can finish its own teardown first, but moveNodes prunes A and settles P immediately, promoting B into P's parent. The deferred check runs only after P and its original rehome route have gone.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: rehome settles the same parent before the deferred callback is scheduled
- confidence: sure

## A rehome landing hook can add a destroy-locked child that the cascade deletes
- where: src/store/lifecycle.ts:255 (unregisterNode)
- scenario: Call unregisterNode(A, { rehome: B }) without force. B's documented land hook uses its store argument to move a destroy-locked auxiliary pane into A. The move is allowed because the lock governs destruction. A's preflight destroy check already ran, and unregisterNodeInner then cascades through the new child without checking its lock. The rehome should respect the destroy lock and roll back if the pane would be destroyed.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: destroy preflight precedes transactional hooks that can change the subtree
- confidence: sure

## Hiding an active tab can skip fallback when a host filters out hidden children
- where: src/store/move/settle.ts:204 (departureSelection)
- scenario: Mount a stack host whose includeChild predicate accepts visible nodes, with tabs A, B, C, activeId B and fallback 'prev'. Hide B. The lifecycle observer passes that B was visible, but departureSelection rechecks includeChild against the already-hidden B and skips fallback. The config retains B, and showing B again switches back to B even though the fallback should have selected A.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: eligibility is checked against the post-hide record
- confidence: sure

## Files read

src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts

<!-- done: 5 findings, files read: 11 -->
