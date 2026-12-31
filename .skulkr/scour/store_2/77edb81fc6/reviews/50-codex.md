## Cascade can leave a stack pointing at the tab it just removed
- where: src/store/lifecycle.ts:430 (unregisterSubtree)
- scenario: A stack ordered [First, Previous, G] with fallback 'prev' shows group G, which contains focused pane A followed by pane B. Removing G first hands off focus while removing A and selects Previous. G's mounted strategy has stored state and its depart hook for B selects G again while it is still a visible child of the stack. The final handoff skips the fallback because G is still in the same parent. The stack keeps activeId G after G is removed and displays First instead of Previous.
- evidence: read
- severity: medium
- size: function
- cause: departure fallback is deduplicated by parent ID alone
- confidence: sure

## A departure hook can strand focus memory in a surviving ancestor
- where: src/store/lifecycle.ts:524 (detachAndRemove)
- scenario: Focus pane P in group G under root R, then blur it. G and R both still remember P. Unregister P and have G's strategy depart hook unregister the now-empty G. G's removal tries to forget G, and P's removal then tries to forget P starting from G, which is gone. R keeps lastFocusedId P after both records are removed.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: focus-memory cleanup follows the parent chain after a hook can delete it
- confidence: sure

## Focus handoff can destroy a pane after a callback moves it out of the cascade
- where: src/store/lifecycle.ts:448 (unregisterSubtree)
- scenario: Unregister a group containing the focused pane. The successor is a sibling of the group in a placed floating row with raise-on-focus. Raising it changes the row order and invokes a placement control to hold an implicitly positioned sibling in place. That control moves the outgoing pane to a different root. The cascade already checked ancestry before the handoff. It then finds the same pane under its new parent and destroys it there. A control that sets the pane's destroy lock during the handoff likewise bypasses the earlier lock check.
- evidence: read
- severity: medium
- size: function
- cause: descendant and lock checks precede the synchronous raise callback
- confidence: sure

## Canceling a resize can overwrite the replacement strategy's state
- where: src/store/installation.ts:30 (captureContainerInstallation)
- scenario: A custom resize strategy changes numeric state from 1 to 2 during a gesture. The host installs another strategy on the same container and initializes its state to 2 in one transaction. The handle detects the new strategy and cancels. The drag log's captured installation still accepts the container, so undoDrag matches the two values of 2 and writes 1 into the replacement strategy.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: strategy-owned state restoration checks container identity alone
- confidence: sure

## A pane moved away and back in a departure hook lands twice
- where: src/store/move/move-node.ts:146 (moveOne)
- scenario: Move a pane from S to T. S's strategy depart hook moves the pane from T to a third container and then back to T. The nested return move runs T's land hook. The outer move sees the same record back under T and calls land for it again. A strategy that increments a count of landed panes or allocates the next slot on each land advances twice for the one surviving arrival. moveNodes has the same check at line 223.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: design
- cause: a record and parent pair cannot distinguish successive arrivals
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

<!-- done: 5 findings, files read: 10 -->
