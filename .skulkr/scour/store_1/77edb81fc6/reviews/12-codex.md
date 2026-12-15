## Turning off pinning can publish only part of the change
- where: src/store/container.ts:221 (setAllowsPinning)
- scenario: In a clean throttled store, disable pinning on a container with two pinned panes. In the first pane's synchronous `throttle.pending` listener, call `flushNow()`. Subscribers see that pane unpinned while the other pane remains pinned and the parent still reports pinning enabled. The pending marks and structural join for the other records have yet to run, so the promised grouped publication is split.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: synchronous flush can precede structural grouping
- confidence: sure

## Registration can overwrite a tab choice made by a registration listener
- where: src/store/lifecycle.ts:112 (registerSnapshotNode)
- scenario: After initial population of a stack with `show: 'dropped'`, register B while A is active. A synchronous `node.registered` listener calls `setActiveChild(stack, A)` to keep the user's current tab. The call succeeds, then registration writes B as active. The observer's later explicit tab choice should survive the arrival default.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrival default runs after registration observers
- confidence: sure

## A successor can be focused after it becomes hidden
- where: src/store/focus/succession.ts:54 (succeedFocus)
- scenario: Hide focused pane A and let succession choose visible B, which would be raised in its parent. A synchronous `transaction.begin` listener for the resulting `raise` transaction hides B, for example during a view switch. B was already validated and is then focused while hidden, and `focus.successor` reports it as the successor. Succession should apply only to a candidate still shown at the time focus is assigned.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: candidate visibility checked before the raise transaction begins
- confidence: sure

## Flushing from a focus transition listener leaves the old focus published
- where: src/store/focus/focus.ts:165 (observeFocus)
- scenario: Start with a clean throttled store and focus a standalone pane. A synchronous focus-transition listener calls `flushNow()` to update its view. The truth index is already set, but the pane's new focus-machine state is still unmarked, so the call returns with published `focusedId` still null and the pane still blurred. Its dirty mark arrives only after the listener returns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition event precedes the dirty mark for its machine
- confidence: sure

## Move events and stack fallback use order from before release observers run
- where: src/store/move/move-node.ts:80 (moveOne)
- scenario: Move active tab A out of a stack ordered [B, A, C] with `fallback: 'next'`. A synchronous releasing listener calls `setChildOrder` with [A, B, C], which is allowed. The move removes A from index 0 but reports index 1 and selects C as the next tab instead of B. The batch path also captures the previous order and indices before the begin and release observers can change them.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: source order is captured before callbacks that can reorder it
- confidence: sure

## Reordering a pinned pane can publish an order that disagrees with its pin
- where: src/store/move/reorder.ts:62 (reorderInParent)
- scenario: In a clean throttled store with [A, B] and A pinned at 0, reorder A to index 1. A synchronous `throttle.pending` listener for the parent calls `flushNow()`. Subscribers see [B, A] with A's published pin still at 0 because the pin write follows the parent dirty mark. `setChildOrder` exposes the same mismatch by marking the parent before clamping the pins. Publication should deliver the order and affected pins together.
- evidence: read
- severity: medium
- fix: src/store/core.ts, src/store/move/settle.ts
- size: function
- cause: parent publication can precede child pin writes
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
