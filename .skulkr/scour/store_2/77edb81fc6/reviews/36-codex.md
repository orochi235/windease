## Rehome can take back a pane that an earlier departure hook moved elsewhere
- where: src/store/lifecycle.ts:242 (unregisterNode)
- scenario: A React container unmounts with rehome configured. Its owned child is destroyed first and the source strategy's depart hook moves a remaining pane into a different container. The following rehome still moves that pane to the configured destination. If the hook removed the pane, the stale ID instead aborts and rolls back the teardown. Rehome should transfer the surviving records that still belong to the container being removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rehome reuses pre-hook child IDs without checking identity or membership
- confidence: sure

## Removing a group can leave its new parent unsettled after a departure hook reparents it
- where: src/store/lifecycle.ts:252 (unregisterNode)
- scenario: Unregister a group whose child has a strategy departure hook that moves the group into an empty autoPrune container. The group still exists while its child is being destroyed, so the move succeeds. Removal detaches it from its new parent, but coalescence runs against the original parent and the new parent stays empty. The unregistered event also carries the original parent internally because unregisterSubtree captured it before the hook.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal settlement uses a parent captured before cascade hooks
- confidence: sure

## A cascade hands off focus from a pane that a departure hook rescues
- where: src/store/lifecycle.ts:367 (unregisterSubtree)
- scenario: A group contains panes A and B in that order, with B focused. A's strategy departure hook moves B to a visible container outside the group, as supported by the cascade rescue cases in src/store.participants.test.ts. The cascade skips B after it moves, but it already blurred B and reported a destroyed focus departure before running A's hook. B survives through an ordinary visible-to-visible move and should keep its focus.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: design
- cause: cascade chooses focus succession before it knows which descendants will be removed
- confidence: sure

## Floating can write destination placement after a departure hook redirects the pane
- where: src/store/move/move-node.ts:132 (moveOne)
- scenario: A pane floats from a stack into a desktop. The stack's departure hook moves the same pane into another container before the outer move settles. The arrival guard checks only the pane's identity, so floatNode still runs its placement callback for the desktop and writes desktop coordinates and any supplied size onto the redirected pane. A stateful floating strategy can also leave an entry for an ID the destination never ended up hosting. Placement should run only while the pane is still in the intended destination.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: arrival checks identity without checking current membership
- confidence: sure

## Move fallback switches away from a tab that its departure hook returned to the source
- where: src/store/move/move-node.ts:124 (moveOne)
- scenario: A stack has tabs A and B, with A selected, fallback set to next, and no arrival-selection policy. Its departure hook returns A to the stack when A is moved to another container. The nested move leaves A selected. The outer move still passes A as departed and selects B, although A is present and selected when the operation commits. The same stale departure is used by moveNodes.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: fallback consumes pre-hook departure records without rechecking source membership
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 5 findings, files read: 8 -->
