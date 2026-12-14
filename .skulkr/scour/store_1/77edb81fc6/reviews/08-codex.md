## Removing a container leaves its container-only locks armed
- where: src/store/container.ts:147 (removeContainer)
- scenario: Set `lock.accept` on an empty container, remove its container capability, then give it a new container with `ensureContainer`. The node still reports the unsupported lock while it is a leaf, and the new container unexpectedly refuses moves because the old container's lock was never cleared.
- evidence: read
- severity: medium
- size: function
- cause: capability removal leaves the original lock set intact
- confidence: sure

## A throttle observer can leave two focus machines focused
- where: src/store/focus/focus.ts:114 (focusInner)
- scenario: With throttling enabled and registration already published, focus a pane with a parent. In the parent's throttle.pending handler, redirect focus to a different pane. The parent is marked while remembering the first pane, after focusedId was set but before its focus machine was sent 'focus'. The redirect blurs a machine that is still blurred and focuses the second pane. The outer call then focuses the first machine anyway. A subsequent focusNode for the first pane also returns early because its machine is already focused.
- evidence: read
- severity: high
- size: function
- cause: synchronous focus-memory notification between updating the global id and transitioning the machine
- confidence: sure

## Reopening a pane from its fallback notification still steals its focus
- where: src/store/lifecycle.ts:160 (hideNode)
- scenario: Hide the focused active tab of a stack configured with fallback: 'next'. A container.configChanged listener reopens the departing tab and makes it active again. hideNode had checked that it was still hidden before emitting the config change, but now runs succession anyway and blurs the reopened active tab.
- evidence: read
- severity: medium
- size: function
- cause: lifecycle state is not revalidated after fallback callbacks
- confidence: sure

## Hiding through the published lifecycle machine leaves the hidden pane focused
- where: src/store/lifecycle.ts:84 (registerSnapshotNode)
- scenario: Focus the active tab in a stack with fallback: 'next', then use getNode(id).lifecycle.send('hide'), an acting-on-truth machine API described in docs/concepts.md. The transition publishes, but the hidden pane retains focus and config.activeId remains stale. The same hide through store.hideNode runs fallback and succession.
- evidence: read
- severity: medium
- size: design
- cause: the lifecycle subscription publishes hide but the required follow-up lives only in the facade
- confidence: sure

## Successor policies can select a tab the stack does not display
- where: src/store/focus/succession.ts:36 (succeedFocus)
- scenario: Hide focused tab A in a single-display stack with A active and visible siblings B and C. The stack falls back to B, but a successorPolicy returning C passes isFocusable because C's lifecycle and its ancestors permit rendering. The store focuses C while the stack displays B.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: candidate validation ignores stack selection
- confidence: sure

## An observer can strip a move destination of its container capability
- where: src/store/container.ts:134 (removeContainer)
- scenario: Move a pane into an empty target and have a transit 'releasing' listener call removeContainer(target). This bypasses the structural reentrancy guard used by unregisterNode. Both moveNode and moveNodes then change the pane's parentId, while replaceContainer silently skips insertion because the target is now a leaf. The move succeeds with an orphaned pane.
- evidence: read
- severity: high
- size: line
- cause: capability removal omits the structural reentrancy check
- confidence: sure

## A resize lock applied during transit leaves a move half-finished
- where: src/store/move/move-node.ts:128 (moveOne)
- scenario: Move a pane across parents with arrivalPlacement.size. A transit releasing listener sets that pane's resize lock, for example to freeze resizing during the move. The patch initially validates, but the second lock check runs after the pane has changed parents and throws. The pane stays in claiming, no node.moved is sent, and source pin and focus repair are skipped.
- evidence: read
- severity: high
- fix: src/store/patches.ts
- size: function
- cause: placement validation repeats after structural mutation and observer callbacks
- confidence: sure

## Batch moves silently ignore the destination placement patch
- where: src/store/move/move-nodes.ts:153 (moveNodes)
- scenario: Move one selected grid pane using moveNodes([id], destination, 0, { arrivalPlacement: { cell: { col: 2, row: 0 } } }). The old cell is cleared and the pane lands in automatic flow. The corresponding moveNode call writes the new cell before arrival. A resize patch or a forbidden pinned patch is likewise silently ignored by moveNodes.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/options.ts
- size: design
- cause: the batch API accepts the single-move options but only consumes force and clearCell
- confidence: sure

## A batch move uses source order captured before its transaction begins
- where: src/store/move/move-nodes.ts:83 (moveNodes)
- scenario: Move A and B from the same source, initially ordered [A, B]. A transaction.begin listener calls setChildOrder(source, [B, A]). The reorder is allowed, but the batch still lands [A, B] and reports the pre-listener source indices. Source ordering and node.moved.fromIndex should describe the order from which the batch actually removes the panes.
- evidence: read
- severity: medium
- size: function
- cause: source sequence and indices are snapshotted before a synchronous observer boundary
- confidence: sure

## A pin observer can make a reorder throw after it already changed the order
- where: src/store/move/reorder.ts:69 (reorderInParent)
- scenario: Reorder a pinned pane and request arrivalPlacement.size. A node.pinnedChanged listener sets that pane's resize lock. The size patch validated before the reorder, but the write rechecks the lock and throws after childOrder and the held pin have changed. The resize patch and node.reordered notification are lost.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: pin notification runs between the order write and a second placement validation
- confidence: sure

## Disabling pinning can expose a pin that survives a move to another container
- where: src/store/container.ts:205 (setAllowsPinning)
- scenario: A and B are pinned in one container. When disabling pinning there, a listener for A's node.pinnedChanged moves B to another container that allows pins. During the listener, B still has its old pin even though its source already disallows pinning. The move carries that pin, and the outer loop now skips B because it left the source. Disabling pinning should clear all affected pins before listeners can move those children.
- evidence: read
- severity: medium
- fix: src/store/pins.ts
- size: function
- cause: per-child notifications expose a partially cleared pin set
- confidence: sure

## Public focus machines can bypass the store's single-focus invariant
- where: src/store/focus/focus.ts:25 (focusNode)
- scenario: Use store.focusNode(A), then call getNode(B).focus?.send('focus') through the machine API. A and B now both report focused, while focusedId still names A. Calling store.focusNode(B) to reconcile returns immediately because B's machine is already focused. The published machine API is documented to act on truth.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/node.ts
- size: design
- cause: raw focus transitions bypass the store and its early return trusts machine state alone
- confidence: sure

## Redirecting focus from a machine subscriber omits a real focus transition
- where: src/store/focus/focus.ts:117 (focusInner)
- scenario: Subscribe to A's focus machine and call store.focusNode(B) when A becomes focused. The nested call emits A's focused-to-blurred store event and B's blurred-to-focused event. The outer call sees B focused and suppresses A's preceding blurred-to-focused event, so an observer replaying A's transition stream sees a blur without a focus.
- evidence: read
- severity: medium
- size: function
- cause: the store emits machine transitions only after subscribers return and drops superseded transitions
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

<!-- done: 13 findings, files read: 10 -->
