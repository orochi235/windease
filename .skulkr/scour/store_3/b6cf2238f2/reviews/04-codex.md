## A throwing easing callback stops all RAF-driven turns
- where: src/store/turn.ts:59 (tick)
- scenario: A host eases a card using a UI-owned timing curve that becomes unavailable on unmount and throws while another card is also turning. The exception leaves both entries pending and exits tick. The shipped driveWithRaf has already cleared its frame handle and only schedules the next frame after a successful tick, so the other card can stay stuck indefinitely.
- evidence: read
- severity: medium
- fix: src/store/turn.ts
- size: function
- cause: unisolated consumer easing callback
- confidence: sure

## A custom easing curve can jump on the first frame of a retargeted turn
- where: src/store/turn.ts:59 (tick)
- scenario: Retarget a halfway-turned card toward zero with an exponential easing function such as t => 2 ** (10 * (t - 1)), whose values are within the declared 0…1 range. On the first tick, even though elapsed is zero, the angle changes from the previous frame. A turn documented to start where the card currently is should keep that angle at zero elapsed.
- evidence: read
- severity: low
- fix: src/store/turn.ts
- size: line
- cause: zero-progress frame uses the easing output without anchoring the start
- confidence: sure

## Batch moves accept and silently discard arrivalPlacement
- where: src/store/store.ts:250 (Store.moveNodes)
- scenario: Move one card into a grid using moveNodes([card], grid, undefined, { arrivalPlacement: { cell: { col: 2, row: 0 } } }). This typechecks against the same MoveOptions accepted by moveNode, but the batch clears the card's cell on the cross-parent move and never applies the requested destination cell. With the same option, moveNode applies the cell before arrival hooks.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/options.ts
- size: design
- cause: batch API exposes a placement option its implementation never consumes
- confidence: sure

## Stacking an unpinned grid pane loses the target cell on the new stack
- where: src/store/wrap.ts:167 (stackNodes)
- scenario: In a grid, give a pane an explicit cell and leave it unpinned. Stack a pane from another container onto it. The new stack copies the target's cell at registration, then reorderInParent shifts the stack from its appended index to the target's earlier index and clears the copied cell. The stack flows into a free grid cell instead of retaining the target's reserved cell. The split wrapper path and the pinned stack path preserve it.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: wrapper initialization calls a reorder that releases cells
- confidence: sure

## Registration observers can leave a partially filled stack or split
- where: src/store/wrap.ts:151 (stackNodes), src/store/wrap.ts:221 (splitInto)
- scenario: A node.registered listener applies a host lock policy when a new group appears, setting lock.move on the source pane. The wrap has already preflighted the old lock state and registered the wrapper. stackNodes then moves the onto pane and throws on moving the source. splitInto with edge 'end' does the same. Since the transaction cannot roll back, the target has been reparented and a one-child wrapper survives the failed call.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper registration exposes intermediate state before fallible moves recheck locks
- confidence: sure

## Wrapper preflight predicts auto-unsplit for destroy-locked groups under lock suspension
- where: src/store/wrap.ts:315 (stackKeepsDestination), src/store/wrap.ts:342 (wrapKeepsTarget)
- scenario: A host suspends locks while reorganizing a saved workspace. An auto-unsplit stack has lock.destroy and one tab, an auto-pruning group whose only child is the pane being moved. Calling stackNodes to promote the pane into that stack is rejected as dissolving the destination. In the actual move, pruning the empty tab would leave the pane as the sole child, but coalesceParent explicitly honors the stack's raw destroy lock even during lock suspension, so the stack would survive. wrapKeepsTarget has the same mismatch for a destroy-locked auto-unsplit target.
- evidence: read
- severity: low
- fix: src/store/wrap.ts, src/store/move/settle.ts
- size: function
- cause: preflight uses a suspension-aware destroy check for an automatic side effect with a raw destroy guard
- confidence: sure

## Wrapper selection transfer overwrites a later choice made by a move listener
- where: src/store/wrap.ts:275 (transferWrappedSelection)
- scenario: Split the active tab of a stack whose other tab is C. A node.moved listener reacts when the active tab leaves the outer stack by selecting C through setActiveChild. At the end of splitInto the parent still exists and the wrapper is in it, so transferWrappedSelection uses the old parent's activeId and replaces C with the wrapper, undoing the listener's later selection. The same stale comparison affects a strip or stack whose zoom is cleared during the move.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: function
- cause: selection transfer reads the pre-wrap config without accounting for intervening selection writes
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 3 -->
