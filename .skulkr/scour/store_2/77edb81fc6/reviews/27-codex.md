## Removing a child reports pinned reorders from indices the children never held
- where: src/store/move/order.ts:35 (arrange)
- scenario: Pin P at index 1 in [A, P, B] and remove A. The retained order is [B, P], but the event says P moved from 0 to 1 even though it held index 1 throughout. With [A, B, P] and P pinned at 2, removing A clamps P to 1 and emits no reorder for P. The event should reflect P's actual slot change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder events use a compacted intermediate order
- confidence: sure

## Moving an off-page tab by itself can switch the tab on the current page
- where: src/store/move/move-node.ts:119 (moveOne)
- scenario: A visible assigned pager wrapping a stack shows page 0. Its child order is [A, H, B], where A and B are on page 0 and H is on page 1. The stack config has activeId H and fallback 'next', so page 0 currently shows A. Moving H with moveNode switches page 0 to B. Moving H with moveNodes([H], destination) keeps A. Removing a tab from another page should leave the current tab alone.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: single move loses source stack eligibility before selecting a fallback
- confidence: sure

## Moving a focused pane under a hidden container leaves it focused
- where: src/store/move/settle.ts:43 (settle)
- scenario: Focus A in a visible strip, hide a separate destination container, then move A into that container with moveNode or moveNodes. The store still reports A as focused and remembers it along the hidden branch. A pane inside a hidden ancestor cannot hold focus, so the transfer should clear or hand off focus.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: move settlement records focus without rechecking ancestor visibility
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

<!-- done: 3 findings, files read: 10 -->
