## Cascade destroys a pane that the focus handoff moved out of the branch
- where: src/store/lifecycle.ts:447 (unregisterSubtree)
- scenario: Close a group containing the focused pane. The successor raises in an outer container whose floating strategy keeps implicit positions on raise. A controlled placement callback for one of those positions moves the departing pane into a different, surviving container. The move succeeds inside the transaction, but the cascade already checked ancestry at line 445. It detaches the rescued pane from its new parent and destroys it. A pane moved out by an in-transaction callback should survive, just as it does when an earlier child's depart hook moves it out.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: line
- cause: ancestry check precedes a reentrant focus handoff
- confidence: sure

## A destroy lock taken during the focus handoff is ignored
- where: src/store/lifecycle.ts:460 (unregisterSubtree)
- scenario: Close a focused pane without force. The successor's raise causes its floating host to hand off a held position to a controlled placement callback, which calls setLock on the closing pane with destroy true. The lock write succeeds in the same transaction. The unregister then destroys the pane anyway because the final lock guard ran before handOff. The cascade path has the same gap for a focused descendant at lines 446–448. The current lock should refuse the destruction and roll back the operation.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: last lock check precedes a reentrant focus handoff
- confidence: sure

## A stack rescued during a cascade skips fallback for the tab it lost
- where: src/store/lifecycle.ts:192 (observeLifecycle)
- scenario: A group being unregistered contains a stack with visible tabs A, B and C, activeId A and fallback 'recent' with C most recently shown before A. A is removed first. A's strategy depart hook moves the stack out to a surviving root, so the cascade correctly spares B and C. The lifecycle observer captured siblings after detachAndRemove had already taken A out of childOrder. Fallback cannot identify A as the previously active tab and the rescued stack defaults to B while its config still names A. The stack should select C according to its configured policy.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: cascade fallback reads child order after detaching the active tab
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/installation.ts
src/store/lifecycle.ts
src/store/locks.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 3 findings, files read: 10 -->
