## A strategy state reset can disappear from the event stream
- where: src/store/container.ts:119 (setStrategy)
- scenario: Switch a container holding strip sizing state to another strategy. A container.strategyChanged listener initializes the new state with setContainerState. The state stream reports undefined → initialized with no old state → undefined transition, leaving subscribers that apply state deltas with a discontinuity.
- evidence: read
- severity: low
- size: function
- cause: reset notification depends on the state remaining empty after observers run
- confidence: sure

## A successor can erase focus set by a transaction observer after the handoff starts
- where: src/store/focus/focus.ts:121 (focusInner)
- scenario: Focus A in a desktop configured with raise: 'focus', then use setChildOrder to restore [A, B, C]. Hide A. B is the successor and needs a raise. A transaction.begin listener for 'raise' focuses C, which is already last, and hides B. When the outer focus attempt resumes, it blurs C before checking whether B is still shown. Focus ends up empty even though the listener selected a visible pane.
- evidence: read
- severity: medium
- size: function
- cause: existing focus is blurred before the successor's eligibility is rechecked
- confidence: sure

## A synchronous pending listener can read a half-detached tree during a move
- where: src/store/move/move-node.ts:94 (moveOne)
- scenario: Flush a throttled store, then move A across parents. A throttle.pending listener for the source reads getChildrenTruth(source) and getParentTruth(A). A has already disappeared from the source's order while its membership still names that source. A snapshot taken by that listener omits A entirely. The two parent links should agree when the store calls observers.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: source replacement announces its dirty mark before the destination links are written
- confidence: sure

## A single move announces a pin belonging to the old parent
- where: src/store/move/move-node.ts:121 (moveOne)
- scenario: Pin A at index 2 in its source and move it into an empty destination with pinning disabled. A node.moved listener sees A at index 0 with getPinnedIndex(A) still returning 2. A singleton moveNodes call clears the pin before that same event. The destination pin policy should already be reflected when the arrival is reported.
- evidence: read
- severity: medium
- size: function
- cause: destination pin normalization runs after the single move's arrival event
- confidence: sure

## A placement observer can make move events report obsolete destination indices
- where: src/store/move/move-node.ts:116 (moveOne)
- scenario: Move a grid pane A with an explicit cell into index 0 of a destination already holding B. On the cell-clearing node.placementChanged event, a listener restores the controlled order [B, A] with setChildOrder. The ensuing node.moved event reports toIndex 0 even though A is now at 1. The batch also reuses its cached order after earlier per-node event listeners can reorder it.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: destination indices are captured before synchronous observers finish changing order
- confidence: sure

## Bulk reorder continues reporting slots after a listener replaces the order
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Start with [A, B, C] and set [C, B, A]. On the first node.reordered event, a controlled listener restores [A, B, C]. The outer call still emits A → 2 after the nested restoration has already reported A → 0. An event-driven consumer ends at the wrong slot.
- evidence: read
- severity: medium
- size: function
- cause: remaining reorder events are emitted from a superseded order
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 6 findings, files read: 10 -->
