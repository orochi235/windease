## A move that a departure hook reverses can still dissolve its source
- where: src/store/move/move-node.ts:141 (moveOne)
- scenario: Build an autoUnsplit group with one visible pane, as can happen while building a group incrementally. Its host's depart hook returns the pane to the group when a move sends it to another container. Fallback recognizes that the pane returned, but settlement still treats the group as having lost a child and unsplits it, lifting the pane to the grandparent. The same sequence through moveNodes reaches its unconditional source settlement at src/store/move/move-nodes.ts:218. The source regained its original membership before settlement and should stay intact.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: source coalescence ignores returned children
- confidence: sure

## A focus handoff can add a destroy lock that the cascade ignores
- where: src/store/lifecycle.ts:446 (unregisterSubtree)
- scenario: Cascade a group whose focused child is unlocked. Focus passes to a pane in another container configured to raise on focus. When preserving implicit positions for that raise, its ContainerHost invokes a registered placement control. The callback takes a destroy lock on the focused child that is leaving. The cascade had checked the lock before the handoff and destroys the now-locked child. The same gap exists between the final root lock check and its detach. The removal should recheck the lock after the handoff and roll back if it is now blocked.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: destroy lock checked before a reentrant callback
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

<!-- done: 2 findings, files read: 10 -->
