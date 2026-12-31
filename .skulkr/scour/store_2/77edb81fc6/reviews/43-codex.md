## A stack that escapes a cascade can lose its configured tab fallback
- where: src/store/lifecycle.ts:196 (observeLifecycle)
- scenario: A branch being unregistered contains a stack with visible tabs B, C and D in that order and `fallback: 'recent'`. Select D and then B. B is removed first, and its departure hook moves the stack to another root, saving C and D. The lifecycle observer reads the order after B's slot has been removed, so it never recognizes B as the outgoing active tab. The saved stack displays C with a stale `activeId: B`, though D was the most recently selected surviving tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: departure order captured after removing the active tab's slot
- confidence: sure

## A cascade skips the final stack handoff after a hook reselects the departing tab
- where: src/store/lifecycle.ts:431 (unregisterSubtree)
- scenario: A stack has tabs X, Y, Group, Z, with `fallback: 'prev'` and Group active. Focus is inside Group's first child. Unregister Group. The early handoff selects Y. The child's departure hook selects Group again while Group is still visible. The final handoff sees the same parent and skips the stack fallback, and the lifecycle observer suppresses it for Group's own destruction. The stack retains the missing `activeId: Group` and displays X by default instead of selecting Y.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handoff deduplication checks the parent but ignores later selection writes
- confidence: sure

## Removing a pane can leave focus on an inactive tab when a hook refills its group
- where: src/store/lifecycle.ts:435 (unregisterSubtree)
- scenario: A stack with `fallback: 'next'` shows tab Group, an auto-prune strip containing only the focused pane A. The next tab B is focusable. Unregister A. The early handoff projects Group's removal and focuses B. A's departure hook registers and shows a new pane in Group, so Group survives and stays the active tab. The operation commits with focus on unplaced B, although the stack still shows Group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successor selection assumes projected pruning will survive departure hooks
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
